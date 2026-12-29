import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { Anime } from '../../api/types';
import { episodeCountLabel, formatLabel, pickTitle, progressPercent, scoreLabel } from '../../lib/format';
import { library, useLibrary } from '../../lib/library';
import { usePreferences } from '../../lib/preferences';
import { Icon } from '../ui/Icon';

export interface CardProgress {
  episode: number;
  position: number;
  duration: number;
}

interface Props {
  anime: Anime;
  rank?: number;
  progress?: CardProgress | null;
  eager?: boolean;
  to?: string;
  onRemove?: () => void;
  note?: string | null;
}

export function AnimeCard({
  anime,
  rank,
  progress,
  eager,
  to,
  onRemove,
  note,
}: Props) {
  const href = to ?? `/anime/${anime.id}`;
  const preferences = usePreferences();
  const state = useLibrary();
  const title = pickTitle(anime, preferences.titleLanguage);
  const watchlisted = Boolean(state.watchlist[String(anime.id)]);
  const favorite = Boolean(state.favorites[String(anime.id)]);
  const percent = progress ? progressPercent(progress.position, progress.duration) : 0;

  return (
    <article
      className="card"
      style={anime.coverColor ? ({ '--tint': anime.coverColor } as CSSProperties) : undefined}
    >
      <div
        className="card__media"
        style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
      >
        {anime.cover ? (
          <img
            className="card__img"
            src={anime.cover}
            alt=""
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            width={460}
            height={650}
          />
        ) : (
          <span className="poster-fallback" aria-hidden="true">
            ASH
          </span>
        )}
        <span className="card__veil" aria-hidden="true" />

        {typeof rank === 'number' && <span className="card__rank numeric">{String(rank).padStart(2, '0')}</span>}

        {anime.score ? (
          <span className="card__score numeric" title={`AniList score ${scoreLabel(anime.score)}`}>
            <Icon name="starFilled" size={11} />
            {scoreLabel(anime.score)}
          </span>
        ) : null}

        <span className="card__hover" aria-hidden="true">
          <span className="card__play">
            <Icon name="play" size={18} />
          </span>
        </span>

        <div className="card__quick">
          {onRemove ? (
            <button
              type="button"
              className="card__quick-btn"
              aria-label={`Remove ${title}`}
              title="Remove"
              onClick={(event) => {
                event.preventDefault();
                onRemove();
              }}
            >
              <Icon name="close" size={15} />
            </button>
          ) : null}
          <button
            type="button"
            className={`card__quick-btn${watchlisted ? ' is-on' : ''}`}
            aria-pressed={watchlisted}
            aria-label={watchlisted ? `Remove ${title} from watchlist` : `Add ${title} to watchlist`}
            title={watchlisted ? 'In watchlist' : 'Add to watchlist'}
            onClick={(event) => {
              event.preventDefault();
              library.toggleWatchlist(anime);
            }}
          >
            <Icon name={watchlisted ? 'bookmarkFilled' : 'bookmark'} size={15} />
          </button>
          <button
            type="button"
            className={`card__quick-btn${favorite ? ' is-on card__quick-btn--heart' : ''}`}
            aria-pressed={favorite}
            aria-label={favorite ? `Remove ${title} from favourites` : `Add ${title} to favourites`}
            title={favorite ? 'In favourites' : 'Add to favourites'}
            onClick={(event) => {
              event.preventDefault();
              library.toggleFavorite(anime);
            }}
          >
            <Icon name={favorite ? 'heartFilled' : 'heart'} size={15} />
          </button>
        </div>

        {progress ? (
          <span className="card__progress" aria-hidden="true">
            <span className="card__progress-fill" style={{ width: `${percent}%` }} />
          </span>
        ) : null}
      </div>

      <div className="card__body">
        <h3 className="card__title">
          <Link to={href} className="card__link">
            {title}
          </Link>
        </h3>
        <p className="card__meta">
          <span>{formatLabel(anime.format)}</span>
          <span className="meta-dot" aria-hidden="true" />
          <span className="numeric">{anime.seasonYear ?? anime.startDate?.year ?? 'TBA'}</span>
          <span className="meta-dot" aria-hidden="true" />
          <span>{episodeCountLabel(anime)}</span>
        </p>
        {note ? <p className="card__resume card__resume--note">{note}</p> : null}
        {progress ? (
          <p className="card__resume">
            {progress.episode > 0 ? `Episode ${progress.episode}` : 'Ready to start'}
            <span className="meta-dot" aria-hidden="true" />
            {percent > 0 ? `${Math.round(percent)}% watched` : 'Not started'}
          </p>
        ) : null}
      </div>
    </article>
  );
}
