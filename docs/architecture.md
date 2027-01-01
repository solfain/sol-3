# SEQUENCE — Target Architecture (Stage 2 blueprint)

Derived from the Stage 1 inspection. See `stage-1-report.md` for evidence.

---

## 1. Shape

```
┌──────────────────────────────────────────────────────────────────────┐
│  React + TypeScript  (src/)                                          │
│  Home · Search · Discover · Library · Playlists · Queue ·            │
│  Now Playing · Settings                                              │
├──────────────────────────────────────────────────────────────────────┤
│  Tauri 2  (src-tauri/src/)                                           │
│  commands/   search, resolve, library, playlists, history, settings   │
│  audio/      engine (CPAL+Symphonia) · dsp (EQ, resampler, R128)     │
│  providers/  riff · nuclear · spotube · limusic  (4 impls, 1 trait)  │
│  resolve/    orchestrator · matcher · health · failure-memory        │
│  store/      sqlite (library, favourites, playlists, history)        │
│  net/        http client · proxy · artwork cache                     │
└──────────────────────────────────────────────────────────────────────┘
```

One engine, one queue, one library, one Now Playing. The four sources are
**providers behind one trait** — never four players.

---

## 2. The provider trait (the only integration seam)

```rust
// src-tauri/src/providers/mod.rs

pub enum SourceId { Riff, Nuclear, Spotube, Limusic }

pub enum Protocol { Progressive, Hls, Dash }

pub struct StreamCandidate {
    pub id: String,                       // provider-local id
    pub source: SourceId,
    pub title: String,
    pub artist: String,
    pub album: Option<String>,
    pub duration_ms: Option<u64>,
    pub artwork: Option<String>,
    pub score: f32,                       // 0..1 match confidence
    pub expires_at: Option<i64>,          // unix ms
}

pub struct ResolvedStream {
    pub url: String,
    pub protocol: Protocol,
    pub mime_type: Option<String>,
    pub codec: Option<String>,            // opus | aac | mp3 …
    pub bitrate_kbps: Option<u32>,
    pub sample_rate: Option<u32>,
    pub channels: Option<u8>,
    pub duration_ms: Option<u64>,
    pub expires_at: Option<i64>,
}

pub trait SourceProvider: Send + Sync {
    fn id(&self) -> SourceId;
    fn label(&self) -> &'static str;          // "Riff", "Nuclear", …

    /// Metadata search across this provider.
    async fn search(&self, q: &SearchQuery) -> Result<Vec<TrackHit>, ProviderError>;

    /// Streaming candidates for a specific track (the "find me this recording" step).
    async fn candidates(&self, track: &TrackQuery) -> Result<Vec<StreamCandidate>, ProviderError>;

    /// Turn a candidate into a playable URL.
    async fn resolve(&self, cand: &StreamCandidate) -> Result<ResolvedStream, ProviderError>;

    /// Optional: the provider's own lyrics for this track.
    async fn lyrics(&self, track: &TrackQuery) -> Option<Lyrics> { None }
}
```

`ProviderError` is **the** type that carries fallback semantics:

```rust
pub enum ProviderError {
    /// The provider answered and this recording is not available / not permitted.
    Unavailable { detail: String },
    /// The provider answered but wants an account.
    NeedsAuth,
    /// Transport / DNS / TLS failure — nobody answered.
    Unreachable { detail: String },
    /// The provider answered but is temporarily broken (rate limit, bot check).
    Temporary { detail: String, retry_after_ms: Option<u64> },
}
```

