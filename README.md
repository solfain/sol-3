# ASH

A cinematic anime front-end with a real player. Dark, editorial and unhurried — the artwork leads,
the interface stays out of the way.

```
Discovery → Detail → Episode → Playback → Library → Back in
```

No accounts, no keys, no backend. Metadata comes from AniList, streams from AniFlow, and your place
in a series lives in your browser.

---

## Stack

| Concern | Choice |
| --- | --- |
| UI | React 18 + TypeScript, hand-written components |
| Routing | React Router 6, lazy routes, URL-synced catalogue state |
| Build | Vite 5 |
| Styling | Plain CSS + design tokens, self-hosted variable fonts, no framework |
| Player | `<video>` + hls.js (lazy chunk), native HLS on Safari |
| State | Two dependency-free persisted stores via `useSyncExternalStore` |
| Data | AniList GraphQL (metadata), AniFlow (stream resolution) |
| Tests | Vitest + jsdom + Testing Library, 16 journey tests |

Runtime dependencies: `react`, `react-dom`, `react-router-dom`, `hls.js`. That's it.

---

## The two APIs, as they actually are

**AniList** — `https://graphql.anilist.co`. Field names come from the published `Media` / `Page`
schema; nothing is invented. One aliased `Page` query builds the whole homepage.

**AniFlow** — `https://api.aniflow.cc`.

```
GET /api/anime/play?anilistId={id}&episode={n}&audio={sub|dub}[&server=]
  → { success, streamUrl, audio, hasDub, audio_fallback, server, serverName,
      subtitles[], intro {start,end}, outro {start,end}, servers[], refDuration }

GET /embed/anime/ani/{anilistId}/{episode}[?audio=sub|dub]   (standalone player)
GET /meu8/anime/ani/{anilistId}/{episode}/audio="{language}" (raw playlist)
```

The JSON route resolves every source server (katana, flow, kitty, yuri, zuri, buzz) and returns a
proxied `.m3u8` — with `Access-Control-Allow-Origin: *` on the manifest, segment and subtitle
proxies. That is what makes a native player possible: ASH loads the manifest into hls.js and surfaces
volume, speed, quality levels, subtitle tracks, PiP, fullscreen and skip-intro itself, instead of
delegating all of it to an iframe.

