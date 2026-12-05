<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Imported website
- Keep captured page markup and interaction repairs in their route files, with source CSS and media separate, to preserve the imported cascade and structure.
- Keep supplied direct media URLs in typed JSON collections and play them through the shared client-side audio provider so playback survives route navigation.

## Music catalog preparation
- Split external master catalogs offline with `scripts/split_music_catalog.py`, preserving source fields in static per-artist files and paged manifests; this avoids putting the master dataset in the client bundle.
- Treat `public/data/music-catalog` as prepared data, not an active player source, until routes receive on-demand loaders; this prevents the existing eager collections module from loading the full new catalog.
- Route music search through the paged catalog queries, and send retired artist URLs to catalog search rather than restoring the removed eager player API; this keeps legacy links working without loading sample tracks.

- Load the artist directory through catalog queries: All uses existing 100-artist directory pages; alphabet filters use 48-artist shards, keeping device memory bounded.
- Search prefix shards sequentially and paginate matching results rather than raw shard pages; this keeps memory bounded while finding matches stored in later shards.

- Recreate reference-site presentation over existing catalog queries and the shared audio provider rather than importing foreign data or authentication; this preserves bounded loading and uninterrupted playback.
- Use the existing Embla library through the featured-carousel hook for looping and drag navigation, keeping presentation in the home route; this avoids fragile scroll-offset calculations and centralizes interaction-aware autoplay.

## Playback lifecycle
- Keep playback intent, request invalidation, buffering events, and shuffle history in the shared audio provider; this prevents stale play failures from interrupting a newer song and preserves controls across navigation.
- Keep collapse and volume-popup state in the global player presentation, separate from audio lifecycle; hiding controls must not stop or reload playback.
