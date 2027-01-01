# SEQUENCE — Implementation Plan

Stages 2–7, following the brief. Each stage ends with a **verification gate** that
must pass before the next stage starts. No stage may be reported complete on the
strength of mock data.

---

## Stage 2 — Application foundation

**Goal:** a running Tauri 2 app with SEQUENCE's own design and an empty-but-real
playback architecture.

* Scaffold Tauri 2 + React + TypeScript + Vite.
* Theme system (dark charcoal default, light mode, accent colour, 3 interface
  themes) on CSS custom properties.
* Design tokens, typography scale, icon set, layout shell (sidebar + content +
  playback bar).
* Screens scaffolded: Home, Search, Discover, Library, Playlists, Queue,
  Now Playing, Settings.
* Rust skeleton: `providers/` (trait + 4 stubs), `audio/` (engine interface),
  `resolve/` (orchestrator skeleton), `store/` (SQLite schema), `net/`.
* SQLite schema created; a `settings` table seeded with defaults.

**Gate:** `npm run build` + `cargo check` clean; app launches on Windows with the
shell, navigation and an empty queue; theme switch works and persists.

---

## Stage 3 — Playback integration

**Goal:** real audio, from a real provider, through one engine.

* Port the **Spotube audio engine** to Rust: `engine.rs`, `source.rs`, `dsp.rs`,
  `mpeg_ts.rs`, `dash_manifest.rs` (the reference implementation is AGPL — see the
  licence decision in `stage-1-report.md` §6).
* Wire `ResolvedStream` → engine: progressive HTTP with range seeking first.
* Implement **one** provider end-to-end as the reference implementation
  (**Limusic's InnerTube path**, because it is pure Rust with no binary
  dependency) — search → candidates → resolve → probe → play.
* Prove audible playback: play a track, pause, resume, seek, change volume,
  observe position advance, hear audio.

**Gate:** **audible** playback of a real track, plus pause/resume/seek, verified
by listening and by the position counter advancing.

---

## Stage 4 — Automatic fallback

**Goal:** all four providers live, one search, one queue, automatic switching.

* Implement the remaining three providers:
  * **Riff** — SoundCloud search/resolve + the ported `scoreStreamCandidate`.
  * **Nuclear** — the Rust yt-dlp bridge (search / get_stream / get_playlist) plus
    the yt-dlp provisioning module (pinned download + SHA-256 + hourly update).
  * **Spotube** — InnerTube/NewPipe candidate search with the confidence scorer,
    ISRC lookup and cover-art dHash tiebreaker.
* Unified search screen: query all four concurrently, merge, dedupe, rank by
  score, group by source.
* The orchestrator from `architecture.md` §3: candidates → score → resolve →
  probe → play, with per-provider circuit breakers and failure memory.
* Manual source selection ("Play from ▾"), pinned per session.
* Source badge in the playback bar; unobtrusive fallback notice.

**Gate — every one of these must be executed and observed, not simulated:**

| Test | How it is forced | Expected |
|---|---|---|
| Real search, each of the 4 sources | live query per provider | results returned |
| Real playback, each of the 4 sources | play a track known to exist per source | audio heard |
| Automatic fallback | disable provider A (config/breaker), request a track | B/C/D tried in order, playback succeeds |
| Fallback order honoured | A broken, B broken, C good | C plays, and the log shows A→B→C |
| Unavailable track | a known-removed recording | all sources tried, then a clear error — **no substitution** |
| Network failure | kill the network | `Unreachable` reported as an outage; the queue **holds**, it does not skip or delete |
| Expired stream | reuse a cached expired URL | detected via `expires_at`/`expire=`, re-resolved |
| Stream expires mid-playback | play past expiry | engine error → next candidate tried → playback continues |
| Provider recovers | re-enable a broken provider after cooldown | it is used again |
| No infinite retry | count attempts per request | bounded (≤4 sources × ≤3 candidates) |

---

## Stage 5 — Library and music features

* SQLite-backed library, favourites, playlists (create/rename/delete/reorder),
  recently played, search history.
* Queue management: reorder, remove, clear, play-next, shuffle, repeat
  (off/one/all), drag-to-reorder.
* Now Playing: large artwork, title/artist/album, source badge, progress,
  lyrics panel, queue peek, equalizer toggle.
* Lyrics: implement the shared lyric provider roster (LRCLIB first, then the
  others) with plain + synced (LRC) support.
* Equalizer: 10-band, persisted presets.
* Search history and "recent searches".
* Album/artist pages from provider metadata.

**Gate:** every feature persists across an app restart and is exercised on the
real data set.

---

## Stage 6 — Polish and optimization

* Startup budget: cold start < 1.5 s to interactive shell; lazy-load heavy
  screens.
* Idle CPU ≈ 0 %; measure RAM after 30 min of playback.
* Artwork: disk cache keyed by URL hash, LRU eviction, size cap, async decode.
* Provider request budget: dedupe identical in-flight queries, coalesce search
  across sources, respect per-provider rate limits.
* Animation budget: CSS transforms only, `prefers-reduced-motion` honoured.
* Error surface: a single, calm error presentation; no modal spam.
* Windows: window state restore, media keys / SMTC integration, taskbar overlay
  optional, jump-list later.

**Gate:** measured numbers reported (startup, idle CPU, RAM) — not estimates.

---

## Stage 7 — Windows release

* Tauri bundler: NSIS installer + portable `.exe`.
* Icons, version metadata, file associations for audio files (later).
* Code-signing notes (unsigned build acceptable for a first release; documented).
* Release build, install on a clean Windows machine, full smoke test of every
  feature from Stages 3–6.
* Published notes that state **exactly** which providers were verified working,
  and which were not.

---

## Verification method (applies to every stage)

1. **No mocks in the verification path.** Provider tests hit the real network.
2. **Audio is verified by listening**, not by a resolved URL. A 200 response is
   not proof of playback.
3. **Fixtures for unit tests only** — recorded provider responses for the
   matcher, the expiry logic and the queue logic.
4. **Every provider has an independent test entry point**:
   `cargo test --package sequence -- --ignored provider::limusic_live` etc.
5. **A written report per stage** listing what was executed, what passed, what
   failed, and what could not be tested in the current environment.

---

## Known environment constraint

The development sandbox used for this project has **no Rust toolchain** and
**no access to `crates.io`, `youtube.com`, `music.youtube.com`,
`api.soundcloud.com` or `api-partner.spotify.com`** (verified: HTTP 000).
The React/TypeScript front end can be built and type-checked here; the Rust
backend cannot be compiled, and no provider traffic can be made.

Therefore: Stage 2's frontend can be completed here; **Stages 3–7 require a
machine with a Rust toolchain and open network** (the target Windows machine).
Every Stage 3+ result will be reported as *untested* until it has actually been
compiled and played.
