import { Link, useSearchParams } from 'react-router-dom';
import { AnimeCard } from '../components/media/AnimeCard';
import { MediaGrid } from '../components/media/MediaGrid';
import { PageHeader } from '../components/layout/PageHeader';
import { EmptyState } from '../components/ui/States';
import { Icon } from '../components/ui/Icon';
import { ClearAction } from '../components/ui/ClearAction';
import {
  fromStoredAnime,
  library,
  selectContinueWatching,
  selectFavorites,
  selectHistory,
  selectWatchlist,
  useLibrary,
} from '../lib/library';
import { pickTitle, relativeTime } from '../lib/format';
import { usePreferences } from '../lib/preferences';
import { useDocumentTitle } from '../lib/useDocumentTitle';

type TabKey = 'continue' | 'watchlist' | 'favorites' | 'history';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'continue', label: 'Continue watching' },
  { key: 'watchlist', label: 'Watchlist' },
  { key: 'favorites', label: 'Favourites' },
  { key: 'history', label: 'History' },
];

export function LibraryPage() {
  useDocumentTitle('My library');
  const [params, setParams] = useSearchParams();
  const state = useLibrary();
  const preferences = usePreferences();

  const continueItems = selectContinueWatching(state);
  const watchlist = selectWatchlist(state);
  const favorites = selectFavorites(state);
  const history = selectHistory(state);

  const counts: Record<TabKey, number> = {
    continue: continueItems.length,
    watchlist: watchlist.length,
    favorites: favorites.length,
    history: history.length,
  };

  const requested = params.get('tab') as TabKey | null;
  const tab: TabKey = requested && TABS.some((entry) => entry.key === requested) ? requested : 'continue';

  const setTab = (next: TabKey) => {
    const updated = new URLSearchParams(params);
    if (next === 'continue') updated.delete('tab');
    else updated.set('tab', next);
    setParams(updated, { replace: true });
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Your space"
        title="My library"
        description="Everything you save and watch stays in this browser. No account, no server, no one else reading it."
        aside={
          <Link to="/settings" className="btn btn--ghost btn--sm">
            <Icon name="sliders" size={15} /> Preferences
          </Link>
        }
      />

      <div className="shell">
        <div className="library-tabs" role="tablist" aria-label="Library sections">
          {TABS.map((entry) => (
            <button
              key={entry.key}
              role="tab"
              aria-selected={tab === entry.key}
              className={`library-tab${tab === entry.key ? ' is-active' : ''}`}
              onClick={() => setTab(entry.key)}
            >
              {entry.label}
              <span className="library-tab__count numeric">{counts[entry.key]}</span>
            </button>
          ))}
        </div>

        {tab === 'continue' ? (
          continueItems.length ? (
            <section className="library-section">
              <div className="library-section__head">
                <p className="library-section__hint">
                  Sorted by the last thing you watched. Progress is saved every few seconds while a
                  AniFlow episode plays.
                </p>
                <ClearAction
                  label="Clear progress"
                  onConfirm={() => {
                    library.clearProgress();
                  }}
                />
              </div>
              <MediaGrid>
                {continueItems.map((entry) => (
                  <AnimeCard
                    key={entry.anime.id}
                    anime={fromStoredAnime(entry.anime)}
                    to={`/watch/${entry.anime.id}/${entry.episode}`}
                    progress={{ episode: entry.episode, position: entry.position, duration: entry.duration }}
                    onRemove={() => library.removeProgress(entry.anime.id)}
                  />
                ))}
              </MediaGrid>
            </section>
          ) : (
            <EmptyState
              icon="play"
              title="Nothing in progress"
              message="Open any episode and ASH will start tracking your place automatically."
              action={
                <Link to="/explore" className="btn btn--primary btn--sm">
                  Find something to watch <Icon name="arrowRight" size={15} />
                </Link>
              }
            />
          )
        ) : null}

        {tab === 'watchlist' ? (
          watchlist.length ? (
            <section className="library-section">
              <div className="library-section__head">
                <p className="library-section__hint">
                  {watchlist.length} title{watchlist.length === 1 ? '' : 's'} saved for later.
                </p>
              </div>
              <MediaGrid>
                {watchlist.map((entry) => (
                  <AnimeCard
                    key={entry.anime.id}
                    anime={fromStoredAnime(entry.anime)}
                    onRemove={() => library.toggleWatchlist(fromStoredAnime(entry.anime))}
                  />
                ))}
              </MediaGrid>
            </section>
          ) : (
            <EmptyState
              icon="bookmark"
              title="Your watchlist is empty"
              message="Tap the bookmark on any poster and it will wait for you here."
              action={
                <Link to="/trending" className="btn btn--primary btn--sm">
                  Browse trending <Icon name="arrowRight" size={15} />
                </Link>
              }
            />
          )
        ) : null}

        {tab === 'favorites' ? (
          favorites.length ? (
            <section className="library-section">
              <MediaGrid>
                {favorites.map((entry) => (
                  <AnimeCard
                    key={entry.anime.id}
                    anime={fromStoredAnime(entry.anime)}
                    onRemove={() => library.toggleFavorite(fromStoredAnime(entry.anime))}
                  />
                ))}
              </MediaGrid>
            </section>
          ) : (
            <EmptyState
              icon="heart"
              title="No favourites yet"
              message="Favourites are for the ones you would defend in an argument. Mark a few."
              action={
                <Link to="/explore" className="btn btn--primary btn--sm">
                  Explore catalogue <Icon name="arrowRight" size={15} />
                </Link>
              }
            />
          )
        ) : null}

        {tab === 'history' ? (
          history.length ? (
            <section className="library-section">
              <div className="library-section__head">
                <p className="library-section__hint">
                  The last {history.length} episodes you opened, newest first.
                </p>
                <ClearAction label="Clear history" onConfirm={() => library.clearHistory()} />
              </div>
              <ul className="history-list">
                {history.map((entry) => (
                  <li key={`${entry.anime.id}-${entry.episode}-${entry.at}`} className="history-row">
                    <Link to={`/anime/${entry.anime.id}`} className="history-row__art">
                      {entry.anime.cover ? (
                        <img src={entry.anime.cover} alt="" loading="lazy" />
                      ) : (
                        <span className="poster-fallback">ASH</span>
                      )}
                    </Link>
                    <div className="history-row__text">
                      <Link to={`/anime/${entry.anime.id}`} className="history-row__title">
                        {pickTitle(fromStoredAnime(entry.anime), preferences.titleLanguage)}
                      </Link>
                      <p className="history-row__meta">
                        Episode {entry.episode}
                        <span className="meta-dot" aria-hidden="true" />
                        Watched {relativeTime(entry.at)}
                      </p>
                    </div>
                    <div className="history-row__actions">
                      <Link to={`/watch/${entry.anime.id}/${entry.episode}`} className="btn btn--ghost btn--sm">
                        <Icon name="play" size={13} /> Resume
                      </Link>
                      <button
                        className="icon-btn"
                        aria-label="Remove from history"
                        title="Remove"
                        onClick={() => library.removeHistoryEntry(entry.anime.id, entry.episode)}
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <EmptyState
              icon="clock"
              title="No history yet"
              message="Episodes you open will appear here, with a one-tap way back in."
              action={
                <Link to="/latest" className="btn btn--primary btn--sm">
                  See latest episodes <Icon name="arrowRight" size={15} />
                </Link>
              }
            />
          )
        ) : null}
      </div>
    </div>
  );
}
