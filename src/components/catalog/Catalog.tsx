import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FORMAT_OPTIONS,
  SORT_OPTIONS,
  STATUS_OPTIONS,
  currentSeason,
  getCatalog,
} from '../../api/anime';
import type { MediaSeason, SortKey } from '../../api/types';
import { AnimeCard } from '../media/AnimeCard';
import { MediaGrid } from '../media/MediaGrid';
import { Pagination } from '../ui/Pagination';
import { EmptyState, ErrorState } from '../ui/States';
import { GridSkeleton } from '../ui/Skeletons';
import { Select } from '../ui/Controls';
import { Icon } from '../ui/Icon';
import { useApi } from '../../lib/useApi';
import { compactNumber, seasonLabel } from '../../lib/format';

interface Props {
  /** Genre locked by the route (e.g. /genres/action). */
  fixedGenre?: string;
  defaultSort?: SortKey;
  defaultStatus?: string;
  showGenreFilter?: boolean;
  showSearch?: boolean;
  ranked?: boolean;
  perPage?: number;
  emptyMessage?: string;
}

const YEARS_BACK = 10;

function seasonOptions() {
  const now = currentSeason();
  const options: { value: string; label: string }[] = [{ value: '', label: 'Any season' }];
  const order: MediaSeason[] = ['WINTER', 'SPRING', 'SUMMER', 'FALL'];
  let { season, year } = now;
  for (let step = 0; step < YEARS_BACK * 4; step += 1) {
    options.push({
      value: `${year}-${season.toLowerCase()}`,
      label: seasonLabel(season, year),
    });
    const index = order.indexOf(season);
    if (index === 0) {
      season = 'FALL';
      year -= 1;
    } else {
      season = order[index - 1];
    }
  }
  return options;
}

