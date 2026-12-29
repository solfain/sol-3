import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { subscribeToApiHealth } from '../../api/client';
import { applyPreferences, usePreferences } from '../../lib/preferences';
import { Header } from './Header';
import { Aurora, ScrollProgress } from './Ambient';
import { Footer } from './Footer';
import { SearchOverlay } from './SearchOverlay';
import { Icon } from '../ui/Icon';

function ApiHealthNote() {
  const [state, setState] = useState({ throttled: false, message: null as string | null });

  useEffect(() => subscribeToApiHealth(setState), []);

  if (!state.throttled) return null;

  return (
    <div className="api-note" role="status">
      <Icon name="info" size={15} />
      <span>{state.message ?? 'AniList is throttling requests — retrying automatically.'}</span>
    </div>
  );
}

export function Layout() {
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();
  const preferences = usePreferences();

  useEffect(() => {
    applyPreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    setSearchOpen(false);
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((event.key === 'k' || event.key === 'K') && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setSearchOpen((open) => !open);
        return;
      }
      if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Aurora />
      <ScrollProgress />
      <Header onOpenSearch={() => setSearchOpen(true)} />
      <main id="main">
        <Outlet />
      </main>
      <Footer />
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
      <ApiHealthNote />
    </>
  );
}
