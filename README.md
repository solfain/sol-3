# ASH

A cinematic anime streaming front-end. Dark, warm and unhurried — the artwork leads, the interface
stays out of the way.

ASH is a complete, working product: browse the catalogue, filter it, search it, read a series in
detail, watch episodes with subtitles or dub, and let your place be remembered — without an account.

```
Discovery → Detail → Episode → Playback → Library → Back in
```

---

## Stack

| Concern | Choice |
| --- | --- |
| UI | React 18 + TypeScript, hand-written component layer |
| Routing | React Router 6 (lazy-loaded routes, URL-synced catalogue state) |
| Build | Vite 5 |
| Styling | Plain CSS with design tokens (`src/styles`), self-hosted variable fonts |
| State | Two dependency-free persisted stores (`useSyncExternalStore`) for library + preferences |
| Data | AniList GraphQL (metadata), Yenime (playback embed) |
| Tests | Vitest + jsdom + Testing Library (full journey, mocked transport) |

No UI kit, no CSS framework, no state library, no icon package. Three runtime dependencies total.

---

## The two APIs, as they actually are

**Yenime** (`https://api.yenime.net`) is not a JSON API. Its documented surface is:

```
GET https://player.yenime.net/anime/ani/{anilistId}/{episode}[?dub=1]
GET https://player.yenime.net/anime/mal/{malId}/{episode}[?dub=1]

window.addEventListener('message', (event) => {
  if (event.data?.type !== 'PLAYER_EVENT') return
  const { event, currentTime, duration } = event.data.data
  // play | pause | seeked | ended | timeupdate (every 5s)
})
```

So ASH embeds the player exactly as documented and reflects its **real** state: progress, play/pause,
the `ended` event and autoplay-next all come from those postMessage events. Because the player is a
cross-origin frame, ASH does not fake volume or speed sliders it cannot reach — that controls cluster
lives inside the Yenime player, and the UI says so plainly on the watch page.

**AniList** (`https://graphql.anilist.co`) supplies every piece of metadata, keyed by the same AniList
id the player uses. Field names come from AniList's published `Media` / `Page` schema (`bannerImage`,
`coverImage.extraLarge`, `nextAiringEpisode`, `relations`, `recommendations`, `characters`,
`streamingEpisodes`, `rankings`, `stats`, `GenreCollection`, …). Nothing is invented; where the API has
no value, ASH renders nothing rather than placeholder content.

### Integration layer

```
src/api/
  queries.ts    GraphQL documents (card + detail fragments, aliased home feed)
  client.ts     POST transport: pacing, dedupe, TTL cache, retry/backoff, health channel
  normalize.ts  defensive raw → domain mapping (null-safe for obscure entries)
  anime.ts      the only service the UI may call (feed, catalogue, detail, genres, recommendations)
  yenime.ts     embed URL builder + validated PLAYER_EVENT parser
```

Highlights:

- **Pacing** — requests are spaced ≥480 ms apart, well under AniList's ~90 req/min ceiling.
- **Caching** — memory + `sessionStorage` with per-query TTLs (5 min feeds, 20 min detail, 24 h genres),
  pruned by entry count and size.
- **Retry** — 429s honour `Retry-After`; transient 5xx/network errors back off twice; a small health
  channel surfaces "AniList is throttling — retrying" instead of silently hanging.
- **Query budget** — the homepage is a single GraphQL request using aliased `Page` selections.
- **Safety** — `isAdult: false` on every catalogue query.

---

## What is in the product

**Home** — cinematic featured slider (real banners, synopsis, pause on hover, numbered indicators),
continue watching, ranked trending, season spotlight, most popular, critically-acclaimed mosaic,
recently updated, recently added, personalised recommendations (falls back to curated top-rated when
your library is empty), genre strip.

**Explore** — full catalogue with genre, season, format, status and seven sort orders. Every filter is
URL state, so any view is shareable. 30 per page with numbered pagination and a live total count.

**Search** — ⌘K / `/` overlay with debounced instant suggestions, keyboard navigation, recent searches
(removable), and a full results page with posters, filters and honest empty/error states.

