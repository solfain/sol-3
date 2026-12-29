/**
 * Raw AniList payload → normalised domain objects.
 *
 * AniList is generous but not typed at runtime: any field can be null for
 * obscurer entries, and partial queries omit fields entirely. Every accessor
 * here is defensive so a single odd record can never take down a page.
 */

import type {
  Anime,
  AnimeDetail,
  AnimeTag,
  CatalogResult,
  Character,
  ExternalLink,
  PageInfo,
  PartialDate,
  Ranking,
  Relation,
  StaffCredit,
  StreamingEpisode,
} from './types';

type Dict = Record<string, unknown>;

const dict = (value: unknown): Dict => (value && typeof value === 'object' ? (value as Dict) : {});
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function partialDate(value: unknown): PartialDate | null {
  const d = dict(value);
  const year = num(d.year);
  if (year === null) return null;
  return { year, month: num(d.month), day: num(d.day) };
}

export function stripHtml(input: string | null): string | null {
  if (!input) return null;
  const text = input
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div)>/gi, '\n\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#0?39;/g, "'")
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&hellip;/g, '…')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return text.length ? text : null;
}

export function normalizeAnime(raw: unknown): Anime | null {
  const media = dict(raw);
  const id = num(media.id);
  if (id === null) return null;

  const title = dict(media.title);
  const romaji = str(title.romaji) ?? str(title.english) ?? str(title.native) ?? `Anime #${id}`;
  const cover = dict(media.coverImage);
  const trailer = dict(media.trailer);
  const next = dict(media.nextAiringEpisode);
  const nextEpisode = num(next.episode);

  return {
    id,
    malId: num(media.idMal),
    title: {
      romaji,
      english: str(title.english),
      native: str(title.native),
      userPreferred: str(title.userPreferred) ?? romaji,
    },
    cover: str(cover.extraLarge) ?? str(cover.large),
    coverColor: str(cover.color),
    banner: str(media.bannerImage),
    format: str(media.format),
    status: str(media.status),
    season: (str(media.season) as Anime['season']) ?? null,
    seasonYear: num(media.seasonYear),
    episodes: num(media.episodes),
    duration: num(media.duration),
    score: num(media.averageScore) ?? num(media.meanScore),
    popularity: num(media.popularity),
    favourites: num(media.favourites),
    trending: num(media.trending),
    genres: list(media.genres)
      .map((genre) => str(genre))
      .filter((genre): genre is string => Boolean(genre)),
    description: stripHtml(str(media.description)),
    startDate: partialDate(media.startDate),
    endDate: partialDate(media.endDate),
    studios: list(dict(media.studios).nodes)
      .map((node) => str(dict(node).name))
      .filter((name): name is string => Boolean(name)),
    source: str(media.source),
    country: str(media.countryOfOrigin),
    isAdult: media.isAdult === true,
    nextEpisode:
      nextEpisode !== null && num(next.airingAt) !== null
        ? {
            episode: nextEpisode,
            airingAt: num(next.airingAt) as number,
            timeUntilAiring: num(next.timeUntilAiring) ?? 0,
          }
        : null,
    trailer:
      str(trailer.id) && str(trailer.site)
        ? { id: str(trailer.id) as string, site: str(trailer.site) as string, thumbnail: str(trailer.thumbnail) }
        : null,
  };
}

export function normalizeAnimeList(raw: unknown): Anime[] {
  return list(raw)
    .map(normalizeAnime)
    .filter((anime): anime is Anime => Boolean(anime));
}

/** Reads `Page.media` from either Page selection shape. */
export function normalizeCatalog(raw: unknown): CatalogResult {
  const page = dict(raw);
  const info = dict(page.pageInfo);
  const pageInfo: PageInfo = {
    total: num(info.total) ?? 0,
    currentPage: num(info.currentPage) ?? 1,
    lastPage: num(info.lastPage) ?? 1,
    hasNextPage: info.hasNextPage === true,
  };
  return { items: normalizeAnimeList(page.media), pageInfo };
}

