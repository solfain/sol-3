import { getAiringNow } from '../api/anime';
import { Catalog } from '../components/catalog/Catalog';
import { PageHeader } from '../components/layout/PageHeader';
import { AnimeCard } from '../components/media/AnimeCard';
import { CardRow } from '../components/media/CardRow';
import { SectionHeader } from '../components/media/SectionHeader';
import { RowSkeleton } from '../components/ui/Skeletons';
import { useApi } from '../lib/useApi';
import { countdownLabel } from '../lib/format';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function LatestPage() {
  useDocumentTitle('Latest');
  const airing = useApi(getAiringNow, []);

  const onAir = (airing.data ?? []).filter((anime) => Boolean(anime.nextEpisode));

  return (
    <div className="page">
      <PageHeader
        eyebrow="Fresh episodes"
        title="Latest updates"
        description="Everything that changed in the database most recently — new episodes, new art, new seasons — plus what is landing next on air."
      />

      {airing.data && onAir.length > 0 ? (
        <section className="section">
          <SectionHeader
            eyebrow="On air right now"
            title="Next episodes"
            description="Real airing times from AniList, sorted by how soon the next episode drops."
          />
          <CardRow ariaLabel="Currently airing anime">
            {[...onAir]
              .sort((a, b) => (a.nextEpisode?.airingAt ?? 0) - (b.nextEpisode?.airingAt ?? 0))
              .slice(0, 14)
              .map((anime) => (
                <AnimeCard
                  key={anime.id}
                  anime={anime}
                  note={`EP ${anime.nextEpisode?.episode} · in ${countdownLabel(anime.nextEpisode?.timeUntilAiring ?? 0)}`}
                />
              ))}
          </CardRow>
        </section>
      ) : airing.loading ? (
        <RowSkeleton count={7} />
      ) : null}

      <div className="shell">
        <Catalog defaultSort="updated" />
      </div>
    </div>
  );
}