When a resolution fails, ASH says which episode and offers the escape hatches that exist (retry,
switch server, sub/dub, raw `.m3u8`, AniFlow's own player). It never pretends to play.

### Integration layer

```
src/api/
  queries.ts    GraphQL documents (card + detail fragments, aliased home feed)
  client.ts     POST transport: pacing, dedupe, TTL cache, retry/backoff, health channel
  normalize.ts  defensive raw → domain mapping
  anime.ts      the only metadata service the UI may call
  aniflow.ts    playback resolution, embed/manifest builders, 8-minute cache
```

- **Pacing** — AniList requests are spaced ≥480 ms apart, well under its rate limit.
- **Caching** — memory + `sessionStorage` with per-query TTLs (5 min feeds, 20 min detail, 24 h
  genres). Playback resolutions are cached for 8 minutes per episode/audio/server.
- **Retry** — 429s honour `Retry-After`, transient errors back off twice, and a health channel
  surfaces throttling in the UI rather than hanging silently.
- **Safety** — `isAdult: false` on every catalogue query.

---

## What is in the product

**Home** — featured slider with editorial index bars, continue watching, ranked trending, season
spotlight, most popular, a critically-acclaimed mosaic, recently updated, recently added, picks that
follow your library (with a curated fallback for new visitors), genre strip, closing call to action.

**Explore** — the full catalogue with genre, season, format, status and seven sort orders. Every
filter is URL state; 30 per page with numbered pagination and a live total.

**Search** — ⌘K / `/` overlay with debounced suggestions, arrow-key navigation, removable recent
searches, and a full results page with honest empty and error states.

**Genres** — the real AniList genre list, each tile backed by artwork from a popular series in that
genre, plus genre pages with a local blurb, siblings and sortable listings.

**Anime detail** — banner, poster, alternate titles, score/status/runtime/studio, genre links, an
airing countdown, a spoiler-blurred synopsis, the full episode picker (chunked, filterable), cast with
Japanese voice actors, relation groups, recommendations, information table, community status bar,
tags and external links.

**Watch** — AniFlow resolution per episode, native player (space/k, ←/→, ↑/↓, `M`, `C`, `F`),
sub/dub, server picker, subtitle tracks, skip intro/outro, resume from your last position, real
progress persistence, autoplay-next countdown, episode rail with thumbnails, up-next card, `.m3u8`
escape hatch.

**Library** — continue watching, watchlist, favourites, episode history; removal, per-section
clearing, JSON export.

**Settings** — three themes, four accents, default audio, playback speed, autoplay + countdown,
progress saving, title language, spoiler blur, reduced motion, hero rotation, storage stats, cache
clearing, two-step destructive actions.

**Plus** — About, Contact (validated form with a real message handoff), Privacy, Terms, and a custom
404 that recommends something real.

### Persistence

- `ash:library:v1` — watchlist, favourites, per-title progress (`episode`, `position`, `duration`),
  200-entry episode history, recent searches.
- `ash:preferences:v1` — theme, accent, audio, speed, volume, autoplay, reading preferences.
- `ash:api:*` — session-only AniList cache.

---

## Design

Not a component-library theme. The rules:

- **Colour from the artwork.** Ink surfaces carry a plum cast so they warm up under light, and every
  card, hero slide and genre head pulls a `--tint` from its own key colour. Gold marks scores, green
  marks live state, ember (`#ff5733`) drives action, progress and focus, and the accent itself has
  five alternates (ember, rose, jade, aurora, clay, slate) that repaint the whole UI.
- **Type does the work.** Bricolage Grotesque for display (tight, −0.04em), Inter for reading, and
  JetBrains Mono for every micro-label, index and timestamp. All three are self-hosted variables.
- **Hairlines, not glass.** Sections are separated by 1 px rules; grids are drawn with 1 px gaps over
  a line-coloured background. Near-square geometry (2–4 px) except where a control needs a pill. Light
  comes from soft accent/violet washes at the page edges, never from frosted panels.
- **Editorial rhythm.** Numbered section headers (`02 — Trending`), a gradient footer wordmark, a
  film grain layer at 3% opacity, mono metadata rows with vertical ticks instead of bullet dots.
- **Photography supplies the colour.** Artwork is full-bleed behind the hero and fills every
  poster; scrims are plain black so the image keeps its own hue. The interface adds colour in
  small, deliberate places: a solid accent label above the headline, accent actions, gold scores,
  a green live dot, and a hairline that takes the poster's tint on hover.
- **No decorative gradients.** Display type is solid paper, the footer wordmark is outlined, and
  there are no blurred colour fields, glows, sheen sweeps, gradient rings or animated borders.
- **Motion that behaves.** One easing family and small distances: entries settle 12–14 px on a
  30 ms stagger, cards lift 3 px, the hero drifts on the active slide, and a two-pixel reading
  progress rule is driven by a CSS scroll timeline. Everything is flattened by the reduced-motion
  setting and `prefers-reduced-motion`.

---

## Running it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build
npm test           # 16 journey tests
```

The browser talks to `graphql.anilist.co` and `api.aniflow.cc` directly; both send permissive CORS
headers for public reads. hls.js is a separate lazy chunk, loaded only when a player mounts, so the
first paint never pays for it.

### Tests

`src/test/app.test.tsx` drives the real UI against a mocked transport (fixtures are test-only):

1. homepage renders the live feed shape
2. AniList failure shows a retry state, not invented content
3. catalogue filters write through to the URL
4. latest page shows real airing countdowns
5. genre tiles route to genre pages
6. search overlay suggests, then hands off to results
7. detail → watch resolves an AniFlow manifest, records history, advances to the next episode
8. dub switch hits the documented `audio=dub` parameter
9. native `timeupdate` persists progress
10. skip-intro appears inside the real intro window
11. an unavailable stream explains itself instead of faking playback
12. progress carries into the library and back to the homepage
13. an un-aired title refuses to load a player
14. watchlist persists into the library
15. theme preference applies to `<html>` and persists
16. unknown routes render the custom 404

---

## Attribution & limits

Anime metadata and artwork belong to their respective owners and are provided by
[AniList](https://anilist.co). Streams are resolved and proxied by [AniFlow](https://api.aniflow.cc).
ASH hosts no video files and claims no ownership of the series shown. If a source server has no
stream for an episode, that is a property of the upstream provider — the UI reports it honestly.
