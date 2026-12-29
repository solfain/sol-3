import { Catalog } from '../components/catalog/Catalog';
import { PageHeader } from '../components/layout/PageHeader';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function ExplorePage() {
  useDocumentTitle('Explore');
  return (
    <div className="page">
      <PageHeader
        eyebrow="The catalogue"
        title="Explore every story"
        description="Filter the full AniList anime catalogue by genre, season, format and status. Sorted exactly how you like it."
      />
      <div className="shell">
        <Catalog showGenreFilter defaultSort="popularity" />
      </div>
    </div>
  );
}
