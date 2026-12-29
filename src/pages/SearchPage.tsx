import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Catalog } from '../components/catalog/Catalog';
import { PageHeader } from '../components/layout/PageHeader';
import { GenreStrip } from '../components/media/GenreStrip';
import { EmptyState } from '../components/ui/States';
import { Icon } from '../components/ui/Icon';
import { library, useLibrary } from '../lib/library';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const [value, setValue] = useState(query);
  const inputRef = useRef<HTMLInputElement>(null);
  const state = useLibrary();

  useDocumentTitle(query ? `Search · ${query}` : 'Search');

  useEffect(() => {
    setValue(query);
  }, [query]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const submit = (term: string) => {
    const clean = term.trim();
    const next = new URLSearchParams(params);
    if (clean) {
      next.set('q', clean);
      library.rememberSearch(clean);
    } else {
      next.delete('q');
    }
    next.delete('page');
    setParams(next);
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Search"
        title={query ? `Results for “${query}”` : 'Find your next world'}
        description={
          query
            ? 'Filter the matches below, or refine your phrase.'
            : 'Search by title, alternate title, or romaji. ASH reads straight from AniList.'
        }
      >
        <form
          className="search-page__form"
          onSubmit={(event) => {
            event.preventDefault();
            submit(value);
          }}
          role="search"
        >
          <Icon name="search" size={19} className="search-page__icon" />
          <input
            ref={inputRef}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="e.g. Frieren, Cowboy Bebop, Monogatari…"
            aria-label="Search anime"
            autoComplete="off"
          />
          {value ? (
            <button
              type="button"
              className="search-page__clear"
              onClick={() => {
                setValue('');
                submit('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
            >
              <Icon name="close" size={15} />
            </button>
          ) : null}
          <button type="submit" className="btn btn--primary btn--sm">
            Search
          </button>
        </form>

        {state.recentSearches.length > 0 ? (
          <div className="search-page__recent">
            <span className="eyebrow eyebrow--plain">Recent</span>
            {state.recentSearches.map((term) => (
              <button key={term} className="chip chip--hover" onClick={() => submit(term)}>
                {term}
              </button>
            ))}
            <button className="link-quiet" onClick={() => library.clearSearches()}>
              Clear
            </button>
          </div>
        ) : null}
      </PageHeader>

      <div className="shell">
        {query ? (
          <Catalog
            emptyMessage={`Nothing on AniList matched “${query}”. Check the spelling, or try the Japanese title.`}
          />
        ) : (
          <div className="search-idle">
            <EmptyState
              icon="search"
              title="Start with a title, or wander"
              message="Instant suggestions appear as you type. Or jump into a genre and see where it takes you."
              action={
                <Link to="/explore" className="btn btn--ghost btn--sm">
                  Explore all anime <Icon name="arrowRight" size={15} />
                </Link>
              }
            />
            <div className="search-idle__genres">
              <span className="eyebrow">Popular genres</span>
              <GenreStrip limit={10} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
