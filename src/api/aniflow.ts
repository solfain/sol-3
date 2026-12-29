/**
 * AniFlow playback integration.
 *
 * Documented surface (https://api.aniflow.cc):
 *   JSON  GET /api/anime/play?anilistId={id}&episode={n}&audio={sub|dub}[&server=]
 *   Embed GET /embed/anime/ani/{anilistId}/{episode}[?audio=sub|dub][&server=]
 *   HLS   GET /meu8/anime/ani/{anilistId}/{episode}/audio="{language}"
 *
 * The JSON route resolves every source server (katana, flow, kitty, yuri, zuri,
 * buzz) and answers with a proxied `.m3u8`, WebVTT subtitle tracks and AniSkip
 * intro/outro windows. The proxy routes answer with
 * `Access-Control-Allow-Origin: *`, so the manifest can be fed to a native
 * <video> element via hls.js instead of being trapped inside an iframe.
 */

export const ANIFLOW_ORIGIN = 'https://api.aniflow.cc';

export type AudioTrack = 'sub' | 'dub';

export interface PlaybackSubtitle {
  id: string;
  label: string;
  language: string;
  url: string;
  default: boolean;
}

export interface SkipWindow {
  start: number;
  end: number;
}

export interface PlaybackServer {
  id: string;
  label: string;
  audio: AudioTrack[];
}

export interface Playback {
  url: string;
  audio: AudioTrack;
  server: string;
  serverName: string;
  hasDub: boolean;
  /** True when the requested dub does not exist and the API served the sub instead. */
  audioFallback: boolean;
  subtitles: PlaybackSubtitle[];
  intro: SkipWindow | null;
  outro: SkipWindow | null;
  servers: PlaybackServer[];
  refDuration: number;
}

export class PlaybackError extends Error {
  readonly code: string;
  /** False when every server was tried and none had this episode. */
  readonly available: boolean;

  constructor(message: string, code = 'PLAYBACK_FAILED', available = true) {
    super(message);
    this.name = 'PlaybackError';
    this.code = code;
    this.available = available;
  }
}

const CACHE_TTL = 8 * 60 * 1000;
const cache = new Map<string, { at: number; value: Playback }>();

const absolute = (path: string): string =>
  /^https?:\/\//i.test(path) ? path : `${ANIFLOW_ORIGIN}${path.startsWith('/') ? '' : '/'}${path}`;

const num = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0);

function window_(raw: unknown): SkipWindow | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  const start = num(value.start ?? value.startTime);
  const end = num(value.end ?? value.endTime);
  if (!start || !end || end <= start) return null;
  return { start, end };
}

function subtitles_(raw: unknown): PlaybackSubtitle[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: PlaybackSubtitle[] = [];
  raw.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object') return;
    const value = entry as Record<string, unknown>;
    const url = typeof value.url === 'string' ? value.url.trim() : '';
    if (!url || seen.has(url)) return;
    seen.add(url);
    const language = String(value.language ?? value.lang ?? 'en').trim();
    const label = String(value.label ?? value.language ?? `Track ${index + 1}`).trim();
    out.push({
      id: `sub-${index}`,
      label,
      language: language.slice(0, 12),
      url: absolute(url),
      default: value.default === true,
    });
  });
  return out;
}

function servers_(raw: unknown): PlaybackServer[] {
  if (!Array.isArray(raw)) return [];
  const map = new Map<string, PlaybackServer>();
  raw.forEach((entry) => {
    if (!entry || typeof entry !== 'object') return;
    const value = entry as Record<string, unknown>;
    const name = String(value.server ?? value.name ?? value.serverName ?? '').trim();
    if (!name) return;
    const id = name.toLowerCase();
    const audio = String(value.audio ?? value.type ?? '').toLowerCase() === 'dub' ? 'dub' : 'sub';
    const existing = map.get(id);
    if (existing) {
      if (!existing.audio.includes(audio)) existing.audio.push(audio);
    } else {
      map.set(id, { id, label: name, audio: [audio] });
    }
  });
  return [...map.values()];
}

