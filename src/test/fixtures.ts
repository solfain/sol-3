/**
 * Test-only GraphQL fixtures shaped exactly like AniList responses.
 * These never ship to the browser — they exist so the full user journey can be
 * exercised in jsdom without network access. Product code always uses the live API.
 */

type MediaFixture = Record<string, unknown>;

export function media(id: number, romaji: string, overrides: MediaFixture = {}): MediaFixture {
  return {
    id,
    idMal: 9000 + id,
    type: 'ANIME',
    format: 'TV',
    status: 'FINISHED',
    episodes: 12,
    duration: 24,
    season: 'FALL',
    seasonYear: 2024,
    averageScore: 84,
    meanScore: 83,
    popularity: 180_000,
    trending: 120,
    favourites: 22_000,
    isAdult: false,
    countryOfOrigin: 'JP',
    source: 'MANGA',
    title: { romaji, english: romaji, native: romaji, userPreferred: romaji },
    coverImage: {
      extraLarge: `https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/${id}.jpg`,
      large: `https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/${id}.jpg`,
      color: '#243447',
    },
    bannerImage: `https://s4.anilist.co/file/anilistcdn/media/anime/banner/${id}.jpg`,
    genres: ['Action', 'Fantasy'],
    description: 'A quiet, deliberate synopsis used by the ASH test suite.',
    startDate: { year: 2024, month: 10, day: 2 },
    endDate: { year: 2024, month: 12, day: 20 },
    nextAiringEpisode: null,
    studios: { nodes: [{ id: 1, name: 'Ash Animation' }] },
    trailer: { id: 'trailer1', site: 'youtube', thumbnail: null },
    ...overrides,
  };
}

const frieren = media(154587, 'Frieren: Beyond Journey’s End');
const bebop = media(1, 'Cowboy Bebop', { averageScore: 86, popularity: 400_000, genres: ['Action', 'Sci-Fi'] });
const chainsaw = media(127230, 'Chainsaw Man', { status: 'RELEASING', episodes: null, nextAiringEpisode: { episode: 8, airingAt: 1_800_000_000, timeUntilAiring: 86_400 } });
const jujutsu = media(113415, 'Jujutsu Kaisen');
const spy = media(140960, 'SPY x FAMILY', { genres: ['Comedy', 'Action'] });
const onePiece = media(21, 'One Piece', { episodes: 1100, format: 'TV' });
const naruto = media(20, 'Naruto');
const steins = media(9253, 'Steins;Gate', { averageScore: 91, popularity: 500_000, genres: ['Sci-Fi', 'Thriller'] });
const fmab = media(5114, 'Fullmetal Alchemist: Brotherhood', { averageScore: 92, popularity: 620_000 });
const monster = media(19, 'Monster', { averageScore: 89, popularity: 210_000 });
const gintama = media(918, 'Gintama', { averageScore: 90, popularity: 190_000 });
const mushishi = media(457, 'Mushishi', { averageScore: 88, popularity: 160_000 });

export const homeData = {
  trending: { media: [frieren, bebop, chainsaw, jujutsu, spy] },
  popular: { media: [onePiece, naruto, bebop, frieren] },
  updated: { media: [chainsaw, spy, jujutsu] },
  recent: { media: [spy, frieren] },
  seasonal: { media: [chainsaw, jujutsu] },
  acclaimed: { media: [steins, fmab, monster, gintama, mushishi] },
  airing: { media: [chainsaw, onePiece] },
};

export const detailData = {
  Media: {
    ...frieren,
    synonyms: ['Sousou no Frieren', '葬送のフリーレン'],
    tags: [
      { id: 1, name: 'Magic', rank: 90, isMediaSpoiler: false },
      { id: 2, name: 'Time Skip', rank: 80, isMediaSpoiler: true },
    ],
    relations: {
      edges: [
        { relationType: 'SEQUEL', node: media(1545872, 'Frieren Season 2') },
        { relationType: 'PREQUEL', node: media(1545873, 'Frieren Prologue') },
      ],
    },
    recommendations: { nodes: [{ mediaRecommendation: mushroom() }] },
    characters: {
      edges: [
        {
          role: 'MAIN',
          node: { id: 300, name: { full: 'Frieren' }, image: { large: 'https://s4.anilist.co/character/300.jpg' } },
          voiceActors: [{ id: 400, name: { full: 'Atsumi Tanezaki' }, image: { large: null } }],
        },
      ],
    },
    staff: { edges: [{ role: 'Director', node: { id: 500, name: { full: 'Keiichiro Saito' }, image: { large: null } } }] },
    streamingEpisodes: [
      { title: 'Episode 1 - The Journey’s End', thumbnail: 'https://s4.anilist.co/thumb1.jpg', url: null, site: 'Crunchyroll' },
      { title: 'Episode 2 - It Didn’t Have to Be Magic', thumbnail: 'https://s4.anilist.co/thumb2.jpg', url: null, site: 'Crunchyroll' },
      { title: 'Episode 3 - Killing Magic', thumbnail: null, url: null, site: 'Crunchyroll' },
    ],
    externalLinks: [{ id: 1, site: 'Official Site', url: 'https://example.com', type: 'Streaming' }],
    rankings: [{ rank: 2, type: 'RATED', context: 'highest rated all time', year: null, season: null }],
    stats: {
      statusDistribution: [
        { status: 'CURRENT', amount: 12_000 },
        { status: 'COMPLETED', amount: 88_000 },
        { status: 'PLANNING', amount: 40_000 },
      ],
    },
  },
};