**Genres** — index of real AniList genres, each tile backed by artwork from a genuinely popular series
in that genre, plus individual genre pages with a local blurb, sibling genres and sortable listings.

**Anime detail** — full-bleed banner, poster, alternate titles, score/status/runtime/studio, genre
links, airing countdown, synopsis with optional spoiler blur, complete episode picker (chunked for
1,000-episode shows, searchable by title), characters with Japanese voice actors, relation groups,
community recommendations, information table, community status bar, tags and external links.

**Watch** — genuine Yenime embed with SUB/DUB (documented `?dub=1`), previous/next, episode jump and
nearby-episode rail with real thumbnails when AniList provides them, live progress and timecode from
player events, wrapper fullscreen, keyboard shortcuts (`N` `P` `F` `D`), autoplay-next countdown,
watch-history and progress persistence, up-next card, and a watchdog that offers reload / other audio /
open-in-new-tab if the player never reports.

**Library** — continue watching, watchlist, favourites, episode history; removal, per-section clearing,
and JSON export.

**Settings** — three themes, four accents, default audio, autoplay + countdown, progress saving, title
language (English/Romaji), spoiler blur, reduced motion, hero rotation, storage stats, cache clearing
and two-step destructive actions.

**Plus** — About, Contact (validated form that prepares a real message, with copy/mail-app handoff),
Privacy, Terms, and a custom 404 that recommends something real instead.

### Persistence

All local, all inspectable:

- `ash:library:v1` — watchlist, favourites, per-title progress (`episode`, `position`, `duration`),
  episode history (200 entries), recent searches.
- `ash:preferences:v1` — the settings above.
- `ash:api:*` (session only) — short-lived AniList response cache.

Stores are cross-tab aware, tolerant of corrupt JSON, and never require a login.

---

## Running it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build
npm test           # 14 journey tests (Vitest + jsdom)
```

The app talks to `graphql.anilist.co` and `player.yenime.net` directly from the browser, so both must
be reachable and the AniList API must allow your origin (it sends permissive CORS headers for public
queries). No keys, no backend, no accounts.

### Tests

`src/test/app.test.tsx` drives the real UI through a mocked GraphQL transport (fixtures are test-only;
production code never reads them):

1. homepage renders the live feed shape
2. API failure shows a retry state, not invented content
3. catalogue filters write through to the URL
4. latest page shows real airing countdowns
5. genre tiles route to genre pages
6. search overlay suggests, then hands off to results
7. detail → watch builds the exact Yenime embed URL, records history, advances to the next episode
8. dub toggle adds `?dub=1`
9. PLAYER_EVENT progress is persisted to the library
10. watchlist survives into the library
11. theme preference applies to `<html>` and persists
12. unknown routes render the custom 404
13. progress saved on the watch page appears in the library and on the homepage
14. an un-aired title refuses to load a player

---

## Design notes

- **Palette** — ink `#07080a` → charcoal surfaces, warm ivory type, one ember accent used only for
  actions, progress and focus. Themes: Ash, Midnight (cool), Ink (true black).
- **Type** — Sora for display, Inter for reading, both self-hosted variable fonts; tabular numerals
  everywhere numbers matter.
- **Motion** — a single easing family, short durations, hero drift on the active slide only, all of it
  switchable off (setting + `prefers-reduced-motion`).
- **Cards** — fixed 2:3 art with colour-matched loading backgrounds, score chip, hover zoom, stacked
  quick actions, progress rail. Nothing animates that is not interactive.
- **Layout** — one 1700 px shell, one gutter scale, one radius scale; sections share the same rhythm
  on every page.

---

## Attribution & limits

Anime metadata and artwork belong to their respective owners and are provided by
[AniList](https://anilist.co). Playback is delivered by [Yenime](https://api.yenime.net). ASH hosts no
video files and claims no ownership of the series shown. If a stream is unavailable, that is a
property of the upstream provider — the UI reports it honestly rather than pretending otherwise.