function parsePlayback(payload: unknown, requestedAudio: AudioTrack, requestedServer: string): Playback {
  const body = (payload ?? {}) as Record<string, unknown>;

  if (body.success !== true) {
    const available = body.available !== false;
    const code = typeof body.code === 'string' ? body.code : 'PLAYBACK_FAILED';
    const message =
      code === 'CONTENT_UNAVAILABLE'
        ? 'No source server carries this episode yet.'
        : typeof body.error === 'string' && body.error
          ? body.error
          : 'AniFlow could not resolve a stream for this episode.';
    throw new PlaybackError(message, code, available);
  }

  const candidates = [body.streamUrl, body.url, body.m3u8, body.fullM3u8];
  const url = candidates.find((value): value is string => typeof value === 'string' && value.length > 0);
  if (!url) {
    throw new PlaybackError('AniFlow resolved no playable manifest for this episode.', 'NO_STREAM', false);
  }

  const audio = String(body.audio ?? '').toLowerCase() === 'dub' ? 'dub' : 'sub';

  return {
    url: absolute(url),
    audio,
    server: String(body.server ?? requestedServer ?? 'auto'),
    serverName: String(body.serverName ?? body.server ?? requestedServer ?? 'Auto'),
    hasDub: body.hasDub === true,
    audioFallback: body.audio_fallback === true || (requestedAudio === 'dub' && body.hasDub !== true),
    subtitles: subtitles_(body.subtitles),
    intro: window_(body.intro),
    outro: window_(body.outro),
    servers: servers_(body.servers ?? body.allServers),
    refDuration: num(body.refDuration) || 0,
  };
}

export interface PlaybackRequest {
  anilistId: number;
  episode: number;
  audio: AudioTrack;
  server?: string;
  signal?: AbortSignal;
}

/** Resolves one episode to a CORS-safe HLS manifest plus subtitles and skip windows. */
export async function getPlayback({
  anilistId,
  episode,
  audio,
  server = '',
  signal,
}: PlaybackRequest): Promise<Playback> {
  const key = `${anilistId}:${episode}:${audio}:${server}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL) return hit.value;

  const url = new URL('/api/anime/play', ANIFLOW_ORIGIN);
  url.searchParams.set('anilistId', String(anilistId));
  url.searchParams.set('episode', String(episode));
  url.searchParams.set('audio', audio);
  if (server) url.searchParams.set('server', server);

  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);
  const timeout = setTimeout(() => controller.abort(), 30_000);

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new PlaybackError(
      'AniFlow did not answer. The resolver may be busy — try again in a moment.',
      'NETWORK',
    );
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', onAbort);
  }

  /* 404 with a JSON body is the documented "no server carries this episode". */
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    throw new PlaybackError(
      `AniFlow returned an unreadable response (HTTP ${response.status}).`,
      'BAD_RESPONSE',
    );
  }

  const playback = parsePlayback(payload, audio, server);
  cache.set(key, { at: Date.now(), value: playback });
  return playback;
}

export function clearPlaybackCache(): void {
  cache.clear();
}

/** Iframe fallback / "open standalone" URL, using the documented embed path. */
export function buildEmbedUrl({
  anilistId,
  episode,
  audio,
  server,
}: {
  anilistId: number;
  episode: number;
  audio: AudioTrack;
  server?: string;
}): string {
  const url = new URL(`/embed/anime/ani/${anilistId}/${Math.max(1, Math.floor(episode))}`, ANIFLOW_ORIGIN);
  url.searchParams.set('audio', audio);
  if (server) url.searchParams.set('server', server);
  return url.toString();
}

/** Direct HLS playlist for the same episode (handy on devices with native HLS). */
export function buildManifestUrl(anilistId: number, episode: number, audio: AudioTrack): string {
  return `${ANIFLOW_ORIGIN}/meu8/anime/ani/${anilistId}/${Math.max(1, Math.floor(episode))}/audio=%22${
    audio === 'dub' ? 'english' : 'japanese'
  }%22`;
}

export const PLAYER_SERVER_ORDER = ['katana', 'flow', 'kitty', 'yuri', 'zuri', 'buzz'];

export function audioLabel(audio: AudioTrack): string {
  return audio === 'dub' ? 'English dub' : 'Japanese · subtitled';
}