export function normalizeDetail(raw: unknown): AnimeDetail | null {
  const base = normalizeAnime(raw);
  if (!base) return null;
  const media = dict(raw);

  const relations: Relation[] = list(dict(media.relations).edges)
    .map((edge) => {
      const relation = dict(edge);
      const anime = normalizeAnime(relation.node);
      if (!anime) return null;
      return { relationType: str(relation.relationType) ?? 'RELATED', anime };
    })
    .filter((relation): relation is Relation => Boolean(relation) && relation!.anime.id !== base.id);

  const recommendations = normalizeAnimeList(
    list(dict(media.recommendations).nodes).map((node) => dict(dict(node).mediaRecommendation)),
  ).filter((anime) => anime.id !== base.id);

  const characters: Character[] = list(dict(media.characters).edges)
    .map((edge) => {
      const entry = dict(edge);
      const node = dict(entry.node);
      const id = num(node.id);
      const name = str(dict(node.name).full);
      if (id === null || !name) return null;
      const va = list(entry.voiceActors)[0];
      const vaNode = dict(va);
      const vaName = str(dict(vaNode.name).full);
      return {
        id,
        name,
        image: str(dict(node.image).large),
        role: str(entry.role),
        voiceActor: vaName
          ? { name: vaName, image: str(dict(dict(vaNode).image).large) }
          : null,
      };
    })
    .filter((character): character is Character => Boolean(character));

  const staff: StaffCredit[] = list(dict(media.staff).edges)
    .map((edge) => {
      const entry = dict(edge);
      const node = dict(entry.node);
      const name = str(dict(node.name).full);
      if (!name) return null;
      return {
        id: num(node.id) ?? 0,
        name,
        image: str(dict(node.image).large),
        role: str(entry.role),
      };
    })
    .filter((credit): credit is StaffCredit => Boolean(credit));

  const tags: AnimeTag[] = list(media.tags)
    .map((tag) => {
      const entry = dict(tag);
      const name = str(entry.name);
      if (!name) return null;
      return {
        id: num(entry.id) ?? 0,
        name,
        rank: num(entry.rank),
        isSpoiler: entry.isMediaSpoiler === true,
      };
    })
    .filter((tag): tag is AnimeTag => Boolean(tag));

  const streamingEpisodes: StreamingEpisode[] = list(media.streamingEpisodes).map((episode) => {
    const entry = dict(episode);
    return {
      title: str(entry.title),
      thumbnail: str(entry.thumbnail),
      url: str(entry.url),
      site: str(entry.site),
    };
  });

  const externalLinks: ExternalLink[] = list(media.externalLinks)
    .map((link) => {
      const entry = dict(link);
      const url = str(entry.url);
      const site = str(entry.site);
      if (!url || !site) return null;
      return { id: num(entry.id) ?? 0, site, url, type: str(entry.type) };
    })
    .filter((link): link is ExternalLink => Boolean(link));

  const rankings: Ranking[] = list(media.rankings)
    .map((ranking) => {
      const entry = dict(ranking);
      const rank = num(entry.rank);
      if (rank === null) return null;
      return {
        rank,
        type: str(entry.type) ?? '',
        context: str(entry.context) ?? '',
        year: num(entry.year),
        season: str(entry.season),
      };
    })
    .filter((ranking): ranking is Ranking => Boolean(ranking));

  const statusDistribution = list(dict(media.stats).statusDistribution)
    .map((entry) => {
      const item = dict(entry);
      const status = str(item.status);
      const amount = num(item.amount);
      if (!status || amount === null) return null;
      return { status, amount };
    })
    .filter((entry): entry is { status: string; amount: number } => Boolean(entry));

  return {
    ...base,
    synonyms: list(media.synonyms)
      .map((synonym) => str(synonym))
      .filter((synonym): synonym is string => Boolean(synonym)),
    tags,
    relations,
    recommendations,
    characters,
    staff,
    streamingEpisodes,
    externalLinks,
    rankings,
    statusDistribution,
  };
}
