import type { Anime } from '../api/types';
import { createStore } from './store';
import { STORAGE_KEYS } from './storage';
import { preferences } from './preferences';

/** A compact, storage-friendly snapshot of an anime. */
export interface StoredAnime {
  id: number;
  malId: number | null;
  title: string;
  romaji: string;
  english: string | null;
  cover: string | null;
  banner: string | null;
  color: string | null;
  format: string | null;
  status: string | null;
  episodes: number | null;
  year: number | null;
  score: number | null;
  genres: string[];
}

export interface SavedEntry {
  anime: StoredAnime;
  addedAt: number;
}

export interface ProgressEntry {
  anime: StoredAnime;
  episode: number;
  position: number;
  duration: number;
  updatedAt: number;
  completed: boolean;
}

export interface HistoryEntry {
  anime: StoredAnime;
  episode: number;
  at: number;
}

export interface LibraryState {
  watchlist: Record<string, SavedEntry>;
  favorites: Record<string, SavedEntry>;
  progress: Record<string, ProgressEntry>;
  history: HistoryEntry[];
  recentSearches: string[];
}

export const EMPTY_LIBRARY: LibraryState = {
  watchlist: {},
  favorites: {},
  progress: {},
  history: [],
  recentSearches: [],
};

export function toStoredAnime(anime: Anime): StoredAnime {
  return {
    id: anime.id,
    malId: anime.malId,
    title: anime.title.english || anime.title.romaji,
    romaji: anime.title.romaji,
    english: anime.title.english,
    cover: anime.cover,
    banner: anime.banner,
    color: anime.coverColor,
    format: anime.format,
    status: anime.status,
    episodes: anime.episodes,
    year: anime.seasonYear ?? anime.startDate?.year ?? null,
    score: anime.score,
    genres: anime.genres,
  };
}

/** Rehydrates a snapshot into the shape cards and headers expect. */
export function fromStoredAnime(stored: StoredAnime): Anime {
  return {
    id: stored.id,
    malId: stored.malId,
    title: {
      romaji: stored.romaji || stored.title,
      english: stored.english,
      native: null,
      userPreferred: stored.title,
    },
    cover: stored.cover,
    coverColor: stored.color,
    banner: stored.banner,
    format: stored.format,
    status: stored.status,
    season: null,
    seasonYear: stored.year,
    episodes: stored.episodes,
    duration: null,
    score: stored.score,
    popularity: null,
    favourites: null,
    trending: null,
    genres: stored.genres,
    description: null,
    startDate: stored.year ? { year: stored.year, month: null, day: null } : null,
    endDate: null,
    studios: [],
    source: null,
    country: null,
    isAdult: false,
    nextEpisode: null,
    trailer: null,
  };
}

const HISTORY_LIMIT = 200;

const sanitize = (raw: unknown): LibraryState => {
  const value = (raw ?? {}) as Partial<LibraryState>;
  const record = (input: unknown) =>
    input && typeof input === 'object' && !Array.isArray(input)
      ? (input as Record<string, SavedEntry>)
      : {};
  const progressRecord = (input: unknown) =>
    input && typeof input === 'object' && !Array.isArray(input)
      ? (input as Record<string, ProgressEntry>)
      : {};

  const history = Array.isArray(value.history)
    ? value.history.filter(
        (entry): entry is HistoryEntry =>
          Boolean(entry) && typeof entry.at === 'number' && Boolean(entry.anime),
      )
    : [];

  return {
    watchlist: record(value.watchlist),
    favorites: record(value.favorites),
    progress: progressRecord(value.progress),
    history: history.slice(0, HISTORY_LIMIT),
    recentSearches: Array.isArray(value.recentSearches)
      ? value.recentSearches.filter((term): term is string => typeof term === 'string').slice(0, 8)
      : [],
  };
};

export const libraryStore = createStore<LibraryState>(STORAGE_KEYS.library, EMPTY_LIBRARY, sanitize);

