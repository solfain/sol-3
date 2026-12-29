import type { Anime } from '../api/types';

type WithStreaming = Anime & { streamingEpisodes?: { title: string | null }[] };

/**
 * How many episodes can actually be played right now.
 * Airs-so-far wins over a known total so we never link to an unaired episode.
 */
export function watchableEpisodes(anime: WithStreaming): number {
  if (anime.status === 'NOT_YET_RELEASED') return 0;
  const total = anime.episodes && anime.episodes > 0 ? anime.episodes : 0;

  if (anime.nextEpisode && anime.nextEpisode.episode > 0) {
    const aired = Math.max(1, anime.nextEpisode.episode - 1);
    return total ? Math.min(total, aired) : aired;
  }

  if (total) return total;
  const streamed = anime.streamingEpisodes?.length ?? 0;
  if (streamed) return streamed;
  return anime.format === 'MOVIE' ? 1 : 1;
}

export function episodeTitle(anime: WithStreaming, episode: number): string | null {
  const entry = anime.streamingEpisodes?.[episode - 1];
  if (!entry?.title) return null;
  return entry.title
    .replace(/^episode\s*\d+\s*[-–:]\s*/i, '')
    .replace(/^e\d+\s*[-–:]\s*/i, '')
    .trim();
}

export function clampEpisode(anime: WithStreaming, episode: number): number {
  const max = watchableEpisodes(anime);
  if (max <= 0) return 1;
  return Math.min(Math.max(1, Math.floor(episode) || 1), max);
}
