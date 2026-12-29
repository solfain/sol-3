import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { getGenreArt, getGenres } from '../api/anime';
import { PageHeader } from '../components/layout/PageHeader';
import { ErrorState } from '../components/ui/States';
import { Icon } from '../components/ui/Icon';
import { useApi } from '../lib/useApi';
import { GENRE_BLURBS } from '../lib/genreCopy';
import { genreTint } from '../lib/genreTint';
import { slugify } from '../lib/format';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function GenresPage() {
  useDocumentTitle('Genres');
  const genres = useApi(getGenres, []);
  const art = useApi(getGenreArt, []);

  const artMap = useMemo(() => {
    const map = new Map<string, string>();
    art.data?.forEach((entry) => {
      const image = entry.banner ?? entry.image;
      if (image) map.set(entry.genre, image);
    });
    return map;
  }, [art.data]);

  return (
    <div className="page">
      <PageHeader
        eyebrow="Browse"
        title="Every genre, one doorway each"
        description="Pick a mood. ASH keeps the catalogue honest — the artwork below is pulled from real, popular series in each genre."
      />

      <div className="shell">
        {genres.error ? (
          <ErrorState error={genres.error} title="Genres could not load" onRetry={genres.refetch} />
        ) : null}

        {!genres.error && !genres.data ? (
          <div className="genre-grid" aria-hidden="true">
            {Array.from({ length: 12 }).map((_, index) => (
              <div key={index} className="genre-tile genre-tile--skeleton skeleton" />
            ))}
          </div>
        ) : null}

        {genres.data ? (
          <div className="genre-grid">
            {genres.data.map((genre, index) => {
              const image = artMap.get(genre);
              return (
                <Link
                  key={genre}
                  to={`/genres/${slugify(genre)}`}
                  className={`genre-tile${image ? ' has-art' : ''}`}
                  style={
                    {
                      animationDelay: `${Math.min(index, 12) * 30}ms`,
                      '--tint': genreTint(genre),
                    } as CSSProperties
                  }
                >
                  {image ? (
                    <img src={image} alt="" loading="lazy" decoding="async" className="genre-tile__img" />
                  ) : null}
                  <span className="genre-tile__shade" aria-hidden="true" />
                  <span className="genre-tile__body">
                    <span className="genre-tile__index numeric">{String(index + 1).padStart(2, '0')}</span>
                    <span className="genre-tile__name">{genre}</span>
                    <span className="genre-tile__blurb">
                      {GENRE_BLURBS[genre] ?? 'Explore the catalogue by genre.'}
                    </span>
                    <span className="genre-tile__cta">
                      Browse <Icon name="arrowRight" size={14} />
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}
