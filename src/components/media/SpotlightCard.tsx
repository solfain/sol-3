import { Link } from 'react-router-dom';
import type { CSSProperties } from 'react';
import type { Anime } from '../../api/types';
import { formatLabel, pickTitle, scoreLabel, releaseLabel } from '../../lib/format';
import { usePreferences } from '../../lib/preferences';

export function SpotlightCard({ anime, rank }: { anime: Anime; rank?: number }) {
  const preferences = usePreferences();
  return (
    <Link
      to={`/anime/${anime.id}`}
      className="spotlight"
      style={anime.coverColor ? ({ '--tint': anime.coverColor } as CSSProperties) : undefined}
    >
      <div className="spotlight__media" style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}>
        {anime.banner || anime.cover ? (
          <img
            src={anime.banner ?? anime.cover ?? ''}
            alt=""
            loading="lazy"
            decoding="async"
          />
        ) : null}
        <span className="spotlight__shade" aria-hidden="true" />
        {typeof rank === 'number' ? (
          <span className="spotlight__rank numeric">{String(rank).padStart(2, '0')}</span>
        ) : null}
        {anime.score ? (
          <span className="spotlight__score numeric">
            <span className="spotlight__score-dot" aria-hidden="true" />
            {scoreLabel(anime.score)}
          </span>
        ) : null}
      </div>
      <div className="spotlight__body">
        <span className="spotlight__meta">
          {formatLabel(anime.format)}
          <span className="meta-dot" aria-hidden="true" />
          {releaseLabel(anime)}
        </span>
        <h3 className="spotlight__title">{pickTitle(anime, preferences.titleLanguage)}</h3>
        <span className="spotlight__genres">{anime.genres.slice(0, 2).join(' · ')}</span>
      </div>
    </Link>
  );
}
