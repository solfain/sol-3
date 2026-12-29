import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getHomeFeed, getRecommended } from '../api/anime';
import type { Anime } from '../api/types';
import { AnimeCard } from '../components/media/AnimeCard';
import { CardRow } from '../components/media/CardRow';
import { GenreStrip } from '../components/media/GenreStrip';
import { HeroSlider } from '../components/media/HeroSlider';
import { SectionHeader } from '../components/media/SectionHeader';
import { SpotlightCard } from '../components/media/SpotlightCard';
import { ErrorState, EmptyState } from '../components/ui/States';
import { HeroSkeleton, RowSkeleton } from '../components/ui/Skeletons';
import { Icon } from '../components/ui/Icon';
import { Reveal } from '../components/ui/Reveal';
import { useApi } from '../lib/useApi';
import { fromStoredAnime, selectContinueWatching, selectTopGenres, useLibrary } from '../lib/library';
import { seasonLabel } from '../lib/format';
import { useDocumentTitle } from '../lib/useDocumentTitle';

function Row({
  items,
  index,
  eyebrow,
  title,
  description,
  action,
  ranked,
  eager,
}: {
  items: Anime[];
  index?: string;
  eyebrow: string;
  title: string;
  description?: string;
  action?: { label: string; to: string };
  ranked?: boolean;
  eager?: boolean;
}) {
  if (!items.length) return null;
  return (
    <Reveal as="section" className="section">
      <SectionHeader
        index={index}
        eyebrow={eyebrow}
        title={title}
        description={description}
        action={action}
      />
      <CardRow ariaLabel={title}>
        {items.map((anime, index) => (
          <AnimeCard
            key={anime.id}
            anime={anime}
            rank={ranked ? index + 1 : undefined}
            eager={eager && index < 4}
          />
        ))}
      </CardRow>
    </Reveal>
  );
}

