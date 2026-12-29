import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type Hls from 'hls.js';
import type { PlaybackSubtitle, SkipWindow } from '../../api/aniflow';
import { formatTime } from '../../lib/format';
import { Icon } from '../ui/Icon';

/**
 * Native HLS player.
 *
 * AniFlow hands back a CORS-open `.m3u8`, so the video is played straight in a
 * <video> element: hls.js where Media Source Extensions exist, native HLS on
 * Safari. Every control below is real — nothing here is a decoration.
 */

export type PlayerMenu = 'rate' | 'subtitles' | 'quality' | null;

const RATES = [0.75, 1, 1.25, 1.5, 2];
const HIDE_CONTROLS_MS = 2800;

interface Props {
  src: string | null;
  poster?: string | null;
  title: string;
  subtitleLabel?: string;
  subtitles?: PlaybackSubtitle[];
  intro?: SkipWindow | null;
  outro?: SkipWindow | null;
  startAt?: number;
  autoPlay?: boolean;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onProgress?: (state: { currentTime: number; duration: number }) => void;
  onPlayingChange?: (playing: boolean) => void;
  onEnded?: () => void;
  volume?: number;
  rate?: number;
  onVolumeChange?: (volume: number) => void;
  onRateChange?: (rate: number) => void;
  onNext?: () => void;
  hasNext?: boolean;
}

