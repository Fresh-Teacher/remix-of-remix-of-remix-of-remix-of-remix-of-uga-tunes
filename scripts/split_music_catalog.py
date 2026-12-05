"""Offline, lossless splitter; never import the master collection into the app."""
import argparse
import hashlib
import json
import re
from pathlib import Path


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def split_catalog(source, destination, page_size=100):
    if page_size < 1:
        raise ValueError("Page size must be positive")
    if destination.exists():
        raise ValueError("Output folder already exists; choose a new folder to avoid stale shards")
    artists = source.get("artists")
    if not isinstance(artists, list):
        raise ValueError("Expected an artists array")
    # Validate before writing any files. Missing audio is retained, not silently dropped.
    for artist in artists:
        if not isinstance(artist, dict) or not isinstance(artist.get("name"), str):
            raise ValueError("Every artist must have a name")
        if not isinstance(artist.get("tracks", []), list):
            raise ValueError("Artist tracks must be arrays")

    index = []
    occurrences = {}
    ids = set()
    total_tracks = 0
    audio_tracks = 0
    largest_bytes = 0
    for artist in artists:
        identity = json.dumps([artist.get("slug"), artist["name"], artist.get("profile_url")], ensure_ascii=False)
        occurrence = occurrences.get(identity, 0)
        occurrences[identity] = occurrence + 1
        digest = hashlib.sha256(f"{identity}\0{occurrence}".encode()).hexdigest()[:16]
        readable = re.sub(r"[^a-z0-9]+", "-", str(artist.get("slug") or artist["name"]).lower()).strip("-")[:64] or "artist"
        artist_id = f"{readable}-{digest}"
        if artist_id in ids:
            raise ValueError("Artist ID collision")
        ids.add(artist_id)
        tracks = artist.get("tracks", [])
        shard = {"artist": {key: value for key, value in artist.items() if key != "tracks"}, "tracks": tracks}
        relative_path = f"artists/{artist_id}.json"
        write_json(destination / relative_path, shard)
        largest_bytes = max(largest_bytes, (destination / relative_path).stat().st_size)
        index.append({"id": artist_id, "name": artist["name"], "sourceSlug": artist.get("slug"), "trackCount": len(tracks), "data": relative_path, "imageUrl": artist.get("image_url")})
        total_tracks += len(tracks)
        audio_tracks += sum(isinstance(track, dict) and bool(track.get("audio_url")) for track in tracks)

    write_json(destination / "artists-index.json", index)
    pages = []
    for offset in range(0, len(index), page_size):
        page_number = offset // page_size + 1
        relative_path = f"directory/{page_number}.json"
        write_json(destination / relative_path, {"page": page_number, "totalArtists": len(index), "items": index[offset:offset + page_size]})
        pages.append(relative_path)
    summary = {
        "schemaVersion": 1,
        "totalArtists": len(index),
        "totalTracks": total_tracks,
        "tracksWithAudio": audio_tracks,
        "artistsWithoutTracks": sum(entry["trackCount"] == 0 for entry in index),
        "directoryPageSize": page_size,
        "directoryPages": pages,
        "largestArtistBytes": largest_bytes,
        "sourceMetadata": source.get("metadata", {}),
    }
    write_json(destination / "summary.json", summary)
    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--page-size", type=int, default=100)
    args = parser.parse_args()
    with args.source.open(encoding="utf-8") as stream:
        source = json.load(stream)
    result = split_catalog(source, args.destination, args.page_size)
    print(json.dumps({key: value for key, value in result.items() if key not in ("sourceMetadata", "directoryPages")}, indent=2))