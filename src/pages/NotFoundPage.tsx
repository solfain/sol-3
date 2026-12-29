import { Link } from 'react-router-dom';
import { getCatalog } from '../api/anime';
import { AnimeCard } from '../components/media/AnimeCard';
import { CardRow } from '../components/media/CardRow';
import { Icon } from '../components/ui/Icon';
import { useApi } from '../lib/useApi';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function NotFoundPage() {
  useDocumentTitle('Page not found');
  const trending = useApi(() => getCatalog({ sort: 'trending', perPage: 8 }), []);

  return (
    <div className="page not-found">
      <div className="shell not-found__inner">
        <span className="not-found__code" aria-hidden="true">
          404
        </span>
        <span className="eyebrow">Lost signal</span>
        <h1 className="not-found__title">This page drifted out of frame.</h1>
        <p className="not-found__text">
          The link may be old, mistyped, or the title was removed. The catalogue is still right here
          though — and this season is very good.
        </p>
        <div className="not-found__actions">
          <Link to="/" className="btn btn--primary">
            <Icon name="home" size={16} /> Back home
          </Link>
          <Link to="/explore" className="btn btn--ghost">
            <Icon name="compass" size={16} /> Explore catalogue
          </Link>
          <Link to="/search" className="btn btn--quiet">
            <Icon name="search" size={16} /> Search instead
          </Link>
        </div>

        {trending.data && trending.data.items.length > 0 ? (
          <section className="section not-found__trending">
            <div className="section-head">
              <div className="section-head__text">
                <span className="eyebrow">While you are here</span>
                <h2 className="section-head__title">Trending right now</h2>
              </div>
              <Link to="/trending" className="section-head__action">
                All trending <Icon name="arrowRight" size={15} />
              </Link>
            </div>
            <CardRow ariaLabel="Trending anime">
              {trending.data.items.map((anime) => (
                <AnimeCard key={anime.id} anime={anime} />
              ))}
            </CardRow>
          </section>
        ) : null}
      </div>
    </div>
  );
}