export function VideoPlayer({
  src,
  poster,
  title,
  subtitleLabel,
  subtitles = [],
  intro = null,
  outro = null,
  startAt = 0,
  autoPlay = false,
  loading = false,
  error = null,
  onRetry,
  onProgress,
  onPlayingChange,
  onEnded,
  volume: initialVolume = 1,
  rate: initialRate = 1,
  onVolumeChange,
  onRateChange,
  onNext,
  hasNext = false,
}: Props) {
  const shellRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hideTimer = useRef<number | null>(null);
  const seekedToStart = useRef(false);

  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(Math.min(1, Math.max(0, initialVolume)));
  const [rate, setRate] = useState(initialRate);
  const [fullscreen, setFullscreen] = useState(false);
  const [controls, setControls] = useState(true);
  const [menu, setMenu] = useState<PlayerMenu>(null);
  const [subtitle, setSubtitle] = useState<string>('');
  const [levels, setLevels] = useState<{ index: number; label: string }[]>([]);
  const [level, setLevel] = useState(-1);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);

  const tracks = useMemo(() => subtitles.filter((entry) => entry.url), [subtitles]);
  const hasControls = Boolean(src) && !error;

  /* ---------------- source wiring ---------------- */

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    setMediaError(null);
    setLevels([]);
    setLevel(-1);
    setCurrent(0);
    setDuration(0);
    setBuffered(0);
    setStarted(false);
    seekedToStart.current = false;

    if (!src) {
      video.removeAttribute('src');
      return;
    }

    let cancelled = false;
    let hls: Hls | null = null;

    const nativeHls = video.canPlayType('application/vnd.apple.mpegurl') !== '';

    if (nativeHls) {
      video.src = src;
      video.load();
    } else {
      void import('hls.js')
        .then(({ default: HlsCtor }) => {
          if (cancelled) return;
          if (!HlsCtor.isSupported()) {
            /* No MSE and no native HLS: hand the manifest to the element anyway. */
            video.src = src;
            video.load();
            return;
          }
          const instance = new HlsCtor({
            enableWorker: true,
            lowLatencyMode: false,
            backBufferLength: 90,
            maxBufferLength: 45,
          });
          hls = instance;
          hlsRef.current = instance;

          instance.on(HlsCtor.Events.MANIFEST_PARSED, () => {
            if (cancelled) return;
            const parsed = instance.levels.map((entry, index) => ({
              index,
              label: entry.height ? `${entry.height}p` : `${Math.round((entry.bitrate ?? 0) / 1000)}k`,
            }));
            setLevels(parsed.reverse());
          });
          instance.on(HlsCtor.Events.LEVEL_SWITCHED, (_event, data) => {
            if (!cancelled) setLevel(data.level ?? -1);
          });
          instance.on(HlsCtor.Events.ERROR, (_event, data) => {
            if (cancelled || !data.fatal) return;
            switch (data.type) {
              case HlsCtor.ErrorTypes.NETWORK_ERROR:
                setMediaError('The stream dropped while buffering. Reconnecting…');
                instance.startLoad();
                break;
              case HlsCtor.ErrorTypes.MEDIA_ERROR:
                setMediaError('The video decoder stalled. Recovering…');
                instance.recoverMediaError();
                break;
              default:
                setMediaError('This source stopped responding. Try another server.');
                setWaiting(false);
            }
          });

          instance.loadSource(src);
          instance.attachMedia(video);
        })
        .catch(() => {
          if (!cancelled) setMediaError('The player library could not be loaded.');
        });
    }

    return () => {
      cancelled = true;
      if (hls) hls.destroy();
      hlsRef.current = null;
      video.removeAttribute('src');
      video.load();
    };
  }, [src]);

  /* Autoplay once metadata is in. Browsers may refuse; the poster then stays. */
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src || !autoPlay) return;
    const onReady = () => {
      void video.play().catch(() => undefined);
    };
    video.addEventListener('loadedmetadata', onReady, { once: true });
    return () => video.removeEventListener('loadedmetadata', onReady);
  }, [src, autoPlay]);

  /* Restore the saved position once per episode. */
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onMeta = () => {
      if (seekedToStart.current) return;
      seekedToStart.current = true;
      if (startAt > 5 && (!video.duration || startAt < video.duration - 10)) {
        try {
          video.currentTime = startAt;
        } catch {
          /* seeking before the buffer exists is not fatal */
        }
      }
    };
    video.addEventListener('loadedmetadata', onMeta);
    return () => video.removeEventListener('loadedmetadata', onMeta);
  }, [startAt, src]);

  /* Subtitle track visibility. */
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const apply = () => {
      const list = video.textTracks;
      for (let index = 0; index < list.length; index += 1) {
        const track = list[index];
        const id = track.id;
        track.mode = subtitle && subtitle === id ? 'showing' : 'disabled';
      }
    };
    apply();
    video.addEventListener('loadedmetadata', apply);
    return () => video.removeEventListener('loadedmetadata', apply);
  }, [subtitle, tracks.length]);

  /* Default subtitle is chosen once per source, so a manual "Off" sticks. */
  const subtitleFor = useRef<string | null>(null);
  useEffect(() => {
    if (subtitleFor.current === src) return;
    subtitleFor.current = src;
    const preferred = tracks.find((entry) => entry.default) ?? tracks[0];
    setSubtitle(preferred ? preferred.id : '');
  }, [src, tracks]);

  /* ---------------- video events ---------------- */

  const emitProgress = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    onProgress?.({ currentTime: video.currentTime || 0, duration: video.duration || 0 });
  }, [onProgress]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const onTime = () => {
      setCurrent(video.currentTime || 0);
      if (video.duration && Number.isFinite(video.duration)) setDuration(video.duration);
      const ranges = video.buffered;
      if (ranges.length) {
        const end = ranges.end(ranges.length - 1);
        setBuffered(video.duration ? Math.min(1, end / video.duration) : 0);
      }
      emitProgress();
    };
    const onPlay = () => {
      setPlaying(true);
      setStarted(true);
      setWaiting(false);
      onPlayingChange?.(true);
    };
    const onPause = () => {
      setPlaying(false);
      onPlayingChange?.(false);
      emitProgress();
    };
    const onWaiting = () => setWaiting(true);
    const onPlaying = () => setWaiting(false);
    const onMeta = () => {
      setDuration(video.duration || 0);
      setStarted(true);
    };
    const onSeeked = () => emitProgress();
    const onEnded = () => {
      setPlaying(false);
      onPlayingChange?.(false);
      emitProgress();
      onEnded?.();
    };

    video.addEventListener('timeupdate', onTime);
    video.addEventListener('progress', onTime);
    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('waiting', onWaiting);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('loadedmetadata', onMeta);
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('ended', onEnded);

    return () => {
      video.removeEventListener('timeupdate', onTime);
      video.removeEventListener('progress', onTime);
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('waiting', onWaiting);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('loadedmetadata', onMeta);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('ended', onEnded);
    };
  }, [emitProgress, onEnded, onPlayingChange]);

  /* ---------------- controls ---------------- */

  const toggle = useCallback(() => {
    const video = videoRef.current;
    if (!video || !src) return;
    if (video.paused) void video.play().catch(() => undefined);
    else video.pause();
  }, [src]);

  const seekTo = useCallback((time: number) => {
    const video = videoRef.current;
    if (!video) return;
    const limit = video.duration || duration || 0;
    const next = Math.min(Math.max(0, time), limit || Number.MAX_SAFE_INTEGER);
    try {
      video.currentTime = next;
      setCurrent(next);
    } catch {
      /* ignored */
    }
  }, [duration]);

  const nudge = useCallback((delta: number) => seekTo((videoRef.current?.currentTime ?? 0) + delta), [seekTo]);

  const applyVolume = useCallback(
    (value: number) => {
      const video = videoRef.current;
      const next = Math.min(1, Math.max(0, value));
      setVolume(next);
      if (video) {
        video.volume = next;
        video.muted = next === 0;
      }
      onVolumeChange?.(next);
    },
    [onVolumeChange],
  );

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const next = video.muted || video.volume === 0 ? Math.max(volume, 0.6) : 0;
    applyVolume(next);
  }, [applyVolume, volume]);

  const changeRate = useCallback(
    (next: number) => {
      const video = videoRef.current;
      setRate(next);
      if (video) video.playbackRate = next;
      onRateChange?.(next);
    },
    [onRateChange],
  );

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await shellRef.current?.requestFullscreen();
    } catch {
      /* the browser can refuse; the native control still works */
    }
  }, []);

  const togglePip = useCallback(async () => {
    const video = videoRef.current as (HTMLVideoElement & { requestPictureInPicture?: () => Promise<unknown> }) | null;
    if (!video?.requestPictureInPicture) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await video.requestPictureInPicture();
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = volume;
    video.playbackRate = rate;
  }, [volume, rate, src]);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const wake = useCallback(() => {
    setControls(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) setControls(false);
    }, HIDE_CONTROLS_MS);
  }, []);

  useEffect(() => {
    if (!playing) {
      setControls(true);
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
    } else {
      wake();
    }
    return () => {
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
    };
  }, [playing, wake]);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [menu]);

  /* Keyboard: the same muscle memory every player has. */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (!src) return;

      /* Space and Enter belong to whatever control has focus. */
      const interactive =
        target?.closest('button, a, select, [role="button"], [role="slider"]') ?? null;
      if (interactive && (event.key === ' ' || event.key === 'Enter')) return;

      switch (event.key.toLowerCase()) {
        case ' ':
        case 'k':
          event.preventDefault();
          toggle();
          wake();
          break;
        case 'arrowright':
          event.preventDefault();
          nudge(5);
          wake();
          break;
        case 'arrowleft':
          event.preventDefault();
          nudge(-5);
          wake();
          break;
        case 'arrowup':
          event.preventDefault();
          applyVolume(volume + 0.05);
          wake();
          break;
        case 'arrowdown':
          event.preventDefault();
          applyVolume(volume - 0.05);
          wake();
          break;
        case 'm':
          event.preventDefault();
          toggleMute();
          wake();
          break;
        case 'f':
          event.preventDefault();
          void toggleFullscreen();
          break;
        case 'c':
          event.preventDefault();
          setSubtitle((currentId) => {
            if (!tracks.length) return currentId;
            const index = tracks.findIndex((entry) => entry.id === currentId);
            return index === tracks.length - 1 ? '' : tracks[index + 1].id;
          });
          wake();
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [applyVolume, nudge, src, toggle, toggleFullscreen, toggleMute, tracks, volume, wake]);

  /* ---------------- derived ---------------- */

  const progress = duration > 0 ? Math.min(1, Math.max(0, (scrub ?? current) / duration)) : 0;
  const skipWindow = useMemo(() => {
    const inIntro = intro && current >= intro.start - 1 && current < intro.end;
    if (inIntro && intro) return { key: 'intro', label: 'Skip intro', target: intro.end };
    const inOutro = outro && current >= outro.start - 1 && current < outro.end;
    if (inOutro && outro) {
      return hasNext
        ? { key: 'outro', label: 'Next episode', target: null }
        : { key: 'outro', label: 'Skip ending', target: outro.end };
    }
    return null;
  }, [current, hasNext, intro, outro]);

  const scrubRatio = (clientX: number, element: HTMLElement) => {
    const rect = element.getBoundingClientRect();
    if (!rect.width) return 0;
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  };

  const volumeIcon = volume === 0 || (videoRef.current?.muted ?? false) ? 'volumeMuted' : 'volume';

  return (
    <div
      className={`vp${playing ? ' is-playing' : ''}${controls ? ' is-awake' : ''}${fullscreen ? ' is-fullscreen' : ''}`}
      ref={shellRef}
      onPointerMove={wake}
      onPointerLeave={() => playing && setControls(false)}
      data-menu={menu ?? undefined}
    >
      <video
        ref={videoRef}
        className="vp__video"
        poster={poster ?? undefined}
        playsInline
        preload="metadata"
        crossOrigin="anonymous"
        onClick={() => {
          toggle();
          wake();
        }}
        onDoubleClick={() => void toggleFullscreen()}
        onVolumeChange={() => {
          const video = videoRef.current;
          if (video) setVolume(video.muted ? 0 : video.volume);
        }}
        onPlay={() => setStarted(true)}
      >
        {tracks.map((track) => (
          <track
            key={track.id}
            id={track.id}
            kind="subtitles"
            src={track.url}
            srcLang={track.language.slice(0, 2).toLowerCase() || 'en'}
            label={track.label}
            default={track.default}
          />
        ))}
      </video>

      {loading ? (
        <div className="vp__loading">
          <span className="vp__spinner" aria-hidden="true" />
          <p>Resolving the stream…</p>
          <span className="vp__loading-note">AniFlow is checking servers for this episode.</span>
        </div>
      ) : null}

      {!started && !loading && !error ? (
        <div className="vp__cover">
          <button className="vp__big-play" onClick={toggle} aria-label={`Play ${title}`}>
            <Icon name="play" size={26} />
          </button>
          <div className="vp__cover-meta">
            <span className="vp__cover-title">{title}</span>
            {subtitleLabel ? <span className="vp__cover-sub">{subtitleLabel}</span> : null}
          </div>
        </div>
      ) : null}

      {waiting && started ? (
        <div className="vp__buffer" aria-hidden="true">
          <span className="vp__spinner" />
        </div>
      ) : null}

      {error ? (
        <div className="vp__error">
          <Icon name="alert" size={22} />
          <h2>No stream for this episode</h2>
          <p>{error}</p>
          <div className="vp__error-actions">
            {onRetry ? (
              <button className="btn btn--primary btn--sm" onClick={onRetry}>
                <Icon name="reload" size={15} /> Try again
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {mediaError && !error ? (
        <div className="vp__notice" role="status">
          <Icon name="alert" size={14} /> {mediaError}
        </div>
      ) : null}

      {skipWindow && !error ? (
        <button
          className="vp__skip"
          onClick={() => {
            if (skipWindow.key === 'outro' && hasNext && onNext) onNext();
            else if (skipWindow.target) seekTo(skipWindow.target);
          }}
        >
          <Icon name="skip" size={14} /> {skipWindow.label}
        </button>
      ) : null}

      {hasControls ? (
        <div className="vp__ui">
          <div className={`vp__top${controls ? '' : ' is-hidden'}`}>
            <div className="vp__top-title">
              <span>{title}</span>
              {subtitleLabel ? <em>{subtitleLabel}</em> : null}
            </div>
            {level > -1 && levels[level] ? <span className="vp__badge">{levels[level].label}</span> : null}
          </div>

          <div className={`vp__controls${controls ? '' : ' is-hidden'}`}>
            <div
              className="vp__scrub"
              role="slider"
              aria-label="Seek"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(scrub ?? current)}
              tabIndex={0}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                setScrub(scrubRatio(event.clientX, event.currentTarget) * duration);
              }}
              onPointerMove={(event) => {
                if (scrub === null) return;
                setScrub(scrubRatio(event.clientX, event.currentTarget) * duration);
              }}
              onPointerUp={(event) => {
                const value = scrubRatio(event.clientX, event.currentTarget) * duration;
                seekTo(value);
                setScrub(null);
                emitProgress();
              }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowRight') {
                  event.preventDefault();
                  nudge(5);
                } else if (event.key === 'ArrowLeft') {
                  event.preventDefault();
                  nudge(-5);
                }
              }}
            >
              <span className="vp__scrub-track">
                <span className="vp__scrub-buffer" style={{ width: `${buffered * 100}%` }} />
                <span className="vp__scrub-fill" style={{ width: `${progress * 100}%` }} />
                <span className="vp__scrub-knob" style={{ left: `${progress * 100}%` }} />
              </span>
            </div>

            <div className="vp__row">
              <button className="vp__btn" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
                <Icon name={playing ? 'pause' : 'play'} size={18} />
              </button>

              <div className="vp__volume">
                <button className="vp__btn" onClick={toggleMute} aria-label={volume === 0 ? 'Unmute' : 'Mute'}>
                  <Icon name={volumeIcon} size={18} />
                </button>
                <input
                  className="vp__volume-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={volume}
                  aria-label="Volume"
                  onChange={(event) => applyVolume(Number(event.target.value))}
                />
              </div>

              <span className="vp__time numeric">
                {formatTime(scrub ?? current)}
                <span className="vp__time-sep">/</span>
                {formatTime(duration)}
              </span>

              <span className="vp__spacer" />

              <div className="vp__menu-wrap">
                <button
                  className={`vp__btn vp__btn--text${menu === 'rate' ? ' is-open' : ''}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    setMenu(menu === 'rate' ? null : 'rate');
                  }}
                  aria-label="Playback speed"
                >
                  {rate === 1 ? '1×' : `${rate}×`}
                </button>
                {menu === 'rate' ? (
                  <div className="vp__menu" onPointerDown={(event) => event.stopPropagation()}>
                    {RATES.map((value) => (
                      <button
                        key={value}
                        className={`vp__menu-item${value === rate ? ' is-active' : ''}`}
                        onClick={() => {
                          changeRate(value);
                          setMenu(null);
                        }}
                      >
                        {value === 1 ? 'Normal' : `${value}×`}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              {tracks.length ? (
                <div className="vp__menu-wrap">
                  <button
                    className={`vp__btn${subtitle ? ' is-on' : ''}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      setMenu(menu === 'subtitles' ? null : 'subtitles');
                    }}
                    aria-label="Subtitles"
                  >
                    <Icon name="subtitles" size={18} />
                  </button>
                  {menu === 'subtitles' ? (
                    <div className="vp__menu vp__menu--wide" onPointerDown={(event) => event.stopPropagation()}>
                      <button
                        className={`vp__menu-item${subtitle === '' ? ' is-active' : ''}`}
                        onClick={() => {
                          setSubtitle('');
                          setMenu(null);
                        }}
                      >
                        Off
                      </button>
                      {tracks.map((track) => (
                        <button
                          key={track.id}
                          className={`vp__menu-item${subtitle === track.id ? ' is-active' : ''}`}
                          onClick={() => {
                            setSubtitle(track.id);
                            setMenu(null);
                          }}
                        >
                          {track.label}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {levels.length > 1 ? (
                <div className="vp__menu-wrap">
                  <button
                    className={`vp__btn vp__btn--text${menu === 'quality' ? ' is-open' : ''}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      setMenu(menu === 'quality' ? null : 'quality');
                    }}
                    aria-label="Video quality"
                  >
                    {level === -1 ? 'Auto' : levels[level]?.label ?? 'Auto'}
                  </button>
                  {menu === 'quality' ? (
                    <div className="vp__menu" onPointerDown={(event) => event.stopPropagation()}>
                      <button
                        className={`vp__menu-item${level === -1 ? ' is-active' : ''}`}
                        onClick={() => {
                          if (hlsRef.current) hlsRef.current.currentLevel = -1;
                          setLevel(-1);
                          setMenu(null);
                        }}
                      >
                        Auto
                      </button>
                      {levels.map((entry) => (
                        <button
                          key={entry.index}
                          className={`vp__menu-item${level === entry.index ? ' is-active' : ''}`}
                          onClick={() => {
                            if (hlsRef.current) hlsRef.current.currentLevel = entry.index;
                            setLevel(entry.index);
                            setMenu(null);
                          }}
                        >
                          {entry.label}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              <button className="vp__btn vp__btn--desktop" onClick={() => void togglePip()} aria-label="Picture in picture">
                <Icon name="pip" size={18} />
              </button>

              <button
                className="vp__btn"
                onClick={() => void toggleFullscreen()}
                aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              >
                <Icon name={fullscreen ? 'fullscreenExit' : 'fullscreen'} size={18} />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
