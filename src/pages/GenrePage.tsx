import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getGenreArt, getGenres } from '../api/anime';
import { Catalog } from '../components/catalog/Catalog';
import { EmptyState } from '../components/ui/States';
import { Icon } from '../components/ui/Icon';
import { useApi } from '../lib/useApi';
import { GENRE_BLURBS } from '../lib/genreCopy';
import { genreTint } from '../lib/genreTint';
import { slugify } from '../lib/format';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function GenrePage() {
  const { genre: slug = '' } = useParams();
  const genres = useApi(getGenres, []);
  const art = useApi(getGenreArt, []);

  const name = genres.data?.find((genre) => slugify(genre) === slug) ?? null;

  useDocumentTitle(name ? `${name} anime` : 'Genre');

  const artwork = useMemo(() => {
    if (!name) return null;
    const entry = art.data?.find((item) => item.genre === name);
    return entry?.banner ?? entry?.image ?? null;
  }, [art.data, name]);

  const siblings = useMemo(
    () => (genres.data ?? []).filter((genre) => genre !== name).slice(0, 9),
    [genres.data, name],
  );

  if (genres.data && !name) {
    return (
      <div className="page page--pushed">
        <div className="shell">
          <EmptyState
            icon="grid"
            title="That genre does not exist"
            message="AniList does not list a genre by that name. Try the full genre index."
            action={
              <Link to="/genres" className="btn btn--ghost btn--sm">
                All genres <Icon name="arrowRight" size={15} />
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className={`page genre-page${artwork ? ' has-art' : ''}`}>
      <header className="genre-head" style={{ '--tint': genreTint(name) } as CSSProperties}>
        {artwork ? (
          <div className="genre-head__backdrop">
            <img src={artwork} alt="" loading="eager" decoding="async" />
          </div>
        ) : null}
        <div className="genre-head__scrim" aria-hidden="true" />
        <div className="shell genre-head__inner">
          <Link to="/genres" className="genre-head__back">
            <Icon name="chevronLeft" size={15} /> All genres
          </Link>
          <h1 className="genre-head__title">{name ?? 'Genre'}</h1>
          <p className="genre-head__blurb">
            {name ? GENRE_BLURBS[name] ?? 'Explore the catalogue by genre.' : 'Loading genre…'}
          </p>
          <div className="genre-head__siblings">
            {siblings.map((genre) => (
              <Link key={genre} to={`/genres/${slugify(genre)}`} className="chip chip--hover">
                {genre}
              </Link>
            ))}
          </div>
        </div>
      </header>

      <div className="shell">
        {name ? (
          <Catalog fixedGenre={name} defaultSort="popularity" />
        ) : (
          <div className="media-grid" aria-hidden="true">
            {Array.from({ length: 12 }).map((_, index) => (
              <div key={index} className="card card--skeleton">
                <div className="card__media skeleton" />
                <div className="card__body">
                  <span className="skeleton skeleton--line" style={{ width: '70%' }} />
                  <span className="skeleton skeleton--line" style={{ width: '40%' }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
