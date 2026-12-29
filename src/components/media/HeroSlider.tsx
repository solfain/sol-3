import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { Anime } from '../../api/types';
import {
  episodeCountLabel,
  formatLabel,
  pickTitle,
  releaseLabel,
  scoreLabel,
  slugify,
  statusLabel,
} from '../../lib/format';
import { continueTarget, library, progressFor, useLibrary } from '../../lib/library';
import { usePreferences } from '../../lib/preferences';
import { usePageVisible } from '../../lib/hooks';
import { Icon } from '../ui/Icon';

interface Props {
  items: Anime[];
}

const SLIDE_MS = 9500;

export function HeroSlider({ items }: Props) {
  const slides = items.slice(0, 6);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<number | null>(null);
  const state = useLibrary();
  const preferences = usePreferences();
  const pageVisible = usePageVisible();

  const autoPlay = preferences.heroMotion && !preferences.reduceMotion && slides.length > 1;

  useEffect(() => {
    if (!autoPlay || paused || !pageVisible) return;
    timerRef.current = window.setTimeout(() => {
      setIndex((current) => (current + 1) % slides.length);
    }, SLIDE_MS);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [autoPlay, paused, pageVisible, index, slides.length]);

  useEffect(() => {
    if (index > slides.length - 1) setIndex(0);
  }, [index, slides.length]);

  const goTo = useCallback((next: number) => {
    setIndex(((next % slides.length) + slides.length) % slides.length);
  }, [slides.length]);

  if (!slides.length) return null;

  return (
    <section
      className="hero"
      style={slides[index]?.coverColor ? ({ '--tint': slides[index].coverColor } as CSSProperties) : undefined}
      aria-roledescription="carousel"
      aria-label="Featured anime"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className="hero__stage">
        {slides.map((anime, slideIndex) => {
          const active = slideIndex === index;
          const image = anime.banner ?? anime.cover;
          return (
            <div
              key={anime.id}
              className={`hero__slide${active ? ' is-active' : ''}`}
              aria-hidden={!active}
              role="group"
              aria-roledescription="slide"
              aria-label={`${slideIndex + 1} of ${slides.length}`}
            >
              <div className="hero__backdrop" style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}>
                {image ? (
                  <img
                    src={image}
                    alt=""
                    loading={slideIndex === 0 ? 'eager' : 'lazy'}
                    decoding="async"
                    fetchPriority={slideIndex === 0 ? 'high' : 'auto'}
                  />
                ) : null}
              </div>
              <div className="hero__scrims" aria-hidden="true" />
            </div>
          );
        })}
      </div>

      <div className="shell hero__shell">
        {slides.map((anime, slideIndex) => {
          const active = slideIndex === index;
          const progress = progressFor(state, anime.id);
          const target = continueTarget(anime, progress);
          const watchTo = `/watch/${anime.id}/${target.episode}`;
          const title = pickTitle(anime, preferences.titleLanguage);
          const watchlisted = Boolean(state.watchlist[String(anime.id)]);

          if (!active) return null;

          return (
            <div className="hero__content" key={anime.id}>
              <div className="hero__badge">
                <span className="hero__badge-dot" aria-hidden="true" />
                Featured today
              </div>

              <h1 className="hero__title">{title}</h1>

              <div className="hero__meta">
                {anime.score ? (
                  <span className="hero__score">
                    <Icon name="starFilled" size={13} />
                    <span className="numeric">{scoreLabel(anime.score)}</span>
                    <span className="hero__score-max">/10</span>
                  </span>
                ) : null}
                <span>{formatLabel(anime.format)}</span>
                <span className="meta-dot" aria-hidden="true" />
                <span>{releaseLabel(anime)}</span>
                <span className="meta-dot" aria-hidden="true" />
                <span>{episodeCountLabel(anime)}</span>
                {anime.status ? (
                  <span className={`hero__status${anime.status === 'RELEASING' ? ' is-airing' : ''}`}>
                    {statusLabel(anime.status)}
                  </span>
                ) : null}
              </div>

              {anime.genres.length > 0 ? (
                <div className="hero__genres">
                  {anime.genres.slice(0, 3).map((genre) => (
                    <Link key={genre} to={`/genres/${slugify(genre)}`} className="chip chip--hover">
                      {genre}
                    </Link>
                  ))}
                </div>
              ) : null}

              {anime.description ? (
                <p className="hero__synopsis">{anime.description}</p>
              ) : null}

              <div className="hero__actions">
                <Link to={watchTo} className="btn btn--primary btn--lg hero__play">
                  <Icon name="play" size={16} />
                  {target.resuming
                    ? `Continue · EP ${target.episode}`
                    : anime.format === 'MOVIE'
                      ? 'Watch film'
                      : target.episode > 1
                        ? `Play episode ${target.episode}`
                        : 'Play episode 1'}
                </Link>
                <Link to={`/anime/${anime.id}`} className="btn btn--ghost btn--lg">
                  <Icon name="info" size={16} />
                  More details
                </Link>
                <button
                  className={`btn btn--ghost btn--icon${watchlisted ? ' is-saved' : ''}`}
                  onClick={() => library.toggleWatchlist(anime)}
                  aria-pressed={watchlisted}
                  aria-label={watchlisted ? 'Remove from watchlist' : 'Add to watchlist'}
                  title={watchlisted ? 'In watchlist' : 'Add to watchlist'}
                >
                  <Icon name={watchlisted ? 'bookmarkFilled' : 'bookmark'} size={17} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="shell hero__footer">
        <div className="hero__indicators" role="tablist" aria-label="Featured anime slides">
          {slides.map((anime, slideIndex) => (
            <button
              key={anime.id}
              role="tab"
              aria-selected={slideIndex === index}
              aria-label={pickTitle(anime, preferences.titleLanguage)}
              className={`hero__indicator${slideIndex === index ? ' is-active' : ''}`}
              onClick={() => goTo(slideIndex)}
            >
              <span className="hero__indicator-bar">
                {slideIndex === index ? (
                  <span
                    key={index}
                    className={`hero__indicator-fill${autoPlay && !paused ? ' is-running' : ''}`}
                    style={{ animationDuration: `${SLIDE_MS}ms` }}
                  />
                ) : null}
              </span>
              <span className="hero__indicator-label numeric">
                {String(slideIndex + 1).padStart(2, '0')}
              </span>
            </button>
          ))}
        </div>

        <div className="hero__arrows">
          <button className="hero__arrow" onClick={() => goTo(index - 1)} aria-label="Previous featured anime">
            <Icon name="chevronLeft" size={18} />
          </button>
          <button className="hero__arrow" onClick={() => goTo(index + 1)} aria-label="Next featured anime">
            <Icon name="chevronRight" size={18} />
          </button>
        </div>
      </div>
    </section>
  );
}