`Unavailable` is a **verdict**; `Unreachable` is an **outage**. SEQUENCE must never
conflate them (Limusic's `FallbackError::answered()` rule, adopted verbatim).

### The four implementations

| Provider | Backed by | Contributes |
|---|---|---|
| **Riff** | Rust port of Riff's InnerTube search + SoundCloud search/resolve + `scoreStreamCandidate` | SoundCloud as a genuinely different network; the best match scorer |
| **Nuclear** | Rust `ytdlp.rs` (search + stream + playlist) | Robust extraction via yt-dlp; the provider/candidate model |
| **Spotube** | Rust port of the InnerTube/NewPipe client + `RealNewPipeAudioAPI` confidence scorer (ISRC + dHash tiebreak) | Highest match accuracy; ISRC & cover-art matching |
| **Limusic** | `innertube` crate (transport, clients, `search_songs`, `/player`) + client fallback chain | Richest metadata, lyrics roster, and the fallback/error design |

Each provider is **independently testable**: `cargo test` per provider with a
recorded-fixture harness, plus a live smoke test behind a `#[ignore]`d tag.

---

## 3. Resolution & fallback — the core algorithm

```
request(track)
  │
  ├─ 1. canonicalise ── title / artist / album / duration / isrc
  ├─ 2. candidates ──── for each healthy provider (parallel, budgeted):
  │                       provider.candidates(track) → Vec<StreamCandidate>
  ├─ 3. score ───────── matcher.score(track, candidate) → 0..1
  │                     · drop < threshold (default 0.30)
  │                     · rank by (score, durationΔ, provider preference)
  ├─ 4. resolve ─────── for the top N candidates (default 3):
  │                     provider.resolve(candidate) → ResolvedStream
  │                     on ProviderError::Unavailable → next candidate
  │                     on ProviderError::Unreachable → mark provider
  │                     unhealthy (circuit breaker), try next provider
  ├─ 5. validate ────── HEAD/range-probe the URL (Limusic validate_stream)
  │                     a URL that answers 200 but 403s mid-stream is dropped
  ├─ 6. play ────────── hand to the audio engine
  │                     if the engine errors within 5 s → mark candidate
  │                     failed → back to step 4 with the next candidate
  └─ 7. outcome ─────── success | all-candidates-failed | outage
```

**Rules baked into the design**

* **Prefer the original source.** The candidate list is ordered by match score
  first, provider preference second — so a better *recording* always wins over
  a more *preferred* provider.
* **Never endlessly retry.** Per-provider circuit breaker (`Unreachable`/`Temporary`
  → 3-minute cooldown, like Riff's `STREAM_COOLDOWN_MS`). Per-candidate failure is
  remembered in SQLite with a TTL (Limusic's per-videoId failure memory).
* **Stream expiry.** Every `ResolvedStream` carries `expires_at`; a stale stream is
  re-resolved instead of played (Riff's `isStreamCacheExpired`, which also honours
  the `expire=` parameter inside the URL itself).
* **Never substitute a different recording.** The scorer rejects mismatched artist,
  unmatched title tokens, unrequested version markers and karaoke/tribute uploads.
* **Manual override.** The Now Playing screen exposes "Play from ▾" listing every
  provider that has a candidate for this track; choosing one pins it for the
  session and is respected by the fallback loop.
* **Visible but unobtrusive.** The active source is shown as a small badge next to
  the track title. When a fallback occurs, a single line appears in the queue
  ("Riff unavailable → playing from Nuclear") and it fades.

---

## 4. Audio engine

**Choice: CPAL 0.18 + Symphonia 0.6, modelled on Spotube's engine.**

```
src-tauri/src/audio/
  engine.rs   CPAL output · one mixer (main + crossfade tail)
              per-track decode on worker threads
              CancelToken (atomic + wake channel) → instant wake on skip
              EngineSnapshot polled by the UI (playing/paused/buffering/
              position_ms/duration_ms/error/output_disconnect_count)
  source.rs   open_source(url, protocol, start_ms)
              HttpSource  (byte-range seeking, shared ureq agent)
              HlsSource   (segment fetch + MPEG-TS)
              DashSource  (MPD → segments)
              LocalSource
  dsp.rs       10-band ISO EQ (biquad, per-channel state preserved)
              resampler (also applies playback speed 0.25–4.0×)
  analysis.rs  EBU R128 loudness (ebur128) → normalisation gain
```

**Dependency set (fixed, from Spotube's proven combination):**
`symphonia = { version = "0.6", features = ["all"] }`, `symphonia-opus`,
`aac-decoder-symphonia` (Symphonia's own AAC lacks SBR/HE-AAC),
`mpeg2ts-reader`, `cpal`, `crossbeam-channel`, `ureq`, `ebur128`.

**Why not libmpv** (Limusic): large native dependency, gives video frames we do
not need, fragile Windows installer, and the brief asks for Symphonia + CPAL.

**Why not webview `<audio>`** (Nuclear, Riff): it cannot give one engine for four
sources with a single queue, and the brief asks for a Rust audio engine.

### Playback API

```rust
pub enum Repeat { Off, One, All }

impl AudioEngine {
    fn load(&self, stream: ResolvedStream, start_at_ms: u64) -> Result<()>;
    fn play(&self); fn pause(&self); fn toggle(&self); fn stop(&self);
    fn seek(&self, ms: u64);
    fn set_volume(&self, v: f32);            // 0.0 – 1.0, smoothed
    fn set_speed(&self, s: f32);             // 0.25 – 4.0
    fn set_equalizer(&self, curve: &EqCurve);
    fn snapshot(&self) -> EngineSnapshot;
}
```

Events (`PlayerEvent::State | Progress | End | Error`) are emitted on a channel and
forwarded to the frontend as Tauri events. The frontend never polls aggressively —
it polls the snapshot at 4 Hz and listens for state changes.

---

## 5. Queue

Model on Nuclear's `PlayOrder` (a value object) with Limusic's failure memory
and Riff's "smart shuffle".

* `QueueItem { id, track, candidates, status, error, pinned_source }`
* `status ∈ { Idle, Loading, Playing, Failed }`
* `PlayOrder` — `shuffle()` keeps the current item first; `play_next()`; `remove()`;
  `repeat ∈ {Off, One, All}`.
* Cross-source queue items are first-class: an item may be playing from Nuclear and
  its next sibling from Riff — this is the whole point.

---

## 6. Track matching

Synthesis of three implementations, ported to Rust:

| Signal | Source | Weight |
|---|---|---|
| Title token hit ratio | Riff | 0..0.40 |
| Artist exact / partial / in-title | Riff | 0..0.35 |
| Duration Δ (≤3 s / ≤10 s / ≤30 s) | Spotube | 0..0.15 |
| Version-marker symmetry | Riff + Spotube | ±0.15 |
| Extra unrequested tokens | Riff | −0..0.20 |
| Karaoke / tribute / "(By X)" rejection | Riff | hard reject |
| ISRC match | Spotube | hard boost |
| Cover-art dHash | Spotube | tiebreak |
| Provider preference (only as a tiebreak) | — | +0.02 |

Hard rules carried over verbatim from Spotube:
* no title match ⇒ confidence capped at 0.5;
* an ISRC hit with matching uploader + tight duration may clear the threshold.

---

## 7. Storage (SQLite, via `rusqlite`)

```
library(track_key PK, title, artist, album, duration_ms, artwork, source_id,
        added_at, last_played_at, play_count)
favourites(track_key PK, created_at)
playlists(id PK, name, created_at)
playlist_items(playlist_id, track_key, position, added_at)
history(id PK, track_key, played_at, ms_played)
search_history(id PK, query, at)
failed_resolutions(track_key, source_id, candidate_id, failed_at)  -- TTL memory
settings(key PK, value_json)
```

`track_key` = normalised `artist::title` (lowercased, diacritic-folded,
`feat.` stripped) so the same recording from four providers maps to one library row
while remembering which source it came from.

---

## 8. Frontend

* **React 19 + TypeScript + Vite**, React Router, Zustand for playback state,
  CSS variables for theming (no Tailwind dependency required; plain CSS keeps the
  bundle small and the theming trivially customisable).
* **Theme tokens**: dark charcoal base (`#0B0B0D`), off-white type (`#F2F0EC`),
  one user accent, three interface themes (`Charcoal`, `Graphite`, `Paper`), plus
  light mode. No purple gradients, no glassmorphism.
* **Screens**: Home, Search, Discover, Library, Playlists, Queue, Now Playing,
  Settings — as specified.
* **Customisation**: theme, accent colour, artwork shape (square / rounded /
  circle), Now Playing layout (3 presets), visualizer (off / bars / wave),
  and a "compact" density. Advanced customisation is a later expansion point.
* Source badge on every track row; a compact "source" indicator in the playback bar.

---

## 9. Security posture

* TLS verification always on (`rustls` + webpki roots, or native-tls on Windows).
  **No `--no-check-certificates`, ever.**
* The loopback proxy (if used for artwork) binds `127.0.0.1` only, validates the
  scheme is `http(s)`, and rejects private/loopback/link-local targets (Riff's
  `isPrivateHost`/`isPrivateIp` logic).
* yt-dlp, if used, is downloaded from the pinned GitHub release, **size- and
  SHA-256-verified**, stored in the app-data dir, and updated at most hourly
  (Nuclear's `ytdlp_setup.rs` pattern). Never executed with `--no-check-certificates`.
* No credential is embedded. Any OAuth (YouTube sign-in for age/region-gated
  playback) uses a **user-supplied** client id, stored in the OS credential store.
* SQLite lives in the OS app-data dir; the plugin/credential store is not world-readable.
* Provider responses are size-capped (manifest 16 MB, artwork 8 MB) and
  time-bounded (total read 60 s), as in Spotube's source layer.
