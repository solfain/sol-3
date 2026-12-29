import { Link } from 'react-router-dom';
import { getCatalog } from '../api/anime';
import { AnimeCard } from '../components/media/AnimeCard';
import { CardRow } from '../components/media/CardRow';
import { Icon } from '../components/ui/Icon';
import { useApi } from '../lib/useApi';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import { SectionHeader } from '../components/media/SectionHeader';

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
        <SectionHeader
          index="01"
          eyebrow="While you are here"
          title="Trending right now"
          action={{ label: 'Explore catalogue', to: '/explore' }}
        />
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
