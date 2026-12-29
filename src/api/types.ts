/**
 * Normalised domain types.
 *
 * ASH reads anime metadata from AniList's public GraphQL API and streams
 * through AniFlow's stream resolver. Both services key on the same AniList media id,
 * which is what makes the pairing work. Everything in this file is the shape
 * the UI consumes — raw API payloads never leak past `api/normalize.ts`.
 */

export type MediaFormat = 'TV' | 'TV_SHORT' | 'MOVIE' | 'SPECIAL' | 'OVA' | 'ONA' | 'MUSIC' | string;
export type MediaStatus = 'FINISHED' | 'RELEASING' | 'NOT_YET_RELEASED' | 'CANCELLED' | 'HIATUS' | string;
export type MediaSeason = 'WINTER' | 'SPRING' | 'SUMMER' | 'FALL';

export interface PartialDate {
  year: number | null;
  month: number | null;
  day: number | null;
}

export interface MediaTitle {
  romaji: string;
  english: string | null;
  native: string | null;
  userPreferred: string;
}

export interface NextEpisode {
  episode: number;
  airingAt: number;
  timeUntilAiring: number;
}

export interface Trailer {
  id: string;
  site: string;
  thumbnail: string | null;
}

export interface Anime {
  id: number;
  malId: number | null;
  title: MediaTitle;
  cover: string | null;
  coverColor: string | null;
  banner: string | null;
  format: MediaFormat | null;
  status: MediaStatus | null;
  season: MediaSeason | null;
  seasonYear: number | null;
  episodes: number | null;
  duration: number | null;
  score: number | null;
  popularity: number | null;
  favourites: number | null;
  trending: number | null;
  genres: string[];
  description: string | null;
  startDate: PartialDate | null;
  endDate: PartialDate | null;
  studios: string[];
  source: string | null;
  country: string | null;
  isAdult: boolean;
  nextEpisode: NextEpisode | null;
  trailer: Trailer | null;
}

export interface AnimeTag {
  id: number;
  name: string;
  rank: number | null;
  isSpoiler: boolean;
}

export interface Relation {
  relationType: string;
  anime: Anime;
}

export interface Character {
  id: number;
  name: string;
  image: string | null;
  role: string | null;
  voiceActor: { name: string; image: string | null } | null;
}

export interface StaffCredit {
  id: number;
  name: string;
  image: string | null;
  role: string | null;
}

export interface StreamingEpisode {
  title: string | null;
  thumbnail: string | null;
  url: string | null;
  site: string | null;
}

export interface ExternalLink {
  id: number;
  site: string;
  url: string;
  type: string | null;
}

export interface Ranking {
  rank: number;
  type: string;
  context: string;
  year: number | null;
  season: string | null;
}

export interface AnimeDetail extends Anime {
  synonyms: string[];
  tags: AnimeTag[];
  relations: Relation[];
  recommendations: Anime[];
  characters: Character[];
  staff: StaffCredit[];
  streamingEpisodes: StreamingEpisode[];
  externalLinks: ExternalLink[];
  rankings: Ranking[];
  statusDistribution: { status: string; amount: number }[];
}

export interface PageInfo {
  total: number;
  currentPage: number;
  lastPage: number;
  hasNextPage: boolean;
}

export interface CatalogResult {
  items: Anime[];
  pageInfo: PageInfo;
}

export interface HomeFeed {
  trending: Anime[];
  popular: Anime[];
  updated: Anime[];
  recent: Anime[];
  seasonal: Anime[];
  acclaimed: Anime[];
  season: { season: MediaSeason; year: number };
}

export type SortKey =
  | 'popularity'
  | 'trending'
  | 'score'
  | 'favourites'
  | 'newest'
  | 'updated'
  | 'title';

export interface CatalogQuery {
  page?: number;
  perPage?: number;
  search?: string;
  genre?: string;
  season?: MediaSeason | null;
  seasonYear?: number | null;
  format?: MediaFormat | null;
  status?: MediaStatus | null;
  sort?: SortKey;
}
