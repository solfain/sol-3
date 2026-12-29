import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getAnimeDetail } from '../api/anime';
import {
  PlaybackError,
  buildEmbedUrl,
  buildManifestUrl,
  clearPlaybackCache,
  getPlayback,
  type AudioTrack,
} from '../api/aniflow';
import type { AnimeDetail } from '../api/types';
import { VideoPlayer } from '../components/media/VideoPlayer';
import { SectionHeader } from '../components/media/SectionHeader';
import { ErrorState } from '../components/ui/States';
import { Icon } from '../components/ui/Icon';
import { Segmented, Select } from '../components/ui/Controls';
import { useApi } from '../lib/useApi';
import { clampEpisode, episodeTitle, watchableEpisodes } from '../lib/episodes';
import {
  compactNumber,
  episodeCountLabel,
  formatLabel,
  formatTime,
  pickTitle,
  releaseLabel,
  scoreLabel,
  slugify,
  statusLabel,
} from '../lib/format';
import { library, progressFor, useLibrary } from '../lib/library';
import { preferences, usePreferences } from '../lib/preferences';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import { NotFoundPage } from './NotFoundPage';

function WatchSkeleton() {
  return (
    <div className="page page--pushed watch-page">
      <div className="shell">
        <span className="skeleton skeleton--line" style={{ width: '220px', height: '14px' }} />
        <div className="skeleton watch-page__frame-skeleton" />
      </div>
    </div>
  );
}

