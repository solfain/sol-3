import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getAnimeDetail } from '../api/anime';
import type { AnimeDetail } from '../api/types';
import { AnimeCard } from '../components/media/AnimeCard';
import { CardRow } from '../components/media/CardRow';
import { EpisodePicker } from '../components/media/EpisodePicker';
import { SectionHeader } from '../components/media/SectionHeader';
import { ErrorState } from '../components/ui/States';
import { Icon } from '../components/ui/Icon';
import { useApi } from '../lib/useApi';
import {
  airingLabel,
  altTitles,
  compactNumber,
  countdownLabel,
  episodeCountLabel,
  formatDate,
  formatLabel,
  formatRuntime,
  pickTitle,
  releaseLabel,
  scoreLabel,
  seasonLabel,
  slugify,
  statusLabel,
} from '../lib/format';
import { continueTarget, library, progressFor, useLibrary } from '../lib/library';
import { usePreferences } from '../lib/preferences';
import { watchableEpisodes } from '../lib/episodes';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import { NotFoundPage } from './NotFoundPage';

const RELATION_LABELS: Record<string, string> = {
  SEQUEL: 'Sequels',
  PREQUEL: 'Prequels',
  SIDE_STORY: 'Side stories',
  SPIN_OFF: 'Spin-offs',
  ALTERNATIVE: 'Alternative versions',
  PARENT: 'Parent story',
  SUMMARY: 'Summaries',
  ADAPTATION: 'Adaptations',
  CHARACTER: 'Shared characters',
  OTHER: 'Related',
};

