import json
import tempfile
import unittest
from pathlib import Path

from split_music_catalog import split_catalog


class SplitMusicCatalogTests(unittest.TestCase):
    def test_preserves_every_artist_and_track_including_empty_artists(self):
        artists = [
            {"name": "Artist One", "slug": "../unsafe/name", "tracks": [{"song_id": "1", "title": "Song", "audio_url": "https://example.org/song.mp3", "extra": "preserve me"}]},
            {"name": "Artist One", "slug": "../unsafe/name", "tracks": []},
        ]
        with tempfile.TemporaryDirectory() as temp:
            output = Path(temp) / "catalog"
            summary = split_catalog({"artists": artists}, output, 1)
            index = json.loads((output / "artists-index.json").read_text())
            self.assertEqual(summary["totalArtists"], 2)
            self.assertEqual(summary["totalTracks"], 1)
            self.assertEqual(summary["artistsWithoutTracks"], 1)
            self.assertEqual(len({entry["id"] for entry in index}), 2)
            for original, entry in zip(artists, index):
                path = output / entry["data"]
                self.assertTrue(path.resolve().is_relative_to(output.resolve()))
                shard = json.loads(path.read_text())
                reconstructed = dict(shard["artist"], tracks=shard["tracks"])
                self.assertEqual(reconstructed, original)
            self.assertEqual(len(summary["directoryPages"]), 2)
            self.assertEqual(len(json.loads((output / "directory/1.json").read_text())["items"]), 1)

    def test_refuses_existing_destination(self):
        with tempfile.TemporaryDirectory() as temp:
            with self.assertRaises(ValueError):
                split_catalog({"artists": []}, Path(temp))

    def test_keeps_artists_whose_tracks_were_not_collected(self):
        with tempfile.TemporaryDirectory() as temp:
            output = Path(temp) / "catalog"
            result = split_catalog({"artists": [{"name": "Incomplete", "song_count": 12}]}, output)
            entry = json.loads((output / "artists-index.json").read_text())[0]
            shard = json.loads((output / entry["data"]).read_text())
            self.assertEqual(result["totalArtists"], 1)
            self.assertEqual(entry["trackCount"], 0)
            self.assertEqual(shard["tracks"], [])
            self.assertEqual(shard["artist"]["song_count"], 12)

    def test_rejects_invalid_tracks_before_writing(self):
        with tempfile.TemporaryDirectory() as temp:
            output = Path(temp) / "catalog"
            with self.assertRaises(ValueError):
                split_catalog({"artists": [{"name": "Bad", "tracks": "invalid"}]}, output)
            self.assertFalse(output.exists())


if __name__ == "__main__":
    unittest.main()