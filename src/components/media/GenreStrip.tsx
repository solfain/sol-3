import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { GENRE_ORDER } from '../../api/anime';
import { slugify } from '../../lib/format';
import { genreTint } from '../../lib/genreTint';
import { Icon } from '../ui/Icon';

function items(limit: number) {
  return (
    <>
      {GENRE_ORDER.slice(0, limit).map((genre) => (
        <Link
          key={genre}
          to={`/genres/${slugify(genre)}`}
          className="genre-strip__item"
          style={{ '--tint': genreTint(genre) } as CSSProperties}
        >
          <span>{genre}</span>
          <Icon name="arrowUpRight" size={14} />
        </Link>
      ))}
      <Link to="/genres" className="genre-strip__item genre-strip__item--all">
        <span>All genres</span>
        <Icon name="arrowRight" size={14} />
      </Link>
    </>
  );
}

export function GenreStrip({ limit = 12, marquee = false }: { limit?: number; marquee?: boolean }) {
  if (!marquee) {
    return <div className="genre-strip">{items(limit)}</div>;
  }

  return (
    <div className="genre-marquee">
      <div className="genre-marquee__track">
        <div className="genre-strip genre-strip--run">{items(limit)}</div>
        <div className="genre-strip genre-strip--run" aria-hidden="true">
          {items(limit)}
        </div>
      </div>
    </div>
  );
}