export function WatchPage() {
  const { id, episode } = useParams();
  const [searchParams] = useSearchParams();
  const animeId = Number(id);
  const validId = Number.isFinite(animeId) && animeId > 0;
  const rawEpisode = Math.max(1, Math.floor(Number(episode) || 1));

  const detailQuery = useApi(() => getAnimeDetail(animeId), [animeId], { enabled: validId });
  const detail = detailQuery.data;
  const prefs = usePreferences();
  const libraryState = useLibrary();
  const navigate = useNavigate();

  const [audio, setAudio] = useState<AudioTrack>(prefs.defaultAudio);
  const [audioTouched, setAudioTouched] = useState(false);
  const [server, setServer] = useState('');
  const [ended, setEnded] = useState(false);
  const [nextIn, setNextIn] = useState<number | null>(null);

  const detailRef = useRef<AnimeDetail | null>(null);
  const episodeRef = useRef(rawEpisode);
  const lastSavedRef = useRef(0);
  const liveRef = useRef({ current: 0, duration: 0 });

  detailRef.current = detail;

  const total = detail ? watchableEpisodes(detail) : 0;
  const currentEpisode = detail && total > 0 ? Math.min(rawEpisode, total) : rawEpisode;
  episodeRef.current = currentEpisode;

  const title = detail ? pickTitle(detail, prefs.titleLanguage) : 'Watch';
  useDocumentTitle(detail ? `${title} · EP ${currentEpisode}` : 'Watch');

  const autoPlay = searchParams.get('autoplay') === '1';

  useEffect(() => {
    if (!audioTouched) setAudio(prefs.defaultAudio);
  }, [prefs.defaultAudio, audioTouched]);

  /* Keep the URL honest when an episode is requested past the end. */
  useEffect(() => {
    if (!detail || total <= 0) return;
    if (rawEpisode > total) navigate(`/watch/${detail.id}/${total}`, { replace: true });
  }, [detail, total, rawEpisode, navigate]);

  /* Reset per-episode playback state. */
  useEffect(() => {
    setEnded(false);
    setNextIn(null);
    lastSavedRef.current = 0;
    liveRef.current = { current: 0, duration: 0 };
  }, [currentEpisode, audio, server]);

  /* Record the visit as soon as the page resolves. */
  useEffect(() => {
    if (!detail || total <= 0) return;
    library.recordHistory(detail, currentEpisode);
  }, [detail, currentEpisode, total]);

  const playbackQuery = useApi(
    () => getPlayback({ anilistId: animeId, episode: currentEpisode, audio, server: server || undefined }),
    [animeId, currentEpisode, audio, server],
    { enabled: validId && Boolean(detail) && total > 0 },
  );

  const playback = playbackQuery.data;

  /* Persist progress — throttled on timeupdate, forced when leaving. */
  const handleProgress = useCallback((state: { currentTime: number; duration: number }) => {
    liveRef.current = { current: state.currentTime, duration: state.duration };
    const anime = detailRef.current;
    if (!anime || state.currentTime < 1) return;
    const now = Date.now();
    if (now - lastSavedRef.current < 3000) return;
    lastSavedRef.current = now;
    library.recordProgress(anime, episodeRef.current, state.currentTime, state.duration);
  }, []);

  useEffect(() => {
    return () => {
      const anime = detailRef.current;
      const state = liveRef.current;
      if (anime && state.current > 1) {
        library.recordProgress(anime, episodeRef.current, state.current, state.duration);
      }
    };
  }, []);

  const hasNext = Boolean(detail) && total > 0 && currentEpisode < total;
  const nextEpisode = hasNext ? currentEpisode + 1 : null;

  const handleEnded = useCallback(() => {
    const anime = detailRef.current;
    if (anime) library.markCompleted(anime, episodeRef.current, liveRef.current.duration);
    setEnded(true);
  }, []);

  useEffect(() => {
    if (!ended || !hasNext || !prefs.autoplayNext) {
      setNextIn(null);
      return;
    }
    setNextIn(prefs.autoplayCountdown);
  }, [ended, hasNext, prefs.autoplayNext, prefs.autoplayCountdown]);

  useEffect(() => {
    if (nextIn === null) return;
    if (nextIn <= 0) {
      if (nextEpisode) navigate(`/watch/${animeId}/${nextEpisode}?autoplay=1`);
      setNextIn(null);
      return;
    }
    const timer = window.setTimeout(() => setNextIn((value) => (value === null ? null : value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [nextIn, nextEpisode, animeId, navigate]);

  const goToEpisode = useCallback(
    (value: number) => {
      const next = clampEpisode(detail as AnimeDetail, value);
      navigate(`/watch/${animeId}/${next}`);
    },
    [animeId, detail, navigate],
  );

  /* Episode-level shortcuts. The player owns space, arrows, m, f and c. */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 'n' && nextEpisode) {
        event.preventDefault();
        goToEpisode(nextEpisode);
      } else if (key === 'p' && currentEpisode > 1) {
        event.preventDefault();
        goToEpisode(currentEpisode - 1);
      } else if (key === 'd') {
        event.preventDefault();
        setAudioTouched(true);
        setAudio((value) => (value === 'sub' ? 'dub' : 'sub'));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nextEpisode, currentEpisode, goToEpisode]);

  const savedProgress = detail ? progressFor(libraryState, detail.id) : null;
  const resumeAt =
    savedProgress && savedProgress.episode === currentEpisode && savedProgress.position > 5
      ? savedProgress.position
      : 0;

  const nearby = useMemo(() => {
    if (!detail || total <= 0) return [];
    const start = Math.max(1, Math.min(currentEpisode - 4, total - 8));
    const end = Math.min(total, start + 8);
    return Array.from({ length: Math.max(0, end - start + 1) }, (_, index) => start + index);
  }, [detail, total, currentEpisode]);

  const playbackMessage = useMemo(() => {
    if (!playbackQuery.error) return null;
    if (playbackQuery.error instanceof PlaybackError) return playbackQuery.error.message;
    return 'AniFlow could not be reached from this browser.';
  }, [playbackQuery.error]);

  const embedUrl = detail
    ? buildEmbedUrl({ anilistId: detail.id, episode: currentEpisode, audio, server: server || undefined })
    : null;

  if (!validId) return <NotFoundPage />;

  if (detailQuery.error) {
    return (
      <div className="page page--pushed">
        <div className="shell">
          <ErrorState
            error={detailQuery.error}
            title="The player could not load this title"
            onRetry={detailQuery.refetch}
          />
        </div>
      </div>
    );
  }

  if (!detail) return <WatchSkeleton />;

  if (total <= 0) {
    return (
      <div className="page page--pushed">
        <div className="shell watch-unavailable">
          <span className="empty-state__glyph">
            <Icon name="clock" size={22} />
          </span>
          <h1>Not aired yet</h1>
          <p>
            {title} has no available episodes.{' '}
            {detail.nextEpisode
              ? `Episode ${detail.nextEpisode.episode} arrives soon.`
              : 'Check back when the season starts.'}
          </p>
          <Link to={`/anime/${detail.id}`} className="btn btn--ghost btn--sm">
            Back to details
          </Link>
        </div>
      </div>
    );
  }

  const serverOptions = [
    { value: '', label: 'Auto (best available)' },
    ...(playback?.servers ?? []).map((entry) => ({
      value: entry.id,
      label: `${entry.label}${entry.audio.length > 1 ? ' · sub + dub' : ` · ${entry.audio[0]}`}`,
    })),
  ];

  return (
    <div className="page page--pushed watch-page">
      <div className="shell">
        <div className="watch-crumbs">
          <Link to={`/anime/${detail.id}`} className="watch-crumbs__back">
            <Icon name="chevronLeft" size={15} /> {title}
          </Link>
          <span className="watch-crumbs__meta">
            {formatLabel(detail.format)}
            <span className="meta-dot" aria-hidden="true" />
            {releaseLabel(detail)}
            <span className="meta-dot" aria-hidden="true" />
            {episodeCountLabel(detail)}
          </span>
          <span className="watch-crumbs__powered">
            <span className="status-dot" aria-hidden="true" /> Stream via AniFlow
          </span>
        </div>

        <div className="watch-layout">
          <div className="watch-main">
            <div className="watch-titlebar">
              <div>
                <span className="eyebrow">
                  Episode {currentEpisode}
                  {total ? ` of ${total}` : ''}
                </span>
                <h1 className="watch-titlebar__title">
                  {episodeTitle(detail, currentEpisode) ?? title}
                </h1>
              </div>
              <div className="watch-titlebar__audio">
                <Segmented
                  label="Audio track"
                  size="sm"
                  value={audio}
                  onChange={(value) => {
                    setAudioTouched(true);
                    setAudio(value as AudioTrack);
                  }}
                  options={[
                    { value: 'sub', label: 'SUB', icon: <Icon name="subtitles" size={14} /> },
                    { value: 'dub', label: 'DUB', icon: <Icon name="mic" size={14} /> },
                  ]}
                />
              </div>
            </div>

            <VideoPlayer
              key={`${currentEpisode}-${audio}`}
              src={playback?.url ?? null}
              poster={detail.banner ?? detail.cover}
              title={title}
              subtitleLabel={`EP ${currentEpisode} · ${audio === 'dub' ? 'English dub' : 'Japanese'}${
                playback?.serverName ? ` · ${playback.serverName}` : ''
              }`}
              subtitles={playback?.subtitles ?? []}
              intro={playback?.intro ?? null}
              outro={playback?.outro ?? null}
              startAt={resumeAt}
              autoPlay={autoPlay}
              loading={playbackQuery.loading && !playback}
              error={playback ? null : playbackMessage}
              onRetry={() => {
                clearPlaybackCache();
                playbackQuery.refetch();
              }}
              onProgress={handleProgress}
              onEnded={handleEnded}
              volume={prefs.volume}
              rate={prefs.playbackRate}
              onVolumeChange={(value) => preferences.update('volume', value)}
              onRateChange={(value) => preferences.update('playbackRate', value)}
              onNext={nextEpisode ? () => goToEpisode(nextEpisode) : undefined}
              hasNext={Boolean(nextEpisode)}
            />

            {playback?.audioFallback && audio === 'dub' ? (
              <p className="watch-note">
                <Icon name="info" size={15} />
                No English dub exists for this episode, so AniFlow served the subtitled version.
              </p>
            ) : null}

            {resumeAt ? (
              <p className="watch-note">
                <Icon name="info" size={15} />
                Resumed at {formatTime(resumeAt)} from your last visit on this browser.
              </p>
            ) : null}

            {nextIn !== null ? (
              <div className="watch-next-bar" role="status">
                <Icon name="play" size={15} />
                <span>
                  Up next: Episode {nextEpisode} in <strong className="numeric">{nextIn}s</strong>
                </span>
                <div className="watch-next-bar__actions">
                  <button className="btn btn--primary btn--sm" onClick={() => nextEpisode && goToEpisode(nextEpisode)}>
                    Play now
                  </button>
                  <button className="btn btn--quiet btn--sm" onClick={() => setNextIn(null)}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}

            <div className="watch-toolbar">
              <div className="watch-toolbar__group">
                <span className="watch-toolbar__label">Source</span>
                <Select
                  label="Streaming server"
                  hideLabel
                  value={server}
                  onChange={(value) => {
                    clearPlaybackCache();
                    setServer(value);
                  }}
                  options={serverOptions}
                />
              </div>
              {playback ? (
                <a
                  className="watch-toolbar__link"
                  href={buildManifestUrl(detail.id, currentEpisode, audio)}
                  target="_blank"
                  rel="noreferrer noopener"
                  title="Open the raw HLS manifest (plays in VLC, mpv or Safari)"
                >
                  <Icon name="external" size={14} /> .m3u8
                </a>
              ) : null}
              {embedUrl ? (
                <a
                  className="watch-toolbar__link"
                  href={embedUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  title="Open this episode in AniFlow's own player"
                >
                  <Icon name="external" size={14} /> AniFlow player
                </a>
              ) : null}
              <span className="watch-toolbar__hint">
                Keys <kbd>Space</kbd> play · <kbd>←</kbd><kbd>→</kbd> seek · <kbd>M</kbd> mute ·{' '}
                <kbd>C</kbd> subtitles · <kbd>F</kbd> fullscreen
              </span>
            </div>

            <div className="watch-controls">
              <button
                className="watch-controls__step"
                onClick={() => goToEpisode(currentEpisode - 1)}
                disabled={currentEpisode <= 1}
              >
                <Icon name="prev" size={15} /> Previous
              </button>

              <div className="watch-controls__episodes">
                <Select
                  label="Jump to episode"
                  hideLabel
                  value={String(currentEpisode)}
                  onChange={(value) => goToEpisode(Number(value))}
                  options={Array.from({ length: total }, (_, index) => ({
                    value: String(index + 1),
                    label: `Episode ${index + 1}${
                      episodeTitle(detail, index + 1) ? ` — ${episodeTitle(detail, index + 1)}` : ''
                    }`,
                  }))}
                />
              </div>

              <button
                className="watch-controls__step"
                onClick={() => goToEpisode(currentEpisode + 1)}
                disabled={currentEpisode >= total}
              >
                Next <Icon name="next" size={15} />
              </button>
            </div>

            <div className="watch-episodes">
              {nearby.map((number) => {
                const thumbnail = detail.streamingEpisodes[number - 1]?.thumbnail ?? null;
                return (
                  <Link
                    key={number}
                    to={`/watch/${detail.id}/${number}`}
                    className={`watch-ep${number === currentEpisode ? ' is-active' : ''}`}
                    title={episodeTitle(detail, number) ?? `Episode ${number}`}
                  >
                    <span className="watch-ep__thumb">
                      {thumbnail ? (
                        <img src={thumbnail} alt="" loading="lazy" />
                      ) : (
                        <span className="watch-ep__numfallback numeric">{String(number).padStart(2, '0')}</span>
                      )}
                      <span className="watch-ep__play" aria-hidden="true">
                        <Icon name="play" size={10} />
                      </span>
                    </span>
                    <span className="watch-ep__body">
                      <span className="watch-ep__label numeric">EP {number}</span>
                      <span className="watch-ep__name">
                        {episodeTitle(detail, number) ?? `Episode ${number}`}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>

            <section className="watch-about">
              <SectionHeader eyebrow="About this series" title={title} />
              <div className="watch-about__grid">
                <div className="watch-about__text">
                  <p>
                    {detail.description ??
                      'No synopsis has been written for this title yet. The catalogue entry still holds the full episode list and community data.'}
                  </p>
                  <div className="watch-about__tags">
                    {detail.genres.map((genre) => (
                      <Link key={genre} to={`/genres/${slugify(genre)}`} className="chip chip--hover">
                        {genre}
                      </Link>
                    ))}
                  </div>
                </div>
                <dl className="watch-about__stats">
                  <div>
                    <dt>AniList score</dt>
                    <dd className="numeric">{scoreLabel(detail.score) ?? '—'}</dd>
                  </div>
                  <div>
                    <dt>Status</dt>
                    <dd>{statusLabel(detail.status)}</dd>
                  </div>
                  <div>
                    <dt>Popularity</dt>
                    <dd className="numeric">{compactNumber(detail.popularity) ?? '—'}</dd>
                  </div>
                  <div>
                    <dt>Studio</dt>
                    <dd>{detail.studios[0] ?? '—'}</dd>
                  </div>
                </dl>
              </div>
            </section>
          </div>

          <aside className="watch-side">
            {nextEpisode ? (
              <Link to={`/watch/${detail.id}/${nextEpisode}`} className="up-next">
                <span className="up-next__label">
                  <Icon name="play" size={11} /> Up next
                </span>
                <span className="up-next__media">
                  {detail.streamingEpisodes[nextEpisode - 1]?.thumbnail ?? detail.banner ?? detail.cover ? (
                    <img
                      src={
                        detail.streamingEpisodes[nextEpisode - 1]?.thumbnail ??
                        detail.banner ??
                        detail.cover ??
                        ''
                      }
                      alt=""
                      loading="lazy"
                    />
                  ) : null}
                  <span className="up-next__shade" aria-hidden="true" />
                  <span className="up-next__ep numeric">EP {nextEpisode}</span>
                </span>
                <span className="up-next__title">
                  {episodeTitle(detail, nextEpisode) ?? `Episode ${nextEpisode}`}
                </span>
              </Link>
            ) : (
              <div className="up-next up-next--end">
                <span className="up-next__label">
                  <Icon name="check" size={11} /> Final episode
                </span>
                <p>That was the last available episode of {title}.</p>
                <Link to="/explore" className="btn btn--ghost btn--sm">
                  Find something new <Icon name="arrowRight" size={14} />
                </Link>
              </div>
            )}

            <div className="side-card">
              <h2 className="side-card__title">Series</h2>
              <dl className="info-list">
                <div className="info-row">
                  <dt>Episodes</dt>
                  <dd>{episodeCountLabel(detail)}</dd>
                </div>
                <div className="info-row">
                  <dt>Released</dt>
                  <dd>{releaseLabel(detail)}</dd>
                </div>
                <div className="info-row">
                  <dt>Audio</dt>
                  <dd>{audio === 'dub' ? 'English dub' : 'Japanese with subtitles'}</dd>
                </div>
                {playback?.serverName ? (
                  <div className="info-row">
                    <dt>Server</dt>
                    <dd>{playback.serverName}</dd>
                  </div>
                ) : null}
              </dl>
              <div className="watch-side__actions">
                <button className="btn btn--ghost btn--sm" onClick={() => library.toggleWatchlist(detail)}>
                  <Icon
                    name={libraryState.watchlist[String(detail.id)] ? 'bookmarkFilled' : 'bookmark'}
                    size={15}
                  />
                  {libraryState.watchlist[String(detail.id)] ? 'In watchlist' : 'Watchlist'}
                </button>
                <Link to={`/anime/${detail.id}`} className="btn btn--quiet btn--sm">
                  Full details <Icon name="arrowRight" size={14} />
                </Link>
              </div>
            </div>

            <div className="side-card side-card--note">
              <p>
                Progress, audio track and volume stay in this browser. No account, no tracking, no
                profile.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
