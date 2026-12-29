import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { suggestAnime } from '../../api/anime';
import { pickTitle } from '../../lib/format';
import { useApi, useDebouncedValue } from '../../lib/useApi';
import { useEscapeKey, useLockBodyScroll } from '../../lib/hooks';
import { library, useLibrary } from '../../lib/library';
import { usePreferences } from '../../lib/preferences';
import { Icon } from '../ui/Icon';
import { Spinner } from '../ui/Spinner';

interface Props {
  open: boolean;
  onClose: () => void;
}

const QUICK_GENRES = ['Action', 'Fantasy', 'Romance', 'Sci-Fi', 'Slice of Life', 'Thriller'];

export function SearchOverlay({ open, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const debounced = useDebouncedValue(query.trim(), 260);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const state = useLibrary();
  const prefs = usePreferences();

  const { data, loading, error } = useApi(
    () => suggestAnime(debounced),
    [debounced],
    { enabled: debounced.length >= 2 },
  );

  const results = data ?? [];

  useLockBodyScroll(open);
  useEscapeKey(open, onClose);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActive(-1);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    setActive(-1);
  }, [debounced]);

  if (!open) return null;

  const submit = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    library.rememberSearch(clean);
    navigate(`/search?q=${encodeURIComponent(clean)}`);
    onClose();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => Math.min(results.length - 1, index + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => Math.max(-1, index - 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = results[active];
      if (target) {
        library.rememberSearch(query);
        navigate(`/anime/${target.id}`);
        onClose();
      } else {
        submit(query);
      }
    }
  };

  return (
    <div className="search-overlay" role="dialog" aria-modal="true" aria-label="Search anime">
      <button className="search-overlay__scrim" aria-label="Close search" onClick={onClose} />
      <div className="search-panel">
        <div className="search-panel__field">
          <Icon name="search" size={20} className="search-panel__icon" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search anime, films, OVAs…"
            aria-label="Search anime"
            autoComplete="off"
            spellCheck={false}
          />
          {loading && <Spinner size={16} />}
          <button className="search-panel__dismiss" onClick={onClose} aria-label="Close search">
            <Icon name="close" size={16} />
          </button>
        </div>

        <div className="search-panel__body">
          {debounced.length < 2 && (
            <div className="search-hints">
              {state.recentSearches.length > 0 && (
                <section>
                  <div className="search-hints__head">
                    <span className="eyebrow">Recent</span>
                    <button className="link-quiet" onClick={() => library.clearSearches()}>
                      Clear
                    </button>
                  </div>
                  <ul className="search-recents">
                    {state.recentSearches.map((term) => (
                      <li key={term}>
                        <div className="search-recent">
                          <button className="search-recent__go" onClick={() => submit(term)}>
                            <Icon name="clock" size={16} />
                            <span>{term}</span>
                          </button>
                          <button
                            className="search-recent__x"
                            aria-label={`Remove ${term} from recent searches`}
                            onClick={() => library.forgetSearch(term)}
                          >
                            <Icon name="close" size={13} />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <section>
                <div className="search-hints__head">
                  <span className="eyebrow">Browse by genre</span>
                </div>
                <div className="search-genres">
                  {QUICK_GENRES.map((genre) => (
                    <Link
                      key={genre}
                      to={`/genres/${genre.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                      className="chip chip--hover"
                      onClick={onClose}
                    >
                      {genre}
                    </Link>
                  ))}
                </div>
              </section>
              <p className="search-hints__note">
                Search is powered by AniList. Try a Japanese title, an English name, or a studio.
              </p>
            </div>
          )}

          {debounced.length >= 2 && (
            <>
              {error ? (
                <div className="search-empty">
                  <Icon name="alert" size={22} />
                  <p>Search is unavailable right now. Check your connection and try again.</p>
                </div>
              ) : null}

              {!error && loading && results.length === 0 && (
                <ul className="search-results">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <li key={index} className="search-result search-result--skeleton">
                      <span className="skeleton search-result__poster" />
                      <span className="search-result__text">
                        <span className="skeleton skeleton--line" style={{ width: '55%' }} />
                        <span className="skeleton skeleton--line" style={{ width: '30%' }} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {!error && !loading && results.length === 0 && (
                <div className="search-empty">
                  <Icon name="search" size={22} />
                  <p>
                    Nothing matched “{debounced}”. Try a different spelling or a shorter phrase.
                  </p>
                </div>
              )}

              {results.length > 0 && (
                <ul className="search-results">
                  {results.map((anime, index) => (
                    <li key={anime.id}>
                      <Link
                        to={`/anime/${anime.id}`}
                        className={`search-result${active === index ? ' is-active' : ''}`}
                        onMouseEnter={() => setActive(index)}
                        onClick={onClose}
                      >
                        <span className="search-result__poster">
                          {anime.cover ? (
                            <img src={anime.cover} alt="" loading="lazy" />
                          ) : (
                            <span className="poster-fallback" />
                          )}
                        </span>
                        <span className="search-result__text">
                          <span className="search-result__title">{pickTitle(anime, prefs.titleLanguage)}</span>
                          <span className="search-result__meta">
                            {[anime.format, anime.seasonYear, anime.episodes ? `${anime.episodes} eps` : null]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        </span>
                        {anime.score ? (
                          <span className="search-result__score">
                            <Icon name="starFilled" size={12} />
                            {(anime.score / 10).toFixed(1)}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}

              <button className="search-panel__all" onClick={() => submit(query)}>
                <span>
                  See all results for <strong>“{debounced}”</strong>
                </span>
                <Icon name="arrowRight" size={17} />
              </button>
            </>
          )}
        </div>

        <div className="search-panel__foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> navigate
          </span>
          <span>
            <kbd>↵</kbd> open
          </span>
          <span>
            <kbd>esc</kbd> close
          </span>
        </div>
      </div>
    </div>
  );
}