export function HomePage() {
  useDocumentTitle(null);
  const feed = useApi(getHomeFeed, []);
  const state = useLibrary();

  const continueEntries = selectContinueWatching(state).slice(0, 14);
  const topGenres = selectTopGenres(state, 3);
  const genreKey = topGenres.join('|');

  const recommended = useApi(
    () => getRecommended(topGenres, 24),
    [genreKey],
    { enabled: topGenres.length > 0 },
  );

  const heroItems = useMemo(() => {
    const source = feed.data?.trending ?? [];
    const withBanner = source.filter((anime) => Boolean(anime.banner));
    const pool = withBanner.length >= 3 ? withBanner : source;
    return pool.slice(0, 6);
  }, [feed.data]);

  const spotlight = useMemo(() => {
    const acclaimed = feed.data?.acclaimed ?? [];
    const beloved = acclaimed.filter(
      (anime) => Boolean(anime.banner) && (anime.popularity ?? 0) >= 12_000,
    );
    const pool = beloved.length >= 3 ? beloved : acclaimed.filter((anime) => Boolean(anime.banner));
    return [...pool].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 5);
  }, [feed.data]);

  const fallbackRecommended = useMemo(() => {
    const acclaimed = feed.data?.acclaimed ?? [];
    const featured = new Set(spotlight.map((anime) => anime.id));
    const curated = acclaimed.filter((anime) => !featured.has(anime.id));
    return (curated.length >= 4 ? curated : acclaimed).slice(0, 16);
  }, [feed.data, spotlight]);

  const seasonName = feed.data ? seasonLabel(feed.data.season.season, feed.data.season.year) : '';
  const personalised = topGenres.length > 0 && (recommended.data?.length ?? 0) > 0;
  const recommendedItems = personalised
    ? (recommended.data ?? []).filter(
        (anime) => !feed.data?.popular.some((entry) => entry.id === anime.id),
      )
    : fallbackRecommended;

  if (feed.error && !feed.data) {
    return (
      <div className="page">
        <div className="shell" style={{ paddingTop: 'calc(var(--header-h) + 3rem)' }}>
          <ErrorState
            error={feed.error}
            title="ASH could not reach AniList"
            onRetry={feed.refetch}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="page page--home">
      {feed.data && heroItems.length > 0 ? <HeroSlider items={heroItems} /> : <HeroSkeleton />}

      {continueEntries.length > 0 ? (
        <Reveal as="section" className="section section--continue">
          <SectionHeader
            index="01"
            eyebrow="Pick up where you left off"
            title="Continue watching"
            action={{ label: 'My library', to: '/library?tab=continue' }}
          />
          <CardRow ariaLabel="Continue watching">
            {continueEntries.map((entry) => (
              <AnimeCard
                key={`${entry.anime.id}-${entry.episode}`}
                anime={fromStoredAnime(entry.anime)}
                to={`/watch/${entry.anime.id}/${entry.episode}`}
                progress={{ episode: entry.episode, position: entry.position, duration: entry.duration }}
              />
            ))}
          </CardRow>
        </Reveal>
      ) : null}

      {!feed.data && feed.loading ? (
        <>
          <RowSkeleton />
          <RowSkeleton />
          <RowSkeleton />
        </>
      ) : null}

      {feed.data ? (
        <>
          <Row
            items={feed.data.trending.slice(0, 14)}
            index="02"
            eyebrow="What everyone is watching"
            title="Trending right now"
            description="The series climbing AniList fastest today."
            action={{ label: 'All trending', to: '/trending' }}
            ranked
            eager
          />

          <Row
            items={feed.data.seasonal}
            index="03"
            eyebrow={`Season spotlight · ${seasonName}`}
            title={`New this ${feed.data.season.season.toLowerCase()}`}
            description="Currently airing series from the season that is running now."
            action={{ label: 'Browse season', to: `/explore?season=${feed.data.season.year}-${feed.data.season.season.toLowerCase()}&sort=popularity` }}
          />

          <Row
            items={feed.data.popular}
            index="04"
            eyebrow="All-time favourites"
            title="Most popular"
            description="The most followed anime in the AniList community."
            action={{ label: 'Explore catalogue', to: '/explore' }}
          />

          {spotlight.length >= 3 ? (
            <Reveal as="section" className="section">
              <SectionHeader
                index="05"
                eyebrow="Quiet masterpieces"
                title="Critically acclaimed"
                description="The highest-scoring works on AniList — worth every minute."
              />
              <div className="spotlight-grid">
                {spotlight.map((anime, index) => (
                  <SpotlightCard key={anime.id} anime={anime} rank={index + 1} />
                ))}
              </div>
            </Reveal>
          ) : null}

          <Row
            items={feed.data.updated.slice(0, 16)}
            index="06"
            eyebrow="Fresh episodes"
            title="Recently updated"
            description="Episodes that landed in the last few hours."
            action={{ label: 'Latest updates', to: '/latest' }}
          />

          <Row
            items={feed.data.recent.slice(0, 16)}
            index="07"
            eyebrow="New in the catalogue"
            title="Recently added"
            description="The newest entries added to the database."
          />

          {recommendedItems.length > 0 ? (
            <Row
              items={recommendedItems}
              index="08"
              eyebrow={personalised ? `Because you like ${topGenres.slice(0, 2).join(' & ')}` : 'A good place to start'}
              title={personalised ? 'Picked for you' : 'Recommended for you'}
              description={
                personalised
                  ? 'Recommendations drawn from the genres already in your library.'
                  : 'Start with the highest-rated series in the catalogue, then follow your taste.'
              }
            />
          ) : null}

          <Reveal as="section" className="section section--genres">
            <SectionHeader
              index="09"
              eyebrow="Find your frequency"
              title="Browse by genre"
              description="From quiet slice-of-life to mecha epics — every mood has a doorway."
              action={{ label: 'All genres', to: '/genres' }}
            />
            <GenreStrip marquee />
          </Reveal>

          <Reveal as="section" className="section" variant="scale">
            <div className="cta-band">
              <div className="cta-band__copy">
                <span className="eyebrow">The full catalogue</span>
                <h2>There is always one more world to fall into.</h2>
                <p>
                  Hundreds of series and films, filtered by season, format and mood. No account, no
                  queue, no noise — just the next story.
                </p>
              </div>
              <div className="cta-band__actions">
                <Link to="/explore" className="btn btn--primary btn--lg">
                  Explore catalogue <Icon name="arrowRight" size={16} />
                </Link>
                <Link to="/genres" className="btn btn--outline btn--lg">
                  Browse genres
                </Link>
              </div>
            </div>
          </Reveal>
        </>
      ) : null}

      {feed.data && !feed.data.trending.length ? (
        <div className="shell">
          <EmptyState
            title="Nothing to show yet"
            message="AniList returned an empty feed. Try refreshing in a moment."
            action={<button className="btn btn--ghost" onClick={feed.refetch}>Refresh</button>}
          />
        </div>
      ) : null}
    </div>
  );
}
