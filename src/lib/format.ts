import type { Anime, MediaSeason, PartialDate } from '../api/types';

export type TitleLanguage = 'english' | 'romaji';

export function pickTitle(anime: Pick<Anime, 'title'>, language: TitleLanguage = 'english'): string {
  if (language === 'romaji') return anime.title.romaji || anime.title.english || 'Untitled';
  return anime.title.english || anime.title.romaji || anime.title.native || 'Untitled';
}

export function altTitles(anime: Anime & { synonyms?: string[] }): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const title of [
    anime.title.english,
    anime.title.romaji,
    anime.title.native,
    ...(anime.synonyms ?? []),
  ]) {
    if (!title) continue;
    const key = title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(title);
  }
  return out;
}

const FORMAT_LABELS: Record<string, string> = {
  TV: 'TV Series',
  TV_SHORT: 'TV Short',
  MOVIE: 'Film',
  SPECIAL: 'Special',
  OVA: 'OVA',
  ONA: 'ONA',
  MUSIC: 'Music Video',
};

export function formatLabel(format: string | null): string {
  if (!format) return 'Anime';
  return FORMAT_LABELS[format] ?? format.replace(/_/g, ' ').toLowerCase();
}

const STATUS_LABELS: Record<string, string> = {
  FINISHED: 'Finished',
  RELEASING: 'Airing',
  NOT_YET_RELEASED: 'Upcoming',
  CANCELLED: 'Cancelled',
  HIATUS: 'On hiatus',
};

export function statusLabel(status: string | null): string {
  if (!status) return 'Unknown';
  return STATUS_LABELS[status] ?? status.replace(/_/g, ' ').toLowerCase();
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDate(date: PartialDate | null): string | null {
  if (!date?.year) return null;
  if (!date.month) return String(date.year);
  const month = MONTHS[(date.month ?? 1) - 1] ?? '';
  return date.day ? `${month} ${date.day}, ${date.year}` : `${month} ${date.year}`;
}

export function seasonLabel(season: MediaSeason | string | null, year: number | null): string {
  if (!season && !year) return 'Unknown season';
  const name = season ? season.charAt(0) + season.slice(1).toLowerCase() : '';
  return [name, year].filter(Boolean).join(' ');
}

export function releaseLabel(anime: Pick<Anime, 'season' | 'seasonYear' | 'startDate'>): string {
  if (anime.season && anime.seasonYear) return seasonLabel(anime.season, anime.seasonYear);
  if (anime.startDate?.year) return String(anime.startDate.year);
  return 'TBA';
}

export function formatRuntime(minutes: number | null): string | null {
  if (!minutes) return null;
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

export function episodeCountLabel(
  anime: Pick<Anime, 'episodes' | 'status' | 'nextEpisode' | 'format'>,
): string {
  if (anime.episodes) return `${anime.episodes} eps`;
  if (anime.status === 'RELEASING' && anime.nextEpisode) {
    return `${Math.max(0, anime.nextEpisode.episode - 1)} eps aired`;
  }
  if (anime.format === 'MOVIE') return 'Film';
  return 'Episodes TBA';
}

export function compactNumber(value: number | null): string | null {
  if (value === null) return null;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 10_000 ? 0 : 1)}K`;
  return String(value);
}

export function scoreLabel(score: number | null): string | null {
  if (score === null) return null;
  return (score / 10).toFixed(1);
}

export function relativeTime(timestamp: number, now = Date.now()): string {
  const diff = Math.max(0, now - timestamp);
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

export function countdownLabel(seconds: number): string {
  if (seconds <= 0) return 'airing now';
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  if (days > 0) return `${days}d ${hours}h`;
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${Math.max(1, minutes)}m`;
}

export function airingLabel(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  return date.toLocaleString(undefined, {
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

export function progressPercent(position: number, duration: number): number {
  if (!duration || duration <= 0) return 0;
  return Math.min(100, Math.max(0, (position / duration) * 100));
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
