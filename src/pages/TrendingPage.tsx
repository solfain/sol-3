import { Catalog } from '../components/catalog/Catalog';
import { PageHeader } from '../components/layout/PageHeader';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function TrendingPage() {
  useDocumentTitle('Trending');
  return (
    <div className="page">
      <PageHeader
        eyebrow="Right now"
        title="Trending on AniList"
        description="Ranked by the community's live activity. Updated continuously, so this list never really settles."
      />
      <div className="shell">
        <Catalog defaultSort="trending" ranked />
      </div>
    </div>
  );
}