export const library = {
  toggleWatchlist(anime: Anime) {
    const snapshot = toStoredAnime(anime);
    libraryStore.set((prev) => {
      const next = { ...prev.watchlist };
      const key = String(snapshot.id);
      if (next[key]) delete next[key];
      else next[key] = { anime: snapshot, addedAt: Date.now() };
      return { ...prev, watchlist: next };
    });
  },

  toggleFavorite(anime: Anime) {
    const snapshot = toStoredAnime(anime);
    libraryStore.set((prev) => {
      const next = { ...prev.favorites };
      const key = String(snapshot.id);
      if (next[key]) delete next[key];
      else next[key] = { anime: snapshot, addedAt: Date.now() };
      return { ...prev, favorites: next };
    });
  },

  recordProgress(anime: Anime, episode: number, position: number, duration: number) {
    if (!preferences.get().saveProgress) return;
    if (!Number.isFinite(position) || position < 1) return;
    const snapshot = toStoredAnime(anime);
    libraryStore.set((prev) => {
      const key = String(snapshot.id);
      const existing = prev.progress[key];
      const completed = duration > 0 && position >= duration - 8;
      return {
        ...prev,
        progress: {
          ...prev.progress,
          [key]: {
            anime: snapshot,
            episode,
            position: completed ? duration : position,
            duration: duration || existing?.duration || 0,
            updatedAt: Date.now(),
            completed,
          },
        },
      };
    });
  },

  recordHistory(anime: Anime, episode: number) {
    const snapshot = toStoredAnime(anime);
    libraryStore.set((prev) => {
      const filtered = prev.history.filter(
        (entry) => !(entry.anime.id === snapshot.id && entry.episode === episode),
      );
      return {
        ...prev,
        history: [{ anime: snapshot, episode, at: Date.now() }, ...filtered].slice(0, HISTORY_LIMIT),
      };
    });
  },

  markCompleted(anime: Anime, episode: number, duration: number) {
    const snapshot = toStoredAnime(anime);
    libraryStore.set((prev) => ({
      ...prev,
      progress: {
        ...prev.progress,
        [String(snapshot.id)]: {
          anime: snapshot,
          episode,
          position: duration,
          duration,
          updatedAt: Date.now(),
          completed: true,
        },
      },
    }));
  },

  removeProgress(animeId: number) {
    libraryStore.set((prev) => {
      const progress = { ...prev.progress };
      delete progress[String(animeId)];
      return { ...prev, progress };
    });
  },

  removeHistoryEntry(animeId: number, episode: number) {
    libraryStore.set((prev) => ({
      ...prev,
      history: prev.history.filter(
        (entry) => !(entry.anime.id === animeId && entry.episode === episode),
      ),
    }));
  },

  clearHistory() {
    libraryStore.set((prev) => ({ ...prev, history: [] }));
  },

  clearProgress() {
    libraryStore.set((prev) => ({ ...prev, progress: {} }));
  },

  clearAll() {
    libraryStore.set({ ...EMPTY_LIBRARY });
  },

  rememberSearch(term: string) {
    const trimmed = term.trim();
    if (trimmed.length < 2) return;
    libraryStore.set((prev) => ({
      ...prev,
      recentSearches: [
        trimmed,
        ...prev.recentSearches.filter((entry) => entry.toLowerCase() !== trimmed.toLowerCase()),
      ].slice(0, 8),
    }));
  },

  forgetSearch(term: string) {
    libraryStore.set((prev) => ({
      ...prev,
      recentSearches: prev.recentSearches.filter((entry) => entry !== term),
    }));
  },

  clearSearches() {
    libraryStore.set((prev) => ({ ...prev, recentSearches: [] }));
  },
};

export function useLibrary(): LibraryState {
  return libraryStore.use();
}

/* ------------------------------------------------------------------ */
/* Selectors                                                           */
/* ------------------------------------------------------------------ */

export function selectWatchlist(state: LibraryState): SavedEntry[] {
  return Object.values(state.watchlist).sort((a, b) => b.addedAt - a.addedAt);
}

export function selectFavorites(state: LibraryState): SavedEntry[] {
  return Object.values(state.favorites).sort((a, b) => b.addedAt - a.addedAt);
}

export function selectContinueWatching(state: LibraryState): ProgressEntry[] {
  const entries: ProgressEntry[] = [];
  for (const entry of Object.values(state.progress)) {
    if (entry.completed) {
      /* Finished an episode but the series continues: offer the next one. */
      const total = entry.anime.episodes ?? 0;
      if (total && entry.episode < total) {
        entries.push({ ...entry, episode: entry.episode + 1, position: 0, duration: 0, completed: false });
      }
      continue;
    }
    if (entry.position > 4) entries.push(entry);
  }
  return entries.sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Where the primary "play" button should point for a title with saved progress. */
export function continueTarget(
  anime: Anime,
  progress: ProgressEntry | null,
): { episode: number; resuming: boolean } {
  if (!progress) return { episode: 1, resuming: false };
  if (!progress.completed) return { episode: progress.episode, resuming: progress.position > 4 };

  const next = progress.episode + 1;
  const total = anime.episodes ?? 0;
  if (total && next <= total) return { episode: next, resuming: false };
  return { episode: 1, resuming: false };
}

export function selectHistory(state: LibraryState): HistoryEntry[] {
  return state.history;
}

export function progressFor(state: LibraryState, animeId: number): ProgressEntry | null {
  return state.progress[String(animeId)] ?? null;
}

export function isWatchlisted(state: LibraryState, animeId: number): boolean {
  return Boolean(state.watchlist[String(animeId)]);
}

export function isFavorite(state: LibraryState, animeId: number): boolean {
  return Boolean(state.favorites[String(animeId)]);
}

/** Genres the viewer gravitates to, used to personalise recommendations. */
export function selectTopGenres(state: LibraryState, limit = 4): string[] {
  const counts = new Map<string, number>();
  const bump = (genres: string[], weight: number) => {
    genres.forEach((genre) => counts.set(genre, (counts.get(genre) ?? 0) + weight));
  };
  Object.values(state.watchlist).forEach((entry) => bump(entry.anime.genres, 1));
  Object.values(state.favorites).forEach((entry) => bump(entry.anime.genres, 3));
  Object.values(state.progress).forEach((entry) => bump(entry.anime.genres, 2));
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([genre]) => genre);
}

export function libraryStats(state: LibraryState) {
  return {
    watchlist: Object.keys(state.watchlist).length,
    favorites: Object.keys(state.favorites).length,
    inProgress: selectContinueWatching(state).length,
    history: state.history.length,
  };
}
