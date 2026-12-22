# App pictures: design and plan

Date: 2026-12-22. Status: approved (mockup and approach).

**Goal:** each Living room app tile can show the app's real logo.

**Approaches:** (A, chosen) a `picture` per app that the user supplies. (B) logos built into Oriel: ships other
companies' trademarks and needs a release per app. (C) fetch from an icon site: remote requests from every tablet.

**Design**
- New optional key `picture` in `living.apps[]`: a path or URL (`/local/netflix.png`), or a Home Assistant media ID.
  An uploaded image (`media-source://image_upload/<id>`) is served from `/api/image/serve/<id>/original`, as Home
  Assistant's own frontend does. Any other `media-source://` ID is resolved with `media_source/resolve_media`.
- The picture fills the badge on the tile, in Now playing and in the player pop-up. It is shown whole (`contain`) on
  the app's `colour`. Artwork the player sends still covers it in the pop-up.
- The letter or icon is drawn first and removed only when the picture has loaded, so a broken picture looks as before.
- Editor: Home Assistant's media field with image upload. Oriel saves only the ID or path, as text.
- No logos in the repo.

**Tasks** (test first in each)
1. `src/pages/living-data.js`: `pictureSrc(p) -> string` (`''` when empty). Tests: `dev/living-data.mjs`.
2. `src/pages/living.js`: `_lvPicture(el, picture)` for the three badges. Tests: `dev/living.mjs` (loads, broken,
   media ID resolved, artwork on top, no picture unchanged).
3. `src/editor/schema.js`, `editor.js`, `strings.js`: the `picture` field. Tests: `dev/editor.mjs`.
4. `docs/configuration.md`, then `npm run build` and `npm test`.

## Second part: the open app decides

A streamer's media player can keep one app's paused song for days while other apps are used (seen in real history), so
Oriel showed that song under the open app's name.

- The open app gives the logo and name, as before.
- Media from another app (`ownMedia` in `living-data.js`) is ignored unless it is playing: no title, artwork, progress or
  Paused.
- The open app's tile says Playing or Paused only when the player reports it for that app, otherwise Open.