export function Catalog({
  fixedGenre,
  defaultSort = 'popularity',
  defaultStatus,
  showGenreFilter = false,
  ranked = false,
  perPage = 30,
  emptyMessage = 'Nothing matched these filters. Try widening the season, format or genre.',
}: Props) {
  const [params, setParams] = useSearchParams();

  const page = Math.max(1, Number(params.get('page')) || 1);
  const sort = (params.get('sort') as SortKey) || defaultSort;
  const format = params.get('format') ?? '';
  const status = params.get('status') ?? defaultStatus ?? '';
  const rawSeason = params.get('season') ?? '';
  const rawYear = params.get('year') ?? '';
  /** Accepts `season=2026-fall`, and the friendlier `season=fall&year=2026`. */
  const seasonValue = rawSeason.includes('-')
    ? rawSeason
    : rawSeason
      ? `${rawYear || currentSeason().year}-${rawSeason.toLowerCase()}`
      : '';
  const genre = fixedGenre ?? params.get('genre') ?? '';
  const search = params.get('q')?.trim() ?? '';

  const seasonParts = seasonValue ? seasonValue.split('-') : [];
  const season = seasonParts[1] ? (seasonParts[1].toUpperCase() as MediaSeason) : null;
  const seasonYear = seasonParts[0] ? Number(seasonParts[0]) : null;

  const query = useApi(
    () =>
      getCatalog({
        page,
        perPage,
        sort,
        search: search || undefined,
        genre: genre || undefined,
        format: format || undefined,
        status: status || undefined,
        season,
        seasonYear: seasonYear && Number.isFinite(seasonYear) ? seasonYear : null,
      }),
    [page, perPage, sort, search, genre, format, status, seasonValue],
    { keepPrevious: true },
  );

  const update = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(params);
      for (const [key, value] of Object.entries(patch)) {
        if (!value) next.delete(key);
        else next.set(key, value);
      }
      if (!('page' in patch)) next.delete('page');
      setParams(next, { replace: true });
    },
    [params, setParams],
  );

  const seasons = useMemo(seasonOptions, []);
  const activeFilters =
    Boolean(format) || Boolean(status) || Boolean(seasonValue) || Boolean(genre) || sort !== defaultSort;

  const items = query.data?.items ?? [];
  const total = query.data?.pageInfo.total ?? 0;
  const lastPage = Math.min(query.data?.pageInfo.lastPage ?? 1, 100);
  const offset = (page - 1) * perPage;

  return (
    <section className="catalog">
      <div className="catalog__bar">
        <div className="catalog__filters">
          {showGenreFilter ? (
            <Select
              label="Genre"
              value={genre}
              onChange={(value) => update({ genre: value || null })}
              options={[
                { value: '', label: 'All genres' },
                ...['Action', 'Adventure', 'Comedy', 'Drama', 'Fantasy', 'Sci-Fi', 'Romance', 'Slice of Life', 'Supernatural', 'Mystery', 'Psychological', 'Thriller', 'Sports', 'Music', 'Mecha', 'Horror'].map(
                  (entry) => ({ value: entry, label: entry }),
                ),
              ]}
              className="select--genre"
            />
          ) : null}

          <Select
            label="Sort by"
            value={sort}
            onChange={(value) => update({ sort: value })}
            options={SORT_OPTIONS.map((option) => ({ value: option.key, label: option.label }))}
          />

          <Select
            label="Season"
            value={seasonValue}
            onChange={(value) => update({ season: value || null })}
            options={seasons}
          />

          <Select
            label="Format"
            value={format}
            onChange={(value) => update({ format: value || null })}
            options={[{ value: '', label: 'All formats' }, ...FORMAT_OPTIONS]}
          />

          <Select
            label="Status"
            value={status}
            onChange={(value) => update({ status: value || null })}
            options={[{ value: '', label: 'Any status' }, ...STATUS_OPTIONS]}
          />

          {activeFilters ? (
            <button
              className="catalog__clear"
              onClick={() =>
                setParams((previous) => {
                  const next = new URLSearchParams(previous);
                  ['sort', 'format', 'status', 'season', 'genre', 'page'].forEach((key) =>
                    next.delete(key),
                  );
                  return next;
                }, { replace: true })
              }
            >
              <Icon name="close" size={13} /> Reset
            </button>
          ) : null}
        </div>

        <div className="catalog__count">
          {query.data ? (
            <>
              <strong className="numeric">{compactNumber(total) ?? '0'}</strong>
              <span> titles</span>
            </>
          ) : query.loading ? (
            <span>Loading…</span>
          ) : null}
        </div>
      </div>

      {query.error ? (
        <ErrorState
          error={query.error}
          title="The catalogue did not load"
          onRetry={query.refetch}
        />
      ) : null}

      {!query.error && query.loading && !query.data ? <GridSkeleton count={perPage > 24 ? 18 : 12} /> : null}

      {!query.error && items.length > 0 ? (
        <>
          <MediaGrid className={query.loading ? 'is-refreshing' : undefined}>
            {items.map((anime, index) => (
              <AnimeCard
                key={anime.id}
                anime={anime}
                rank={ranked ? offset + index + 1 : undefined}
                eager={index < 6}
              />
            ))}
          </MediaGrid>

          <Pagination
            page={page}
            lastPage={lastPage}
            onChange={(next) => {
              update({ page: String(next) });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </>
      ) : null}

      {!query.error && query.data && items.length === 0 ? (
        <EmptyState
          icon="filter"
          title="No results found"
          message={emptyMessage}
          action={
            activeFilters ? (
              <button
                className="btn btn--ghost btn--sm"
                onClick={() =>
                  setParams((previous) => {
                    const next = new URLSearchParams(previous);
                    ['sort', 'format', 'status', 'season', 'genre', 'page'].forEach((key) =>
                      next.delete(key),
                    );
                    return next;
                  }, { replace: true })
                }
              >
                Reset filters
              </button>
            ) : (
              <button className="btn btn--ghost btn--sm" onClick={query.refetch}>
                Refresh
              </button>
            )
          }
        />
      ) : null}
    </section>
  );
}
