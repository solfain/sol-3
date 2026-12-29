import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getAnimeDetail } from '../api/anime';
import type { AnimeDetail } from '../api/types';
import {
  YENIME_ALLOW,
  buildPlayerUrl,
  isYenimeOrigin,
  parsePlayerEvent,
  type PlayerEvent,
} from '../api/yenime';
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
  progressPercent,
  releaseLabel,
  scoreLabel,
  slugify,
  statusLabel,
} from '../lib/format';
import { library, progressFor, useLibrary } from '../lib/library';
import { usePreferences } from '../lib/preferences';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import { NotFoundPage } from './NotFoundPage';

const WATCHDOG_MS = 22_000;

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
  const animeId = Number(id);
  const validId = Number.isFinite(animeId) && animeId > 0;
  const rawEpisode = Math.max(1, Math.floor(Number(episode) || 1));

  const detailQuery = useApi(() => getAnimeDetail(animeId), [animeId], { enabled: validId });
  const detail = detailQuery.data;
  const preferences = usePreferences();
  const libraryState = useLibrary();
  const navigate = useNavigate();

  const [dub, setDub] = useState(preferences.defaultAudio === 'dub');
  const [audioTouched, setAudioTouched] = useState(false);
  const [time, setTime] = useState({ current: 0, duration: 0 });
  const [playing, setPlaying] = useState(false);
  const [receivedEvent, setReceivedEvent] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [ended, setEnded] = useState(false);
  const [nextIn, setNextIn] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showAssist, setShowAssist] = useState(false);

  const frameRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<AnimeDetail | null>(null);
  const episodeRef = useRef(rawEpisode);
  const lastSavedRef = useRef(0);

  detailRef.current = detail;

  const total = detail ? watchableEpisodes(detail) : 0;
  const currentEpisode = detail && total > 0 ? Math.min(rawEpisode, total) : rawEpisode;
  episodeRef.current = currentEpisode;

  const title = detail ? pickTitle(detail, preferences.titleLanguage) : 'Watch';
  useDocumentTitle(detail ? `${title} · EP ${currentEpisode}` : 'Watch');

  const savedProgress = detail ? progressFor(libraryState, detail.id) : null;

  useEffect(() => {
    if (!audioTouched) setDub(preferences.defaultAudio === 'dub');
  }, [preferences.defaultAudio, audioTouched]);

  /* Keep the URL honest if the request asks for an episode that is not out yet. */
  useEffect(() => {
    if (!detail || total <= 0) return;
    if (rawEpisode > total) {
      navigate(`/watch/${detail.id}/${total}`, { replace: true });
    }
  }, [detail, total, rawEpisode, navigate]);

  /* Reset player state per episode / audio / reload. */
  useEffect(() => {
    setTime({ current: 0, duration: 0 });
    setPlaying(false);
    setReceivedEvent(false);
    setShowAssist(false);
    setEnded(false);
    setNextIn(null);
    lastSavedRef.current = 0;
  }, [currentEpisode, dub, reloadToken]);

  /* Record the visit as soon as the episode page is valid. */
  useEffect(() => {
    if (!detail || total <= 0) return;
    library.recordHistory(detail, currentEpisode);
  }, [detail, currentEpisode, total]);

  const persist = useCallback((event: PlayerEvent) => {
    const anime = detailRef.current;
    if (!anime) return;
    const now = Date.now();
    if (event.name === 'timeupdate' && now - lastSavedRef.current < 3_500) return;
    lastSavedRef.current = now;
    library.recordProgress(anime, episodeRef.current, event.currentTime, event.duration);
  }, []);

  /* Listen to the documented Yenime PLAYER_EVENT channel. */
  useEffect(() => {
    const onMessage = (message: MessageEvent) => {
      if (!isYenimeOrigin(message.origin)) return;
      const parsed = parsePlayerEvent(message.data);
      if (!parsed) return;

      setReceivedEvent(true);
      setShowAssist(false);

      if (parsed.name !== 'ended') {
        setTime((previous) => ({
          current: parsed.currentTime,
          duration: parsed.duration || previous.duration,
        }));
      }

      if (parsed.name === 'play') {
        setPlaying(true);
        setEnded(false);
      }
      if (parsed.name === 'pause') setPlaying(false);
      if (parsed.name === 'seeked' || parsed.name === 'pause' || parsed.name === 'timeupdate') {
        persist(parsed);
      }
      if (parsed.name === 'ended') {
        setPlaying(false);
        setEnded(true);
        const anime = detailRef.current;
        if (anime) library.markCompleted(anime, episodeRef.current, parsed.duration);
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [persist]);

  /* Watchdog: if the embed never reports, offer real recovery options. */
  useEffect(() => {
    if (receivedEvent) return;
    const timer = window.setTimeout(() => setShowAssist(true), WATCHDOG_MS);
    return () => window.clearTimeout(timer);
  }, [receivedEvent, currentEpisode, dub, reloadToken]);

  /* Autoplay next episode, using the preference and the real "ended" event. */
  const hasNext = Boolean(detail) && total > 0 && currentEpisode < total;
  const nextEpisode = hasNext ? currentEpisode + 1 : null;

  useEffect(() => {
    if (!ended || !hasNext || !preferences.autoplayNext) {
      setNextIn(null);
      return;
    }
    setNextIn(preferences.autoplayCountdown);
  }, [ended, hasNext, preferences.autoplayNext, preferences.autoplayCountdown]);

  useEffect(() => {
    if (nextIn === null) return;
    if (nextIn <= 0) {
      if (nextEpisode) navigate(`/watch/${animeId}/${nextEpisode}`);
      setNextIn(null);
      return;
    }
    const timer = window.setTimeout(() => setNextIn((value) => (value === null ? null : value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [nextIn, nextEpisode, animeId, navigate]);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await frameRef.current?.requestFullscreen();
    } catch {
      /* browsers can refuse; the user can still use the player's own control */
    }
  }, []);

  const goToEpisode = useCallback(
    (value: number) => {
      const next = clampEpisode(detail as AnimeDetail, value);
      navigate(`/watch/${animeId}/${next}`);
    },
    [animeId, detail, navigate],
  );

  /* Keyboard shortcuts for the things we genuinely control. */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 'f') {
        event.preventDefault();
        void toggleFullscreen();
      } else if (key === 'n' && nextEpisode) {
        event.preventDefault();
        goToEpisode(nextEpisode);
      } else if (key === 'p' && currentEpisode > 1) {
        event.preventDefault();
        goToEpisode(currentEpisode - 1);
      } else if (key === 'd') {
        event.preventDefault();
        setAudioTouched(true);
        setDub((value) => !value);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleFullscreen, nextEpisode, currentEpisode, goToEpisode]);

  const playerUrl = useMemo(() => {
    if (!detail) return null;
    return buildPlayerUrl({
      anilistId: detail.id,
      malId: detail.malId,
      episode: currentEpisode,
      dub,
    });
  }, [detail, currentEpisode, dub]);

  const nearby = useMemo(() => {
    if (!detail || total <= 0) return [];
    const start = Math.max(1, Math.min(currentEpisode - 4, total - 8));
    const end = Math.min(total, start + 8);
    return Array.from({ length: Math.max(0, end - start + 1) }, (_, index) => start + index);
  }, [detail, total, currentEpisode]);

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
            {title} has no available episodes. {detail.nextEpisode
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

  const percent = progressPercent(time.current, time.duration);
  const savedPercent = savedProgress ? progressPercent(savedProgress.position, savedProgress.duration) : 0;
  const resumeNote =
    savedProgress && savedProgress.episode === currentEpisode && savedProgress.position > 5 && !receivedEvent
      ? savedProgress.position
      : null;

  return (
    <div className="page page--pushed watch-page">
      <div className="shell">
        <div className="watch-crumbs">
          <Link to={`/anime/${detail.id}`} className="watch-crumbs__back">
            <Icon name="chevronLeft" size={16} /> {title}
          </Link>
          <span className="watch-crumbs__meta">
            {formatLabel(detail.format)}
            <span className="meta-dot" aria-hidden="true" />
            {releaseLabel(detail)}
            <span className="meta-dot" aria-hidden="true" />
            {episodeCountLabel(detail)}
          </span>
          <span className="watch-crumbs__powered">
            <span className="status-dot" aria-hidden="true" /> Player by Yenime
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
                  value={dub ? 'dub' : 'sub'}
                  onChange={(value) => {
                    setAudioTouched(true);
                    setDub(value === 'dub');
                  }}
                  options={[
                    { value: 'sub', label: 'SUB', icon: <Icon name="subtitles" size={14} /> },
                    { value: 'dub', label: 'DUB', icon: <Icon name="mic" size={14} /> },
                  ]}
                />
              </div>
            </div>

            <div className="player" ref={frameRef}>
              <div className="player__stage">
                {playerUrl ? (
                  <iframe
                    key={`${currentEpisode}-${dub ? 'dub' : 'sub'}-${reloadToken}`}
                    src={playerUrl}
                    title={`${title} episode ${currentEpisode}`}
                    allow={YENIME_ALLOW}
                    allowFullScreen
                    referrerPolicy="origin"
                    loading="eager"
                  />
                ) : (
                  <div className="player__fallback">
                    <Icon name="alert" size={22} />
                    <p>This entry has no AniList or MAL id, so the player cannot be addressed.</p>
                  </div>
                )}
              </div>

              <div className="player__bar">
                <div className="player__state">
                  <span className={`player__pulse${playing ? ' is-playing' : ''}`} aria-hidden="true" />
                  {playing ? 'Playing' : receivedEvent ? 'Paused' : 'Connecting to Yenime…'}
                  {time.duration > 0 ? (
                    <span className="player__time numeric">
                      {formatTime(time.current)} / {formatTime(time.duration)}
                    </span>
                  ) : null}
                </div>

                <div className="player__progress" aria-hidden="true">
                  <span
                    className="player__progress-fill"
                    style={{ width: `${percent || savedPercent}%` }}
                  />
                </div>

                <div className="player__tools">
                  <button
                    className="player__tool"
                    onClick={() => {
                      setReloadToken((token) => token + 1);
                    }}
                    title="Reload player"
                  >
                    <Icon name="reload" size={16} />
                    <span>Reload</span>
                  </button>
                  {playerUrl ? (
                    <a
                      className="player__tool"
                      href={playerUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      title="Open the episode in a new tab"
                    >
                      <Icon name="external" size={16} />
                      <span>New tab</span>
                    </a>
                  ) : null}
                  <button className="player__tool" onClick={() => void toggleFullscreen()} title="Fullscreen (F)">
                    <Icon name={isFullscreen ? 'fullscreenExit' : 'fullscreen'} size={16} />
                    <span>{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
                  </button>
                </div>
              </div>
            </div>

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

            {resumeNote ? (
              <p className="watch-note">
                <Icon name="info" size={15} />
                You stopped at {formatTime(resumeNote)} last time. The Yenime player starts each
                episode from the beginning — ASH keeps the timestamp in your library.
              </p>
            ) : null}

            {showAssist ? (
              <div className="watch-assist">
                <div className="watch-assist__text">
                  <h2>The player has not started yet</h2>
                  <p>
                    Yenime has not reported any playback events. Some sources are slow to resolve, or
                    may not have a stream for this episode. You can reload, try the other audio track,
                    or open the player directly.
                  </p>
                </div>
                <div className="watch-assist__actions">
                  <button className="btn btn--ghost btn--sm" onClick={() => setReloadToken((token) => token + 1)}>
                    <Icon name="reload" size={15} /> Reload
                  </button>
                  <button
                    className="btn btn--ghost btn--sm"
                    onClick={() => {
                      setAudioTouched(true);
                      setDub((value) => !value);
                    }}
                  >
                    <Icon name="mic" size={15} /> Try {dub ? 'SUB' : 'DUB'}
                  </button>
                  {playerUrl ? (
                    <a className="btn btn--primary btn--sm" href={playerUrl} target="_blank" rel="noreferrer noopener">
                      <Icon name="external" size={15} /> Open in new tab
                    </a>
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className="watch-controls">
              <button
                className="watch-controls__step"
                onClick={() => goToEpisode(currentEpisode - 1)}
                disabled={currentEpisode <= 1}
              >
                <Icon name="prev" size={16} /> Previous
              </button>

              <div className="watch-controls__episodes">
                <Select
                  label="Jump to episode"
                  hideLabel
                  value={String(currentEpisode)}
                  onChange={(value) => goToEpisode(Number(value))}
                  options={Array.from({ length: total }, (_, index) => ({
                    value: String(index + 1),
                    label: `Episode ${index + 1}${episodeTitle(detail, index + 1) ? ` — ${episodeTitle(detail, index + 1)}` : ''}`,
                  }))}
                />
              </div>

              <button
                className="watch-controls__step"
                onClick={() => goToEpisode(currentEpisode + 1)}
                disabled={currentEpisode >= total}
              >
                Next <Icon name="next" size={16} />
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
                        <Icon name="play" size={11} />
                      </span>
                    </span>
                    <span className="watch-ep__label numeric">EP {number}</span>
                  </Link>
                );
              })}
            </div>

            <p className="watch-shortcuts">
              <span><kbd>N</kbd> next</span>
              <span><kbd>P</kbd> previous</span>
              <span><kbd>F</kbd> fullscreen</span>
              <span><kbd>D</kbd> sub / dub</span>
              <span className="watch-shortcuts__note">
                Subtitles, skip-intro, speed and volume live inside the Yenime player.
              </span>
            </p>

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
                  <Icon name="play" size={12} /> Up next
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
                  <Icon name="check" size={12} /> Final episode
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
                  <dd>{dub ? 'English dub' : 'Japanese with subtitles'}</dd>
                </div>
              </dl>
              <div className="watch-side__actions">
                <button
                  className="btn btn--ghost btn--sm"
                  onClick={() => library.toggleWatchlist(detail)}
                >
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
                ASH remembers your progress in this browser. No account, no tracking, no profile —
                just local storage.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
