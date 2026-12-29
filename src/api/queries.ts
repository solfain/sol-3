/**
 * GraphQL documents for AniList (https://graphql.anilist.co).
 *
 * Field names below are taken from AniList's published Media/Page schema:
 *  - Media: id, idMal, title, coverImage, bannerImage, format, status, episodes,
 *    duration, season, seasonYear, averageScore, popularity, favourites,
 *    trending, genres, tags, description(asHtml:), relations, recommendations,
 *    characters, staff, studios(isMain:), streamingEpisodes, externalLinks,
 *    trailer, nextAiringEpisode, startDate, endDate, rankings
 *  - Page: pageInfo { total currentPage lastPage hasNextPage }, media(...)
 *  - Root: GenreCollection
 *
 * AniList allows alias fields inside one Page/root selection, so the homepage
 * feed is a single request instead of seven.
 */

const CARD_FIELDS = /* GraphQL */ `
  fragment CardFields on Media {
    id
    idMal
    type
    format
    status
    episodes
    duration
    season
    seasonYear
    averageScore
    meanScore
    popularity
    trending
    favourites
    isAdult
    countryOfOrigin
    source
    title {
      romaji
      english
      native
      userPreferred
    }
    coverImage {
      extraLarge
      large
      color
    }
    bannerImage
    genres
    description(asHtml: false)
    startDate {
      year
      month
      day
    }
    endDate {
      year
      month
      day
    }
    nextAiringEpisode {
      episode
      airingAt
      timeUntilAiring
    }
    studios(isMain: true) {
      nodes {
        id
        name
      }
    }
    trailer {
      id
      site
      thumbnail
    }
  }
`;

export const HOME_QUERY = /* GraphQL */ `
  ${CARD_FIELDS}
  query HomeFeed($season: MediaSeason, $seasonYear: Int) {
    trending: Page(page: 1, perPage: 24) {
      media(type: ANIME, sort: TRENDING_DESC, isAdult: false) {
        ...CardFields
      }
    }
    popular: Page(page: 1, perPage: 24) {
      media(type: ANIME, sort: POPULARITY_DESC, isAdult: false) {
        ...CardFields
      }
    }
    updated: Page(page: 1, perPage: 24) {
      media(type: ANIME, sort: UPDATED_AT_DESC, isAdult: false) {
        ...CardFields
      }
    }
    recent: Page(page: 1, perPage: 24) {
      media(type: ANIME, sort: START_DATE_DESC, isAdult: false) {
        ...CardFields
      }
    }
    seasonal: Page(page: 1, perPage: 24) {
      media(
        type: ANIME
        season: $season
        seasonYear: $seasonYear
        sort: POPULARITY_DESC
        isAdult: false
      ) {
        ...CardFields
      }
    }
    acclaimed: Page(page: 1, perPage: 24) {
      media(type: ANIME, sort: SCORE_DESC, isAdult: false) {
        ...CardFields
      }
    }
  }
`;

export const CATALOG_QUERY = /* GraphQL */ `
  ${CARD_FIELDS}
  query Catalog(
    $page: Int
    $perPage: Int
    $search: String
    $genre: String
    $season: MediaSeason
    $seasonYear: Int
    $format: MediaFormat
    $status: MediaStatus
    $sort: [MediaSort]
    $isAdult: Boolean
  ) {
    Page(page: $page, perPage: $perPage) {
      pageInfo {
        total
        currentPage
        lastPage
        hasNextPage
        perPage
      }
      media(
        type: ANIME
        search: $search
        genre: $genre
        season: $season
        seasonYear: $seasonYear
        format: $format
        status: $status
        sort: $sort
        isAdult: $isAdult
      ) {
        ...CardFields
      }
    }
  }
`;

export const AIRING_QUERY = /* GraphQL */ `
  ${CARD_FIELDS}
  query AiringNow {
    Page(page: 1, perPage: 24) {
      media(type: ANIME, status: RELEASING, sort: POPULARITY_DESC, isAdult: false) {
        ...CardFields
      }
    }
  }
`;

export const SUGGEST_QUERY = /* GraphQL */ `
  query Suggest($search: String) {
    Page(page: 1, perPage: 7) {
      media(type: ANIME, search: $search, sort: [POPULARITY_DESC], isAdult: false) {
        id
        idMal
        title {
          romaji
          english
          native
          userPreferred
        }
        coverImage {
          large
          color
        }
        format
        seasonYear
        averageScore
        episodes
        status
      }
    }
  }
`;

export const DETAIL_QUERY = /* GraphQL */ `
  ${CARD_FIELDS}
  query AnimeDetail($id: Int) {
    Media(id: $id, type: ANIME) {
      ...CardFields
      synonyms
      tags {
        id
        name
        rank
        isMediaSpoiler
      }
      relations {
        edges {
          relationType
          node {
            ...CardFields
          }
        }
      }
      recommendations(page: 1, perPage: 14, sort: RATING_DESC) {
        nodes {
          mediaRecommendation {
            ...CardFields
          }
        }
      }
      characters(page: 1, perPage: 16, sort: [ROLE, RELEVANCE]) {
        edges {
          role
          node {
            id
            name {
              full
            }
            image {
              large
            }
          }
          voiceActors(language: JAPANESE) {
            id
            name {
              full
            }
            image {
              large
            }
          }
        }
      }
      staff(page: 1, perPage: 10) {
        edges {
          role
          node {
            id
            name {
              full
            }
            image {
              large
            }
          }
        }
      }
      streamingEpisodes {
        title
        thumbnail
        url
        site
      }
      externalLinks {
        id
        site
        url
        type
      }
      rankings {
        rank
        type
        context
        year
        season
      }
      stats {
        statusDistribution {
          status
          amount
        }
      }
    }
  }
`;

export const GENRES_QUERY = /* GraphQL */ `
  query GenreList {
    GenreCollection
  }
`;

/** One popular page, reused to pick representative artwork per genre. */
export const GENRE_ART_QUERY = /* GraphQL */ `
  query GenreArt {
    Page(page: 1, perPage: 50) {
      media(type: ANIME, sort: POPULARITY_DESC, isAdult: false) {
        id
        genres
        bannerImage
        coverImage {
          extraLarge
          large
        }
      }
    }
  }
`;

export const RECOMMEND_QUERY = /* GraphQL */ `
  ${CARD_FIELDS}
  query Recommended($page: Int, $perPage: Int, $genres: [String]) {
    Page(page: $page, perPage: $perPage) {
      pageInfo {
        total
        currentPage
        lastPage
        hasNextPage
      }
      media(type: ANIME, genre_in: $genres, sort: POPULARITY_DESC, isAdult: false) {
        ...CardFields
      }
    }
  }
`;