function DetailSkeleton() {
  return (
    <div className="detail-skeleton">
      <div className="detail-skeleton__hero">
        <div className="shell">
          <div className="detail-skeleton__row">
            <span className="skeleton detail-skeleton__poster" />
            <div className="detail-skeleton__text">
              <span className="skeleton skeleton--line" style={{ width: '120px', height: '12px' }} />
              <span className="skeleton skeleton--line" style={{ width: 'min(560px, 80%)', height: '46px' }} />
              <span className="skeleton skeleton--line" style={{ width: 'min(320px, 50%)' }} />
              <span className="skeleton skeleton--line" style={{ width: 'min(460px, 70%)' }} />
              <div className="detail-skeleton__actions">
                <span className="skeleton" style={{ width: '150px', height: '48px', borderRadius: '999px' }} />
                <span className="skeleton" style={{ width: '120px', height: '48px', borderRadius: '999px' }} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div className="info-row">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function StatusBar({ anime }: { anime: AnimeDetail }) {
  const total = anime.statusDistribution.reduce((sum, entry) => sum + entry.amount, 0);
  if (!total) return null;
  const order = ['CURRENT', 'COMPLETED', 'PLANNING', 'PAUSED', 'DROPPED'];
  const labels: Record<string, string> = {
    CURRENT: 'Watching',
    COMPLETED: 'Completed',
    PLANNING: 'Planning',
    PAUSED: 'Paused',
    DROPPED: 'Dropped',
  };
  const rows = order
    .map((status) => {
      const entry = anime.statusDistribution.find((item) => item.status === status);
      return entry ? { status, amount: entry.amount } : null;
    })
    .filter((entry): entry is { status: string; amount: number } => Boolean(entry));

  return (
    <div className="status-bar">
      <div className="status-bar__track" aria-hidden="true">
        {rows.map((row) => (
          <span
            key={row.status}
            className={`status-bar__seg status-bar__seg--${row.status.toLowerCase()}`}
            style={{ width: `${(row.amount / total) * 100}%` }}
          />
        ))}
      </div>
      <ul className="status-bar__legend">
        {rows.map((row) => (
          <li key={row.status}>
            <span className={`status-bar__dot status-bar__dot--${row.status.toLowerCase()}`} />
            {labels[row.status] ?? row.status}
            <span className="numeric dim">{Math.round((row.amount / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AnimePage() {
  const { id } = useParams();
  const animeId = Number(id);
  const valid = Number.isFinite(animeId) && animeId > 0;

  const query = useApi(() => getAnimeDetail(animeId), [animeId], { enabled: valid });
  const detail = query.data;
  const state = useLibrary();
  const preferences = usePreferences();
  const [synopsisOpen, setSynopsisOpen] = useState(false);

  useEffect(() => {
    setSynopsisOpen(false);
  }, [animeId]);

  const title = detail ? pickTitle(detail, preferences.titleLanguage) : null;
  useDocumentTitle(title, detail?.description?.slice(0, 150) ?? null);

  const progress = detail ? progressFor(state, detail.id) : null;
  const total = useMemo(() => (detail ? watchableEpisodes(detail) : 0), [detail]);

  const relationGroups = useMemo(() => {
    if (!detail) return [];
    const map = new Map<string, AnimeDetail['relations']>();
    detail.relations.forEach((relation) => {
      const bucket = map.get(relation.relationType) ?? [];
      bucket.push(relation);
      map.set(relation.relationType, bucket);
    });
    const order = ['PREQUEL', 'SEQUEL', 'SIDE_STORY', 'SPIN_OFF', 'ALTERNATIVE', 'SUMMARY', 'PARENT', 'OTHER'];
    return [...map.entries()]
      .sort((a, b) => {
        const ai = order.indexOf(a[0]);
        const bi = order.indexOf(b[0]);
        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
      })
      .slice(0, 3);
  }, [detail]);

  if (!valid) return <NotFoundPage />;

  if (query.error) {
    return (
      <div className="page page--pushed">
        <div className="shell">
          <ErrorState
            error={query.error}
            title="This anime could not be loaded"
            onRetry={query.refetch}
          />
          <div style={{ textAlign: 'center', marginTop: '1rem' }}>
            <Link to="/explore" className="btn btn--ghost btn--sm">
              Back to explore
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!detail) return <DetailSkeleton />;

  const target = continueTarget(detail, progress);
  const resumable = target.resuming;
  const watchHref = `/watch/${detail.id}/${Math.min(target.episode, Math.max(1, total))}`;
  const watchlisted = Boolean(state.watchlist[String(detail.id)]);
  const favorite = Boolean(state.favorites[String(detail.id)]);
  const backdrop = detail.banner ?? detail.cover;
  const ranked = detail.rankings.find((ranking) => ranking.type === 'RATED');
  const blurSynopsis = preferences.blurSpoilers && !synopsisOpen;

  return (
    <div className="page detail-page">
      <section
        className={`detail-hero${backdrop ? ' has-art' : ''}`}
        style={detail.coverColor ? ({ '--tint': detail.coverColor } as CSSProperties) : undefined}
      >
        {backdrop ? (
          <div
            className="detail-hero__backdrop"
            style={detail.coverColor ? { backgroundColor: detail.coverColor } : undefined}
          >
            <img src={backdrop} alt="" decoding="async" fetchPriority="high" />
          </div>
        ) : null}
        <div className="detail-hero__scrim" aria-hidden="true" />

        <div className="shell detail-hero__inner">
          <div className="detail-poster">
            {detail.cover ? (
              <img src={detail.cover} alt={`${title} poster`} decoding="async" />
            ) : (
              <span className="poster-fallback">ASH</span>
            )}
            {detail.score ? (
              <span className="detail-poster__score">
                <Icon name="starFilled" size={13} />
                {scoreLabel(detail.score)}
              </span>
            ) : null}
          </div>

          <div className="detail-intro">
            <div className="detail-intro__kicker">
              <Link to="/explore" className="detail-intro__back">
                <Icon name="chevronLeft" size={15} /> Catalogue
              </Link>
              <span className="eyebrow eyebrow--plain">
                {formatLabel(detail.format)}
                <span className="meta-dot" aria-hidden="true" />
                {releaseLabel(detail)}
              </span>
            </div>

            <h1 className="detail-intro__title">{title}</h1>
            <p className="detail-intro__alts">{altTitles(detail).slice(0, 3).join('  ·  ')}</p>

            <div className="detail-intro__meta">
              {detail.score ? (
                <span className="detail-intro__stat">
                  <Icon name="starFilled" size={14} />
                  <strong className="numeric">{scoreLabel(detail.score)}</strong>
                  <span className="dim">/10</span>
                </span>
              ) : null}
              <span className={`detail-intro__status${detail.status === 'RELEASING' ? ' is-airing' : ''}`}>
                {statusLabel(detail.status)}
              </span>
              <span>{episodeCountLabel(detail)}</span>
              {detail.duration ? (
                <>
                  <span className="meta-dot" aria-hidden="true" />
                  <span>{formatRuntime(detail.duration)}</span>
                </>
              ) : null}
              {detail.studios.length ? (
                <>
                  <span className="meta-dot" aria-hidden="true" />
                  <span>{detail.studios.slice(0, 2).join(', ')}</span>
                </>
              ) : null}
            </div>

            {detail.genres.length ? (
              <div className="detail-intro__genres">
                {detail.genres.map((genre) => (
                  <Link key={genre} to={`/genres/${slugify(genre)}`} className="chip chip--hover">
                    {genre}
                  </Link>
                ))}
              </div>
            ) : null}

            {detail.nextEpisode ? (
              <p className="detail-intro__airing">
                <span className="status-dot" aria-hidden="true" />
                Episode {detail.nextEpisode.episode} airs in {countdownLabel(detail.nextEpisode.timeUntilAiring)}
                <span className="dim"> · {airingLabel(detail.nextEpisode.airingAt)}</span>
              </p>
            ) : null}

            <div className="detail-intro__actions">
              {total > 0 ? (
                <Link to={watchHref} className="btn btn--primary btn--lg">
                  <Icon name="play" size={16} />
                  {resumable
                    ? `Continue · EP ${target.episode}`
                    : detail.format === 'MOVIE'
                      ? 'Watch film'
                      : target.episode > 1
                        ? `Play episode ${target.episode}`
                        : 'Play episode 1'}
                </Link>
              ) : (
                <span className="btn btn--ghost btn--lg" aria-disabled="true">
                  <Icon name="clock" size={16} /> Not aired yet
                </span>
              )}

              <button
                className={`btn btn--ghost btn--lg${watchlisted ? ' is-saved' : ''}`}
                onClick={() => library.toggleWatchlist(detail)}
                aria-pressed={watchlisted}
              >
                <Icon name={watchlisted ? 'bookmarkFilled' : 'bookmark'} size={16} />
                {watchlisted ? 'In watchlist' : 'Watchlist'}
              </button>

              <button
                className={`btn btn--ghost btn--lg${favorite ? ' is-saved' : ''}`}
                onClick={() => library.toggleFavorite(detail)}
                aria-pressed={favorite}
                aria-label={favorite ? 'Remove from favourites' : 'Add to favourites'}
              >
                <Icon name={favorite ? 'heartFilled' : 'heart'} size={16} />
                {favorite ? 'Favourited' : 'Favourite'}
              </button>

              {detail.trailer && detail.trailer.site === 'youtube' ? (
                <a
                  href={`https://www.youtube.com/watch?v=${detail.trailer.id}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="btn btn--quiet btn--lg"
                >
                  <Icon name="external" size={15} /> Trailer
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <div className="shell detail-body">
        <div className="detail-main">
          {detail.description ? (
            <section className="prose-card">
              <div className="prose-card__head">
                <span className="eyebrow">Synopsis</span>
                {preferences.blurSpoilers ? (
                  <button className="link-quiet" onClick={() => setSynopsisOpen((open) => !open)}>
                    {synopsisOpen ? 'Hide' : 'Reveal'}
                  </button>
                ) : null}
              </div>
              <div className={`prose-card__text${blurSynopsis ? ' is-blurred' : ''}`}>
                {detail.description
                  .split('\n')
                  .filter(Boolean)
                  .map((paragraph, index) => (
                    <p key={index}>{paragraph}</p>
                  ))}
                {blurSynopsis ? (
                  <button className="prose-card__reveal" onClick={() => setSynopsisOpen(true)}>
                    <Icon name="eye" size={15} /> Contains spoilers — tap to reveal
                  </button>
                ) : null}
              </div>
            </section>
          ) : null}

          {total > 0 ? (
            <EpisodePicker
              key={detail.id}
              anime={detail}
              total={total}
              progressEpisode={progress && !progress.completed ? progress.episode : null}
            />
          ) : null}

          {detail.characters.length > 0 ? (
            <section className="section">
              <SectionHeader eyebrow="Cast" title="Characters & voice actors" />
              <CardRow ariaLabel="Characters">
                {detail.characters.map((character) => (
                  <div key={character.id} className="character">
                    <div className="character__media">
                      {character.image ? (
                        <img src={character.image} alt="" loading="lazy" decoding="async" />
                      ) : (
                        <span className="poster-fallback">{character.name.slice(0, 1)}</span>
                      )}
                    </div>
                    <p className="character__name">{character.name}</p>
                    <p className="character__role">{character.role?.toLowerCase() ?? 'Cast'}</p>
                    {character.voiceActor ? (
                      <p className="character__va">
                        <span className="character__va-label">VA</span>
                        {character.voiceActor.name}
                      </p>
                    ) : null}
                  </div>
                ))}
              </CardRow>
            </section>
          ) : null}

          {relationGroups.map(([type, relations]) => (
            <section className="section" key={type}>
              <SectionHeader eyebrow="Continuity" title={RELATION_LABELS[type] ?? 'Related'} />
              <CardRow ariaLabel={RELATION_LABELS[type] ?? 'Related anime'}>
                {relations.map((relation) => (
                  <AnimeCard key={`${relation.anime.id}-${type}`} anime={relation.anime} />
                ))}
              </CardRow>
            </section>
          ))}

          {detail.recommendations.length > 0 ? (
            <section className="section">
              <SectionHeader
                eyebrow="If you liked this"
                title="Recommendations"
                description="Community-voted picks from people who finished this series."
              />
              <CardRow ariaLabel="Recommended anime">
                {detail.recommendations.map((anime) => (
                  <AnimeCard key={anime.id} anime={anime} />
                ))}
              </CardRow>
            </section>
          ) : null}
        </div>

        <aside className="detail-side">
          <section className="side-card">
            <h2 className="side-card__title">Information</h2>
            <dl className="info-list">
              <InfoRow label="Format" value={formatLabel(detail.format)} />
              <InfoRow label="Episodes" value={detail.episodes ? String(detail.episodes) : episodeCountLabel(detail)} />
              <InfoRow label="Episode length" value={formatRuntime(detail.duration)} />
              <InfoRow label="Status" value={statusLabel(detail.status)} />
              <InfoRow
                label="Season"
                value={detail.season ? seasonLabel(detail.season, detail.seasonYear) : detail.startDate?.year ? String(detail.startDate.year) : null}
              />
              <InfoRow label="Aired" value={formatDate(detail.startDate)} />
              <InfoRow label="Ended" value={formatDate(detail.endDate)} />
              <InfoRow label="Studio" value={detail.studios.join(', ') || null} />
              <InfoRow label="Source" value={detail.source ? detail.source.replace(/_/g, ' ').toLowerCase() : null} />
              <InfoRow label="Country" value={detail.country} />
              <InfoRow label="Popularity" value={compactNumber(detail.popularity)} />
              <InfoRow label="Favourites" value={compactNumber(detail.favourites)} />
              <InfoRow
                label="Ranking"
                value={ranked ? `#${ranked.rank} ${ranked.context ?? ''}`.trim() : null}
              />
            </dl>
          </section>

          {detail.statusDistribution.length > 0 ? (
            <section className="side-card">
              <h2 className="side-card__title">Community</h2>
              <StatusBar anime={detail} />
            </section>
          ) : null}

          {detail.tags.length > 0 ? (
            <section className="side-card">
              <h2 className="side-card__title">Themes & tags</h2>
              <div className="tag-cloud">
                {detail.tags
                  .filter((tag) => !tag.isSpoiler)
                  .slice(0, 12)
                  .map((tag) => (
                    <span key={tag.id} className="chip chip--tag">
                      {tag.name}
                    </span>
                  ))}
              </div>
            </section>
          ) : null}

          {detail.externalLinks.length > 0 ? (
            <section className="side-card">
              <h2 className="side-card__title">Links</h2>
              <ul className="link-list">
                {detail.externalLinks.slice(0, 7).map((link) => (
                  <li key={`${link.id}-${link.url}`}>
                    <a href={link.url} target="_blank" rel="noreferrer noopener">
                      <span>{link.site}</span>
                      <Icon name="arrowUpRight" size={14} />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="side-card side-card--note">
            <p>
              Metadata from AniList. Streams are resolved by AniFlow and played natively — ASH never
              hosts the video itself.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
