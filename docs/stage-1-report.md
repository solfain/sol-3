# SEQUENCE — Stage 1: Repository Inspection Report

**Status:** Stage 1 complete. No application code has been written yet.
**Date:** 2026-01-01
**Method:** All four repositories were cloned at `HEAD` and read at source level (not via READMEs alone).

| Project | Repo (actual) | Language | License | Stars |
|---|---|---|---|---|
| Riff | `rootscripts/riff` | JavaScript (Electron) | **AGPL-3.0** (`LICENSE`; `package.json` incorrectly says MIT) | 1.0k |
| Nuclear | `nukeop/nuclear` | TypeScript + Rust (Tauri 2) | **AGPL-3.0-only** | 19.3k |
| Spotube | `team-spotube/spotube` (the prompt's `TeamSpotube/spotube` 404s; this is the canonical repo) | Kotlin (Compose MP) + Rust | **AGPL-3.0** | 51.7k |
| Limusic | `SimoHypers/limusic` | Rust (GPUI, native) | **GPL-3.0-or-later** | 2.7k |

All four are **actively maintained** (last pushes within days of this inspection) and all four are **copyleft**. See §6 — this is the single most consequential finding of Stage 1.

---

## 0. Sandbox constraints (affects Stage 2+ execution)

Verified from inside the agent sandbox:

| Capability | Status |
|---|---|
| `node` / `npm` | ✅ v22.22.3 / 10.9.8 |
| `registry.npmjs.org` | ✅ reachable (HTTP 200) |
| `cargo` / `rustc` | ❌ **not installed**, and `apt` has no `rustc` package |
| `crates.io`, `static.rust-lang.org` | ❌ **unreachable** (HTTP 000) — `rustup`/`cargo` cannot be installed or used |
| `youtube.com`, `music.youtube.com`, `api.soundcloud.com`, `api-partner.spotify.com` | ❌ **unreachable** — no real provider traffic possible |

**Consequence:** the React/TypeScript front end can be built, type-checked and unit-tested in this sandbox. The Rust backend **cannot be compiled here at all**, and **no real playback, search or fallback test can be executed here**. All Stage 3–7 verification must run on a machine with a Rust toolchain and unrestricted network (the user's Windows box). I will not fabricate playback test results.

---

## 1. Riff — `rootscripts/riff`

**Shape:** Electron app. `src/main/` (Electron main), `src/renderer/` (vanilla JS + WebGL), `src/server/server.js` (**750 KB / ~18 400 lines**) — a monolithic Node HTTP server that does *all* provider work. Not Tauri, not Rust.

**What it actually does**

| Concern | Implementation | Location |
|---|---|---|
| YouTube Music search | InnerTube `browse` (`ytmusicSearch`) | `src/server/server.js:4547` |
| YouTube search | InnerTube `search` (`directYoutubeSearch`) | `src/server/server.js:3127` |
| SoundCloud search | `yt-dlp scsearch{limit}:{query}` → JSON | `src/server/server.js:2145` |
| SoundCloud stream | Scrapes `client_id` out of `sndcdn.com` JS bundles, then `api-v2.soundcloud.com` | `src/server/server.js:2035`, `:2084` |
| YouTube stream | InnerTube `/player` + signature/cipher handling, with `yt-dlp` as a fallback extractor | `getVr` `:1766`, `executeYtDlp` `:3224` |
| Playback | HTML5 `<audio>` in the renderer + WebAudio (Tone.js) for EQ/normalisation | `src/renderer/modules/audio.js` |
| Queue / shuffle / repeat | Renderer-side state machine | `src/renderer/modules/state.js:186` |
| Lyrics | **9 providers**: LRCLIB, Genius, NetEase, QQ Music, Kugou, Musixmatch, AMLL TTML, Word-level, LRC | exported at `src/server/server.js:18414` |
| Cache | Disk LRU + in-RAM blob cache, `isStreamCacheExpired` honours the `expire=` param on the URL | `src/server/server.js:1489` |

**The most valuable thing in Riff: `scoreStreamCandidate()` (`src/server/server.js:7414`).**
A ~180-line weighted scorer that decides whether a candidate is *the same recording*:

* exact / partial artist match (+75 / +55), artist found in the title (+40/+20), otherwise **hard reject (-999)**;
* title token hit ratio (+0…60), penalty when <50 % of tokens match;
* penalty for **unrequested extra tokens** ("Explained", "Mashup", "Last Part");
* **version-marker symmetry** — `(Slowed)`, `(Remix)`, `(Live)` present on one side only ⇒ ±120/±60;
* rejects karaoke/tribute/"(By X)" channels outright;
* duration similarity: ≤5 s ⇒ +25, ≤12 s ⇒ +10, >20 s ⇒ −45, >40 s ⇒ −120.

This is exactly the "match the actual recording, do not substitute a different one" requirement in the brief. It is the single best-matched piece of logic in any of the four projects.

**Riff's fallback** is a *source cycle*, not a per-track candidate chain:
`SOURCE_CYCLE_ORDER = ['ytmusic','soundcloud','youtube']` (`:7383`), rotated by `getSourceOrderForCycle` (`:7386`) / `getNextCycleSource` (`:7392`). `handleStreamInfo` (`:7629`) fetches candidates per tier, dedupes, scores them with `scoreStreamCandidate`, caps each tier at **3** candidates (`maxCand`), and keeps a `failedIds` set so a failed id is not retried. Stream URLs are cached and expired by the URL's own `expire=` query parameter (`:1489`).

**Reusable from Riff:** the scoring algorithm (port to Rust), the lyrics provider list, the source-cycle concept, the `expire=`-aware stream cache expiry, `parseByteRange` (`:572`).

**Not reusable:** everything is JavaScript running inside Electron's Node process. The 750 KB single file is not a codebase to copy into a Tauri/Rust app. The renderer UI is vanilla JS and must not be copied (SEQUENCE needs its own identity anyway).

**Security / legal problems in Riff (do NOT copy):**

1. `--no-check-certificates` is passed to **yt-dlp in 8 places** (`:2158`, `:3840`, `:7980`, `:8044`, `:10542`, `:10622`, `:10655`, `:14383`). This disables TLS verification on every yt-dlp invocation — a live MITM surface. **SEQUENCE will not do this.**
2. The SoundCloud `client_id` is obtained by scraping `sndcdn.com`'s JS bundles for a 32-char token. That is a deliberate circumvention of SoundCloud's client gating. **SEQUENCE will not reproduce it.**
3. A hardcoded Google OAuth **client id** (`171523925886-…apps.googleusercontent.com`) ships in `src/main/google-oauth.js`. It is an install-time public id, not a secret, but SEQUENCE will make it a user-supplied setting instead.
4. The local server binds `127.0.0.1` on an ephemeral port and guards mutating routes with an `x-riff-token` (`TOKEN_PROTECTED_ROUTES`, `:12343`) — that pattern is good and worth copying.

---

## 2. Nuclear — `nukeop/nuclear`

**Shape:** pnpm monorepo. `packages/player` (Tauri 2 + React 19 + Tailwind 4 + TanStack Router), `packages/model` (shared domain types), `packages/plugin-sdk` (provider contract), `packages/hifi` (WebAudio wrapper), `packages/themes`, `packages/tools`.

**This is the closest thing to SEQUENCE's intended shape** — Tauri 2 + React + TypeScript + Rust, with a plugin/provider host. Its Rust side is `packages/player/src-tauri`.

**What it actually does**

| Concern | Implementation | Location |
|---|---|---|
| Provider abstraction | `ProviderKind = metadata | streaming | discovery | lyrics | dashboard | playlists` registry with an "active provider" per kind | `packages/player/src/services/providersHost.ts` |
| Streaming provider contract | `searchForTrack(artist,title,album)` → `StreamCandidate[]`, `getStreamUrl(candidateId)` → `Stream` | `packages/plugin-sdk/src/types/streaming.ts` |
| Candidate model | `Stream { url, protocol, mimeType, bitrateKbps, codec, container, durationMs, source }`, `StreamCandidate { id, title, stream?, lastResolvedAtIso, failed, source }` | `packages/model/src/streaming.ts` |
| Resolution pipeline | `candidatesForTrack` → `ItemStreamResolver.tryCandidatesInOrder` (recurses on `candidate.failed`) | `packages/player/src/services/streamResolution/{candidateSource,itemStreamResolver}.ts` |
| Stream expiry | `isStreamExpired` via `playback.streamExpiryMs` setting; `hasFreshStream` short-circuits re-resolution | `packages/player/src/services/streamingHost.ts` |
| Retry | `withRetry(fn, maxAttempts, baseDelayMs)` with exponential backoff | `packages/player/src/services/streamingHost.ts` |
| **Search + stream (Rust)** | **yt-dlp** — `ytdlp_search` / `ytdlp_get_stream` / `ytdlp_get_playlist` via NDJSON | `packages/player/src-tauri/src/ytdlp.rs:165,232,303` |
| yt-dlp provisioning | Download + checksum + self-update, binary in app data | `packages/player/src-tauri/src/ytdlp_setup.rs` |
| **CORS/Range proxy (Rust)** | axum server on `127.0.0.1:9100-9109`; `/stream/{base64url(url)}` forwards `Range`, `Content-Range`, `Accept-Ranges`; CORS `*` | `packages/player/src-tauri/src/stream_server.rs` |
| Playback | **No Rust engine.** HTML5 `<audio>`/MSE in the webview via `@nuclearplayer/hifi` (Sound, CrossfadeSound, Equalizer, BiQuadFilter, MSE fMP4 session, StallDetector) | `packages/hifi/src` |
| Queue / shuffle / repeat | `PlayOrder` value object — shuffle, playNext, remove, repeat modes, **keeps the current item first after shuffle** | `packages/player/src/stores/queue/playOrder.ts` |
| Lyrics | Provider-host driven; multi-provider with fallback + type ranking | `packages/player/src/services/lyricsHost.ts` |
| Persistence | SQLite via `sqlx` | `packages/player/src-tauri/src/db.rs` |

**Two important realities:**

* **Nuclear's repo contains no working streaming provider.** The actual providers live in *separate* plugin repositories that the core loads at runtime (`packages/player/src/services/plugins/`). Since the brief restricts SEQUENCE to the four named projects, I will **not** pull in external Nuclear plugin repos. What Nuclear gives us directly is (a) the provider/candidate/verification *architecture* and (b) a **real Rust yt-dlp bridge** (`ytdlp.rs`) that is in-tree and works.
* **Nuclear has no Rust audio engine.** Playback is webview HTML5 audio. That conflicts with the brief's "a reliable Rust audio engine" and with the requirement that all four sources feed *one* engine. SEQUENCE will use Rust audio and take Nuclear's *architecture*, not its playback layer.

**Reusable from Nuclear:** `ytdlp.rs` + `ytdlp_setup.rs` (Rust yt-dlp bridge — the highest-value item here), `stream_server.rs` (Rust CORS+Range proxy), the `StreamCandidate`/`Stream` model, the `StreamingProvider` contract shape, `ItemStreamResolver` control flow, `PlayOrder` queue semantics, `hifi`'s stall-detection / MSE / crossfade *design ideas* (not the code).

**Security:** clean — no `danger_accept_invalid_certs`, no `--no-check-certificates`, no hardcoded secrets found. reqwest defaults (TLS verification on) are used everywhere.

---

## 3. Spotube — `team-spotube/spotube`

**Shape:** Compose Multiplatform (Kotlin) desktop + Android/iOS, with a **Rust audio engine exposed over UniFFI**. `composeApp/src/commonMain/rust/` is a Rust library crate.

**Why Spotube matters most: it is the only one of the four with a production-quality, pure-Rust, CPAL+Symphonia desktop audio engine** — exactly the architecture the brief asks for.

**The Rust engine** (`composeApp/src/commonMain/rust/audio_engine/`)

| File | Lines | What it gives SEQUENCE |
|---|---|---|
| `engine.rs` | 1838 | CPAL output stream; one mixer for main track + crossfade tail; per-track decode/resample on worker threads; `CancelToken` (atomic + wake channel) so a blocked decoder wakes instantly instead of polling; `AudioEngineSnapshot { playing, paused, buffering, completed, position_ms, duration_ms, error, output_disconnect_count }` polled by the UI; speed 0.25–4.0× |
| `source.rs` | 1318 | `open_source(url, protocol, start_ms)`; `HttpMediaSource` with **byte-range seeking**; `HlsSource`; local files; shared `ureq::Agent` so TLS sessions are reused; hard caps on manifest size (16 MB), init-map size (32 MB) and total body-read duration (60 s) to resist a trickling server |
| `dsp.rs` | 495 | **10-band ISO equalizer** (31.25 Hz → 16 kHz) with per-band biquad coefficients, per-channel filter state preserved across edits so changes don't click, preamp, bypass; **streaming resampler** that also applies playback speed |
| `dash.rs` + `dash_manifest.rs` | 150 + — | DASH manifest parsing (MPD → segments) |
| `mpeg_ts.rs` | — | MPEG-TS demux for HLS segments (Symphonia can't) |
| `audio_analysis.rs` | — | `ebur128` loudness (EBU R128) analysis |
| `Cargo.toml` | — | The exact dependency set that makes it work: `symphonia 0.6` (features `all`), `symphonia-opus 0.1.3`, `aac-decoder-symphonia 0.0.2` (Symphonia's own AAC lacks SBR/HE-AAC), `mpeg2ts-reader 0.18`, `cpal 0.18`, `crossbeam-channel 0.5`, `ureq 3.6`, `ebur128 0.1` |

**Matching:** `composeApp/.../plugin_apis/newpipe_yt/RealNewPipeAudioAPI.kt` computes a **confidence score 0.0–1.0** for a candidate: title match +0.30, uploader match +0.30, duration ≤3 s +0.25 / ≤10 s +0.15 / ≤30 s +0.05, artist-in-title +0.10, album-in-title +0.10, `"- Topic"` auto-channel +0.10, **version mismatch −0.25** (live/remix/cover/slowed/nightcore/…). Two guardrails worth copying verbatim:
* *no title match ⇒ confidence capped at 0.5*, so a same-artist/same-length different song can never short-circuit;
* *an ISRC hit with matching uploader + tight duration may clear the threshold even without a title match* (handles cross-script titles).
Tie-breakers: **ISRC lookup** and **cover-art perceptual hash (dHash)**.

**Plugin contract** (`plugin_interfaces/.../audio/AudioAPI.kt`): `getStreamsByTrack(track): List<AudioSource>`, `getStreamsOfAudioSource(source): List<AudioSource.Streamed>`, `search(query)`, `supportedQualities`. Streams are typed `PROGRESSIVE | HLS | DASH` with `codec`/`container`/`bitrate`/`sampleRate` — a clean, provider-neutral stream description.

**Server side:** `core/server/StreamProxy.kt` + `CacheManager.kt` + `SegmentCache.kt` — a Kotlin local proxy with `parseRange()`, segment caching and segment joining for HLS/DASH.

**Not reusable:** all Kotlin (UI, DI/Koin, Zipline plugin VM, Compose). Zipline (Kotlin scripting) is a heavy plugin sandbox with no equivalent in Tauri/React and no value to SEQUENCE. Spotube's UI is Compose and must not be copied.

**Security:** no `danger_accept_invalid_certs` found. `ureq` verifies TLS by default. One hardcoded value: a **Discord RPC application id** in `DiscordRpcService.kt:44` — a public client id, not a credential; SEQUENCE will make it a user setting.

**The Spotify caveat:** Spotube's *metadata* provider is a separate community plugin (`sonic-liberation/spotube-plugin-spotify`) that embeds a Spotify client id. SEQUENCE will **not** embed that. Spotube's *audio-source* provider (NewPipe/YouTube) is the part SEQUENCE needs, and it needs no credential.

---

## 4. Limusic — `SimoHypers/limusic`

**Shape:** native Rust + GPUI (no Electron, no webview). Workspace: `crates/innertube`, `crates/player`, `crates/core`, `crates/karaoke`, `crates/login`, `crates/sync-server`, `crates/listen-protocol`.

**Limusic is the most directly reusable Rust in the set**, because it already solved "YouTube's internal API in pure Rust" — the hardest part of this problem.

| Concern | Implementation | Location |
|---|---|---|
| InnerTube transport | `InnerTube::post` with client identity, visitor data, cookie jar, session healing, `sapisid_hash` (SHA-1) | `crates/innertube/src/transport.rs` |
| Client identities | JSON-configurable `clients.json` (WEB_REMIX, VISIONOS, TVHTML5_SIMPLY, IOS_MUSIC, …), overridable from app data without recompiling | `crates/innertube/src/clients.rs` |
| **Fallback order** | `STREAM_FALLBACK_ORDER = ["VISIONOS","TVHTML5_SIMPLY"]`, `stand_in("VISIONOS") → "VISIONOS_1_02"` | `crates/innertube/src/clients.rs` |
| Search | `search_songs`, `search_videos`, `search_all`, `search_suggestions`, `search_cards`, `more_songs` | `crates/innertube/src/endpoints.rs:156-268` |
| Stream resolution | `/player` → `PlayerResponse` → `StreamingData { formats, adaptive_formats, expires_in_seconds, hls_manifest_url }` | `crates/innertube/src/models/player.rs` |
| **Format selection** | `find_format(data, quality)` — prefers the original (non-dubbed) track, then `quality_rank` → channels → codec → bitrate; `find_video_format`; `hls_audio_rendition`; `pick_hls_variant` | `crates/innertube/src/models/player.rs:323` |
| **Last-ditch extractor** | `rustypipe` at the *videoId* level: "our direct clients failed → ask rustypipe to resolve the whole id" | `crates/innertube/src/rustypipe_fallback.rs` |
| Error taxonomy | `ResolveError::{AllClientsFailed, UploadUnavailable, SignInRequired, NotOffered, LocalMissing, Unreachable, StreamsUnreachable, StreamSilent}` + `affects_every_track()` | `crates/core/src/orchestrator.rs:73` |
| **Stream validation** | Every candidate URL is HEAD/range-probed before it is trusted | `crates/core/src/orchestrator.rs:1042` |
| **The orchestrator** | The full fallback chain with per-videoId failure memory, HIGH two-pass, off-hot-path self-heal | `crates/core/src/orchestrator.rs` (82 KB) |
| Lyrics | **9 providers**: LRCLIB, lrc.red, limusic.app, unison, lyricsplus, YouTube timed, NetEase, QQ Music, Kugou | `crates/core/src/lyrics.rs:68-90` |
| Auth | OAuth + cookie login (`crates/login`) | `crates/login` |
| Playback | **libmpv** (`libmpv2` 4.x) — play/pause/seek/volume/crossfade/gapless/loudness-norm | `crates/player/src/lib.rs` (179 KB) |
| Equalizer | mpv `af` filter chain, smooth gain ramps, spectrum capture | `crates/player/src/eq.rs` |
| Media controls | `souvlaki` (MPRIS on Linux) + Windows SMTC | `crates/core/src/media_controls` |

**The two best ideas in Limusic (and the clearest "steal this" for SEQUENCE):**

1. **A verdict is not an outage.** `rustypipe_fallback.rs` distinguishes *"YouTube answered and refused this track"* (a verdict — skip the track) from *"nothing answered at all"* (an outage — don't skip, don't delete). `orchestrator.rs` generalises it: `ResolveError::affects_every_track()` decides whether the queue should skip forward or hold. Without this distinction, a network blip walks the entire queue and deletes every row it passes. **SEQUENCE will adopt this verbatim.**
2. **The stream URL is not trusted until probed.** Every resolved URL is HEAD/range-validated before the engine touches it, because a 200 on a HEAD does not mean the audio will play.

**Why not libmpv for SEQUENCE:** it is a large external native dependency (mpv + a `libmpv` shared library per platform), it gives video frames we do not need, and it makes the Windows installer fragile. The brief asks for Symphonia + CPAL, and Spotube already proves that combination handles every format the providers actually deliver (Opus/WebM, AAC/MP4, HE-AAC, HLS MPEG-TS, DASH). **Decision: CPAL + Symphonia, engine modelled on Spotube's.**

**Not reusable:** the GPUI UI (SEQUENCE uses React), `crates/karaoke` (ONNX vocal removal — out of scope, heavy), the `souvlaki`/mpv player layer, `crates/sync-server`.

**Security:** clean — rustls everywhere, `rustls-tls` + `webpki-roots`, no invalid-cert bypasses found.

---

## 5. Cross-project comparison

| | Riff | Nuclear | Spotube | Limusic |
|---|---|---|---|---|
| **Stack** | Electron + vanilla JS | **Tauri 2 + React + TS + Rust** | Compose MP (Kotlin) + Rust | Native Rust + GPUI |
| **Rust audio engine** | ✗ (HTML5 audio + Tone.js) | ✗ (HTML5 audio / MSE) | ✅ **CPAL + Symphonia** | ✅ libmpv |
| **Provider abstraction** | ad-hoc `platform` string | ✅ **provider host + kinds** | ✅ plugin API (`AudioAPI`, `MetadataAPI`) | ✗ (single network) |
| **Candidate model** | ad-hoc | ✅ `StreamCandidate` + `Stream` | ✅ `AudioSource.Basic` / `.Streamed` | `Format`/`StreamCandidate` |
| **Fallback chain** | source cycle (3 tiers) | candidate chain per provider | per-plugin candidate list | **client chain + rustypipe net + verdicts** |
| **Track matching** | ✅ **best scorer** | plugin-provided | ✅ **confidence + ISRC + dHash** | metadata-side, no scorer |
| **Stream validation** | ✅ range probe | ✅ verification service | ✅ decode-time | ✅ HEAD/range probe |
| **Lyrics providers** | 9 | plugin-driven | LRCLIB (+plugin) | 9 |
| **Queue model** | renderer array | ✅ `PlayOrder` value object | Media3-ish | `state.rs` |
| **License** | AGPL-3.0 | AGPL-3.0-only | AGPL-3.0 | GPL-3.0-or-later |

**Four projects, four genuinely different jobs — which is exactly what SEQUENCE needs:**

| Project | SEQUENCE's role | Concrete assets to port |
|---|---|---|
| **Limusic** | **YouTube Music source + the fallback design** | `innertube` crate (transport, clients, search, player, format selection), `orchestrator.rs` error taxonomy & verdict-vs-outage rule, lyrics providers, `rustypipe` last-ditch net |
| **Riff** | **Second source (SoundCloud) + the match scorer + lyrics breadth** | `scoreStreamCandidate` → Rust, source-cycle ordering, `expire=`-aware cache, lyrics provider roster, byte-range parsing |
| **Nuclear** | **Third source (yt-dlp extraction) + the architecture** | `ytdlp.rs`/`ytdlp_setup.rs` (Rust), `stream_server.rs` (Rust proxy), `StreamCandidate` model, provider contract, `ItemStreamResolver` flow, `PlayOrder` |
| **Spotube** | **The audio engine + the confidence matcher** | `audio_engine/{engine,source,dsp}.rs`, `mpeg_ts.rs`, `dash_manifest.rs`, `audio_analysis.rs`, Cargo dependency set, `RealNewPipeAudioAPI` confidence model |

No two of them duplicate the same job — so "all four are equally important" is satisfiable honestly rather than by wiring one up and naming three.

---

## 6. Licensing — the blocking issue

| Repo | License | Consequence of copying code |
|---|---|---|
| Riff | AGPL-3.0 | Derivative work ⇒ **SEQUENCE must be AGPL-3.0**, and must offer its source to users over the network. |
| Nuclear | AGPL-3.0-only | Same. |
| Spotube | AGPL-3.0 | Same. |
| Limusic | GPL-3.0-or-later | Same (GPL §3 is compatible with AGPL-3.0). |

**Implication.** Any port of the above into SEQUENCE's Rust/TS tree makes SEQUENCE a **copyleft work**. That is compatible with "reuse compatible open-source code where permitted" (§13.7) — but it is a product decision that must be made knowingly, because AGPL obliges source distribution to every network user.

**Options (decision needed, see §9):**

* **A — AGPL-3.0 (recommended).** Reuse the ports directly. Simplest, fastest, most correct. SEQUENCE ships as AGPL-3.0 with source availability. All four projects can be ported verbatim (limiting to AGPL-3.0-only).
* **B — Permissive.** Write clean-room Rust for everything, using the four projects only as *behavioural* references (protocol shapes, fallback semantics, matching heuristics). Weeks more work; no reuse of their source.
* **C — Mixed.** Reuse only Limusic's GPL-3.0 pieces → still forces GPL/AGPL. No advantage over A.

**There is no way to copy code from any of the four and stay MIT/Apache.** SEQUENCE's own *interface* is original in every case (none of their UIs are copied), so the AGPL obligation attaches to the program, not to a "look and feel" claim.

Additionally: **Riff's `package.json` says `"license": "MIT"` while its `LICENSE` file is AGPL-3.0.** The `LICENSE` file governs; Riff must be treated as AGPL.

---

## 7. Security findings to carry forward (and to avoid)

| # | Finding | Where | Action for SEQUENCE |
|---|---|---|---|
| S1 | `--no-check-certificates` on every yt-dlp call (8 sites) | Riff `server.js` | **Never.** Keep TLS verification on; use `rustls`/`native-tls` with webpki roots. |
| S2 | SoundCloud `client_id` scraped from CDN JS | Riff `server.js:2035` | **Never.** Use only public, documented endpoints (or yt-dlp's SoundCloud extractor, which manages its own credentials). |
| S3 | Hardcoded Google OAuth client id | Riff `google-oauth.js` | Make it a user-supplied setting; store in OS keychain. |
| S4 | Hardcoded Discord RPC application id | Spotube `DiscordRpcService.kt:44` | Same — user setting. |
| S5 | Embedded Spotify client id in a community plugin | `spotube-plugin-spotify` | **Never embed.** Prefer metadata from Limusic/Nuclear/Riff. If Spotify metadata is ever added, it must be user-supplied credentials. |
| S6 | Embedded V8 (deno_core) + BotGuard for PoToken | Limusic `crates/core` | Not needed. Limusic's `VISIONOS`/`TVHTML5_SIMPLY` direct-URL clients resolve **without** PoToken or cipher — that is the path SEQUENCE will take. Avoids a ~40 MB V8 dependency. |
| S7 | Unbounded response bodies from providers | (general) | Cap manifest/init-map sizes and total read duration, as Spotube does. |
| S8 | Local proxy with `Access-Control-Allow-Origin: *` | Nuclear `stream_server.rs`, Riff | Acceptable **only** because it binds `127.0.0.1` and the URL is base64url-encoded. Nuclear's proxy validates the scheme is `http(s)`. SEQUENCE must also reject private/loopback targets in the proxy (Riff has `isPrivateHost`/`isPrivateIp` checks at `:499-557` — copy those). |
| S9 | Unbounded `Range` headers | general | Validate ranges, cap sizes (Riff `parseByteRange`, Spotube `parseRange`). |

---

## 8. Technical incompatibilities found

| # | Conflict | Resolution |
|---|---|---|
| T1 | Riff & Nuclear use **yt-dlp**; Limusic uses **raw InnerTube**; Spotube uses **NewPipe (YouTube Extractor)**. Three different YouTube access strategies. | Keep all three. yt-dlp is the most robust and self-updating; raw InnerTube is the lightest and gives exact format control; NewPipe gives ISRC/cover-art matching. Each becomes one SEQUENCE provider. |
| T2 | All four converge on **the same underlying network** (YouTube Music) for three of them. | SEQUENCE must present them as *distinct sources* with distinct identities in the UI, and must not silently collapse them. Their value is different: metadata depth (Limusic), extraction robustness (Nuclear), match quality (Spotube), breadth + SoundCloud (Riff). |
| T3 | **Webview CORS** blocks direct streaming to provider CDN hosts. | Rust-side loopback proxy (Nuclear's `stream_server.rs` pattern) that forwards `Range`. Needed only if the webview is the player — **if SEQUENCE plays in Rust (CPAL), the proxy is only needed for artwork.** Decide in Stage 2. |
| T4 | **Container/codec mismatch**: providers deliver Opus/WebM (itag 251), AAC/MP4 (itag 140), HE-AAC, MPEG-TS segments, HLS/DASH manifests. Symphonia's own AAC lacks SBR. | Adopt Spotube's exact dependency set (`symphonia` all + `symphonia-opus` + `aac-decoder-symphonia` + `mpeg2ts-reader`). |
| T5 | **Expired streams**: googlevideo URLs expire; SoundCloud URLs expire; yt-dlp URLs expire. | Store `expires_at` per stream; re-resolve when stale. Riff's `isStreamCacheExpired` (honours the URL's own `expire=` param) is the cheapest correct rule. |
| T6 | **Bot checks / LOGIN_REQUIRED** on some networks for some clients. | Limusic's client chain (`STREAM_FALLBACK_ORDER`) + `stand_in`. Report `SignInRequired` distinctly — the user can fix it by signing in. |
| T7 | Nuclear's providers are **not in its repo** (separate plugin repos). | Do not import external Nuclear plugins (would violate the "only these four" rule). Use Nuclear's yt-dlp bridge instead. |
| T8 | Spotube's plugin sandbox is **Kotlin/Zipline**; Limusic's UI is **GPUI**; Riff's UI is **vanilla JS**; only Nuclear's is React. | None of the UIs are reused. SEQUENCE's UI is written from scratch. |
| T9 | `rustypipe` (Limusic's last-ditch extractor) panics rather than erroring when visitor-data fetch fails. | Limusic wraps it in `AssertUnwindSafe(...).catch_unwind()`. **Copy that** if rustypipe is used. |
| T10 | Rust toolchain & crates.io unreachable in this sandbox; provider networks unreachable. | Frontend verifiable here; **backend and all playback verification must happen on the user's Windows machine.** See §0. |

---

## 9. Decisions needed from you (before Stage 2)

1. **Licence (blocking).** Option A (SEQUENCE becomes AGPL-3.0, reuse the ports) or Option B (clean-room rewrite, permissive licence, significantly more time)? Everything downstream depends on this.
2. **Provider scope.** Four projects = YouTube Music via three different access strategies + SoundCloud via Riff. Is that acceptable as "four equally important sources", given they overlap upstream? (My recommendation: yes — they are four distinct *integration units* with different strengths, and SEQUENCE adds no fifth project and no provider that isn't reached through one of the four.)
3. **Spotify metadata.** Spotube's metadata plugin embeds a Spotify client id, which the brief forbids and which the AGPL/credential rules discourage. Recommend: **exclude Spotify entirely**; get metadata from Limusic's InnerTube + Nuclear's yt-dlp. Confirm.
4. **Rust toolchain & network.** Stage 3+ needs `cargo` + `crates.io` + provider networks. Can you provide a machine/environment with those (ideally the target Windows box), or shall I structure the work so the Rust side is developed blind and handed over with an explicit "untested — must be compiled and tested on your machine" marker? **I will not report playback as working until it has actually been heard.**
5. **yt-dlp as a dependency?** Nuclear and Riff both ship yt-dlp as a downloaded, checksum-verified side binary. It is the single most robust extractor but adds a binary download + update path. Alternative: pure Rust InnerTube only (Limusic-style). Recommend: **yes, keep yt-dlp** — it is one of Nuclear's four contributions and it materially improves reliability.
6. **Lightweight vs. features.** libmpv (Limusic) gives gapless, loudness normalisation and crossfade nearly free but adds a heavy native dependency. Pure Rust (Spotube-style) is lighter but I must implement crossfade/normalisation myself. Recommend: **pure Rust**, crossfade + EBU R128 normalisation included (Spotube already has `ebur128`).

---

## 10. Stage 1 conclusion

All four repositories were inspected at source level. Findings:

* The four projects are **complementary, not redundant** — Limusic = pure-Rust YouTube + fallback design, Nuclear = yt-dlp + architecture, Spotube = the Rust audio engine + confidence matcher, Riff = the best track-matcher + SoundCloud + lyrics breadth.
* **A single Rust engine can serve all four**: every one of them ultimately yields an HTTP(S) URL + MIME + codec, which is exactly what CPAL + Symphonia needs, and Spotube's engine already proves the format coverage.
* **The fallback algorithm is a synthesis**, not a copy: Limusic's verdict-vs-outage taxonomy + per-videoId failure memory + Riff's source cycle + Nuclear's candidate chain + Spotube's confidence scorer + a shared health/circuit-breaker layer.
* **Every one of the four is copyleft**, so reuse implies AGPL-3.0 for SEQUENCE. This is the one decision that must be settled before code is written.
* **No playback can be verified in this sandbox** (no Rust, no provider network). All Stage 3–7 verification is deferred to a capable machine and will be reported honestly.

Stage 1 is complete. **Stage 2 begins on your go-ahead**, per the six decisions above.