function mushroom() {
  return media(151514, 'The Apothecary Diaries', { averageScore: 88 });
}

export const catalogData = {
  Page: {
    pageInfo: { total: 42, currentPage: 1, lastPage: 2, hasNextPage: true, perPage: 30 },
    media: [frieren, bebop, chainsaw, steins],
  },
};

export const suggestData = {
  Page: {
    media: [frieren, media(154588, 'Frieren: Beyond Journey’s End Recap')],
  },
};

export const genreData = { GenreCollection: ['Action', 'Fantasy', 'Sci-Fi', 'Drama'] };

export const genreArtData = {
  Page: {
    media: [
      { id: 1, genres: ['Action', 'Sci-Fi'], bannerImage: 'https://s4.anilist.co/banner1.jpg', coverImage: { extraLarge: 'https://s4.anilist.co/cover1.jpg' } },
      { id: 2, genres: ['Fantasy'], bannerImage: null, coverImage: { extraLarge: 'https://s4.anilist.co/cover2.jpg' } },
    ],
  },
};

export const airingData = {
  Page: {
    media: [
      media(127230, 'Chainsaw Man', {
        status: 'RELEASING',
        nextAiringEpisode: { episode: 8, airingAt: 1_800_000_000, timeUntilAiring: 172_800 },
      }),
      media(21, 'One Piece', {
        status: 'RELEASING',
        nextAiringEpisode: { episode: 1101, airingAt: 1_800_500_000, timeUntilAiring: 86_400 },
      }),
    ],
  },
};

export const recommendData = {
  Page: {
    pageInfo: { total: 30, currentPage: 1, lastPage: 1, hasNextPage: false },
    media: [mushroom(), steins, monster],
  },
};

export const unreleasedData = {
  Media: media(999, 'The Promised Season', {
    status: 'NOT_YET_RELEASED',
    episodes: 12,
    averageScore: null,
    nextAiringEpisode: null,
    startDate: { year: 2027, month: 1, day: 9 },
    endDate: null,
  }),
};

export function resolveMock(query: string, variables: Record<string, unknown> = {}): unknown {
  if (query.includes('query HomeFeed')) return homeData;
  if (query.includes('query AnimeDetail')) {
    return Number(variables.id) === 999 ? unreleasedData : detailData;
  }
  if (query.includes('query Suggest')) return suggestData;
  if (query.includes('query AiringNow')) return airingData;
  if (query.includes('query Recommend')) return recommendData;
  if (query.includes('query GenreList')) return genreData;
  if (query.includes('query GenreArt')) return genreArtData;
  if (query.includes('query Catalog')) return catalogData;
  return {};
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

export type PlaybackMode = 'ok' | 'unavailable' | 'server-error';

const MASTER = 'https://cdn.example.test/hls/154587/1/master.m3u8';

/** AniFlow `/api/anime/play` response, shaped exactly like the documented JSON. */
export function playbackFixture(url: string): Record<string, unknown> {
  const audio = new URL(url).searchParams.get('audio') === 'dub' ? 'dub' : 'sub';
  const proxied = `/api/proxy/m3u8?url=${encodeURIComponent(MASTER)}&pk=test-key`;
  return {
    success: true,
    title: 'Frieren: Beyond Journey’s End',
    anilistId: 154587,
    malId: 52991,
    episode: 1,
    audio,
    hasDub: true,
    audio_fallback: false,
    server: 'katana',
    serverName: audio === 'dub' ? 'Katana (English Dub)' : 'Katana',
    streamUrl: proxied,
    url: proxied,
    m3u8: proxied,
    fullM3u8: proxied,
    subtitles: [
      {
        language: 'English',
        label: 'English',
        url: '/api/proxy/subtitles?url=https%3A%2F%2Fcdn.example.test%2Fsubs%2Fen.vtt',
        default: true,
      },
    ],
    intro: { start: 90, end: 180 },
    outro: { start: 1320, end: 1410 },
    refDuration: 1440,
    allServers: [
      { server: 'katana', type: 'SUB', audio: 'sub', quality: '1080p' },
      { server: 'flow', type: 'DUB', audio: 'dub', quality: '1080p' },
      { server: 'kitty', type: 'SUB', audio: 'sub', quality: '720p' },
    ],
  };
}

export function installFetchMock(options: { playback?: PlaybackMode } = {}) {
  const calls: string[] = [];

  const mock = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    calls.push(url);

    if (url.includes('api.aniflow.cc')) {
      const mode = options.playback ?? 'ok';
      if (mode === 'unavailable') {
        return json(
          {
            success: false,
            code: 'CONTENT_UNAVAILABLE',
            available: false,
            error: 'Stream source not available on any server',
          },
          404,
        );
      }
      if (mode === 'server-error') return json({ success: false, error: 'resolver exploded' }, 500);
      return json(playbackFixture(url));
    }

    const body = init?.body ? JSON.parse(String(init.body)) : {};
    const data = resolveMock(String(body.query ?? ''), body.variables ?? {});
    return json({ data });
  };

  globalThis.fetch = mock as typeof fetch;
  return { calls, fetch: mock };
}
