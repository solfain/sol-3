/**
 * The anime service: the only thing pages are allowed to talk to.
 * Swapping upstream providers later means touching this file alone.
 */

import { gql } from './client';
import {
  AIRING_QUERY,
  CATALOG_QUERY,
  DETAIL_QUERY,
  GENRES_QUERY,
  GENRE_ART_QUERY,
  HOME_QUERY,
  RECOMMEND_QUERY,
  SUGGEST_QUERY,
} from './queries';
import { normalizeAnimeList, normalizeCatalog, normalizeDetail } from './normalize';
import type {
  Anime,
  AnimeDetail,
  CatalogQuery,
  CatalogResult,
  HomeFeed,
  MediaSeason,
  SortKey,
} from './types';

const TTL = {
  home: 1000 * 60 * 5,
  catalog: 1000 * 60 * 4,
  search: 1000 * 60 * 2,
  suggest: 1000 * 60 * 10,
  detail: 1000 * 60 * 20,
  genres: 1000 * 60 * 60 * 24,
  genreArt: 1000 * 60 * 60 * 12,
  recommend: 1000 * 60 * 5,
};

export const SORT_OPTIONS: { key: SortKey; label: string; graphql: string }[] = [
  { key: 'popularity', label: 'Most popular', graphql: 'POPULARITY_DESC' },
  { key: 'trending', label: 'Trending now', graphql: 'TRENDING_DESC' },
  { key: 'score', label: 'Highest rated', graphql: 'SCORE_DESC' },
  { key: 'favourites', label: 'Most favourited', graphql: 'FAVOURITES_DESC' },
  { key: 'newest', label: 'Newest releases', graphql: 'START_DATE_DESC' },
  { key: 'updated', label: 'Recently updated', graphql: 'UPDATED_AT_DESC' },
  { key: 'title', label: 'A → Z', graphql: 'TITLE_ROMAJI' },
];

export const FORMAT_OPTIONS = [
  { value: 'TV', label: 'TV series' },
  { value: 'MOVIE', label: 'Movies' },
  { value: 'OVA', label: 'OVA' },
  { value: 'ONA', label: 'ONA' },
  { value: 'SPECIAL', label: 'Specials' },
  { value: 'TV_SHORT', label: 'Shorts' },
];

export const STATUS_OPTIONS = [
  { value: 'RELEASING', label: 'Airing' },
  { value: 'FINISHED', label: 'Finished' },
  { value: 'NOT_YET_RELEASED', label: 'Upcoming' },
  { value: 'HIATUS', label: 'Hiatus' },
];

export const GENRE_ORDER = [
  'Action',
  'Adventure',
  'Comedy',
  'Drama',
  'Fantasy',
  'Sci-Fi',
  'Romance',
  'Slice of Life',
  'Supernatural',
  'Mystery',
  'Psychological',
  'Thriller',
  'Sports',
  'Music',
  'Mecha',
  'Horror',
  'Ecchi',
  'Mahou Shoujo',
];

export function currentSeason(date = new Date()): { season: MediaSeason; year: number } {
  const month = date.getMonth() + 1;
  const year = date.getFullYear();
  if (month <= 3) return { season: 'WINTER', year };
  if (month <= 6) return { season: 'SPRING', year };
  if (month <= 9) return { season: 'SUMMER', year };
  return { season: 'FALL', year };
}

function sortToGraphql(sort: SortKey | undefined): string[] {
  const found = SORT_OPTIONS.find((option) => option.key === sort);
  return [found?.graphql ?? 'POPULARITY_DESC'];
}

export async function getHomeFeed(): Promise<HomeFeed> {
  const season = currentSeason();
  const data = await gql<Record<string, unknown>>(
    HOME_QUERY,
    { season: season.season, seasonYear: season.year },
    { ttl: TTL.home },
  );

  return {
    trending: normalizeAnimeList((data.trending as { media?: unknown })?.media),
    popular: normalizeAnimeList((data.popular as { media?: unknown })?.media),
    updated: normalizeAnimeList((data.updated as { media?: unknown })?.media),
    recent: normalizeAnimeList((data.recent as { media?: unknown })?.media),
    seasonal: normalizeAnimeList((data.seasonal as { media?: unknown })?.media),
    acclaimed: normalizeAnimeList((data.acclaimed as { media?: unknown })?.media),
    season,
  };
}

