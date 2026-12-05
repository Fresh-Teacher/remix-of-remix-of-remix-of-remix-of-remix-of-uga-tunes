# Music collection preparation

The Google Drive collection is split offline into `public/data/music-catalog/`.
The listening pages are not connected to these files yet; the old data remains
untouched until the on-demand loader migration.

Regenerate into a **new** output directory:

```sh
python3 scripts/split_music_catalog.py /tmp/raw_music_data.json /tmp/new-music-catalog
python3 -m unittest discover -s scripts -p 'test_split_music_catalog.py'
```

- `summary.json`: actual counts, directory page paths, and original source metadata.
- `directory/1.json`, etc.: at most 100 artist summaries per request. Load one
  page at a time rather than the full directory on phones.
- `artists-index.json`: complete navigation manifest for tooling or explicit
  directory-wide operations. Do not eagerly bundle or fetch it on the homepage.
- `artists/{id}.json`: only that artist's metadata and tracks. Fields and direct
  audio URLs are preserved exactly, including duplicates and unavailable artists.
  Counts in the index reflect actual tracks, not source `song_count` claims.
  Artists without a source `tracks` field receive an empty `tracks` array.

Validated output: 19,669 artists, 102,278 tracks with audio links, and 64 artists
without collected tracks. There are 197 directory pages, each under 25 KB;
the median artist file is 1,341 bytes and the largest is 158,144 bytes.
The complete index is about 4.49 MB, so use directory pages for normal browsing.

Paths in manifests are relative to `/data/music-catalog/`. IDs contain a safe
  readable prefix plus an identity hash to distinguish colliding source slugs.
The source schema uses `audio_url`, `song_id`, and `image_url`; the future player
adapter must map these to the existing player schema. No country is invented.

For the eventual integration, fetch one directory page or artist at a time,
use bounded caches, and keep the existing shared audio provider. Do not import
these JSON files into `collections.ts`. Search is not generated here: fetching
every search shard simultaneously would still load the entire index into RAM.
The full source JSON is kept outside the application and never shipped to phones.

Source metadata records an incomplete scrape. All collected records are retained;
an audio URL's presence is not a guarantee that its host will allow playback.