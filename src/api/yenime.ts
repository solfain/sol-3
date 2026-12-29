/**
 * Yenime player integration.
 *
 * Documented surface (https://api.yenime.net):
 *   GET https://player.yenime.net/anime/ani/{anilistId}/{episode}[?dub=1]
 *   GET https://player.yenime.net/anime/mal/{malId}/{episode}[?dub=1]
 *   window message: { type: 'PLAYER_EVENT', data: { event, currentTime, duration } }
 *   event ∈ play | pause | seeked | ended | timeupdate (every 5s)
 *
 * The player is a third-party cross-origin iframe, so ASH embeds it as-is and
 * reflects its real state rather than imitating controls it cannot reach.
 */

export const YENIME_HOST_SUFFIX = 'yenime.net';
export const YENIME_EMBED_ORIGIN = 'https://player.yenime.net';
export const YENIME_ALLOW = 'autoplay; fullscreen; picture-in-picture; encrypted-media';

export type PlayerEventName = 'play' | 'pause' | 'seeked' | 'ended' | 'timeupdate';

export interface PlayerEvent {
  name: PlayerEventName;
  currentTime: number;
  duration: number;
}

export interface PlayerSource {
  anilistId?: number | null;
  malId?: number | null;
  episode: number;
  dub?: boolean;
}

/** Builds the documented embed URL, or null when the entry has no usable id. */
export function buildPlayerUrl({ anilistId, malId, episode, dub }: PlayerSource): string | null {
  const id = anilistId ?? malId;
  if (!id || !Number.isFinite(id)) return null;
  const idType = anilistId ? 'ani' : 'mal';
  const safeEpisode = Math.max(1, Math.floor(episode) || 1);
  const url = new URL(`/anime/${idType}/${id}/${safeEpisode}`, YENIME_EMBED_ORIGIN);
  if (dub) url.searchParams.set('dub', '1');
  return url.toString();
}

export function isYenimeOrigin(origin: string): boolean {
  try {
    const host = new URL(origin).hostname;
    return host === YENIME_HOST_SUFFIX || host.endsWith(`.${YENIME_HOST_SUFFIX}`);
  } catch {
    return false;
  }
}

const EVENT_NAMES: PlayerEventName[] = ['play', 'pause', 'seeked', 'ended', 'timeupdate'];

/** Validates and extracts the documented PLAYER_EVENT payload. */
export function parsePlayerEvent(payload: unknown): PlayerEvent | null {
  if (!payload || typeof payload !== 'object') return null;
  const envelope = payload as { type?: unknown; data?: unknown };
  if (envelope.type !== 'PLAYER_EVENT') return null;

  const data = envelope.data as { event?: unknown; currentTime?: unknown; duration?: unknown } | null;
  if (!data || typeof data !== 'object') return null;

  const name = data.event;
  if (typeof name !== 'string' || !EVENT_NAMES.includes(name as PlayerEventName)) return null;

  const currentTime = typeof data.currentTime === 'number' && Number.isFinite(data.currentTime)
    ? Math.max(0, data.currentTime)
    : 0;
  const duration = typeof data.duration === 'number' && Number.isFinite(data.duration)
    ? Math.max(0, data.duration)
    : 0;

  return { name: name as PlayerEventName, currentTime, duration };
}