export async function getAiringNow(): Promise<Anime[]> {
  const data = await gql<{ Page?: unknown }>(AIRING_QUERY, {}, { ttl: TTL.home });
  return normalizeAnimeList((data.Page as { media?: unknown })?.media);
}

export async function getCatalog(query: CatalogQuery = {}): Promise<CatalogResult> {
  const {
    page = 1,
    perPage = 30,
    search,
    genre,
    season,
    seasonYear,
    format,
    status,
    sort = 'popularity',
  } = query;

  const data = await gql<{ Page?: unknown }>(
    CATALOG_QUERY,
    {
      page,
      perPage,
      search: search?.trim() ? search.trim() : undefined,
      genre: genre || undefined,
      season: seasonYear ? season ?? undefined : undefined,
      seasonYear: seasonYear ?? undefined,
      format: format || undefined,
      status: status || undefined,
      sort: sortToGraphql(sort),
      isAdult: false,
    },
    { ttl: search ? TTL.search : TTL.catalog },
  );

  return normalizeCatalog(data.Page);
}

export async function searchAnime(term: string, perPage = 30): Promise<CatalogResult> {
  return getCatalog({ search: term, sort: 'popularity', perPage });
}

export async function suggestAnime(term: string): Promise<Anime[]> {
  const trimmed = term.trim();
  if (trimmed.length < 2) return [];
  const data = await gql<{ Page?: unknown }>(
    SUGGEST_QUERY,
    { search: trimmed },
    { ttl: TTL.suggest },
  );
  return normalizeAnimeList((data.Page as { media?: unknown })?.media);
}

export async function getAnimeDetail(id: number): Promise<AnimeDetail> {
  const data = await gql<{ Media?: unknown }>(DETAIL_QUERY, { id }, { ttl: TTL.detail });
  const detail = normalizeDetail(data.Media);
  if (!detail) throw new Error('This anime could not be found on AniList.');
  return detail;
}

export async function getGenres(): Promise<string[]> {
  const data = await gql<{ GenreCollection?: unknown }>(GENRES_QUERY, {}, { ttl: TTL.genres });
  const genres = Array.isArray(data.GenreCollection)
    ? data.GenreCollection.filter((genre): genre is string => typeof genre === 'string')
    : [];
  if (!genres.length) throw new Error('The genre list is unavailable right now.');
  return GENRE_ORDER.filter((genre) => genres.includes(genre)).concat(
    genres.filter((genre) => !GENRE_ORDER.includes(genre)).sort(),
  );
}

export interface GenreArt {
  genre: string;
  image: string | null;
  banner: string | null;
}

export async function getGenreArt(): Promise<GenreArt[]> {
  const data = await gql<{ Page?: unknown }>(GENRE_ART_QUERY, {}, { ttl: TTL.genreArt });
  const media = (data.Page as { media?: unknown })?.media;
  const items = Array.isArray(media) ? media : [];

  const map = new Map<string, GenreArt>();
  for (const item of items) {
    const record = item as {
      genres?: unknown;
      bannerImage?: unknown;
      coverImage?: { extraLarge?: unknown; large?: unknown };
    };
    const genres = Array.isArray(record.genres) ? record.genres : [];
    const banner = typeof record.bannerImage === 'string' ? record.bannerImage : null;
    const cover =
      (typeof record.coverImage?.extraLarge === 'string' && record.coverImage.extraLarge) ||
      (typeof record.coverImage?.large === 'string' && record.coverImage.large) ||
      null;
    for (const genre of genres) {
      if (typeof genre !== 'string' || map.has(genre)) continue;
      map.set(genre, { genre, image: cover, banner });
    }
  }
  return [...map.values()];
}

export async function getRecommended(genres: string[], perPage = 24): Promise<Anime[]> {
  const seeds = genres.slice(0, 3);
  const data = await gql<{ Page?: unknown }>(
    RECOMMEND_QUERY,
    { page: 1, perPage, genres: seeds.length ? seeds : undefined },
    { ttl: TTL.recommend },
  );
  return normalizeAnimeList((data.Page as { media?: unknown })?.media);
}
