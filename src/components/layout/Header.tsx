import { useEffect, useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { MOBILE_TABS, PRIMARY_NAV, SECONDARY_NAV } from '../../lib/navigation';
import { useEscapeKey, useLockBodyScroll, useScrolled } from '../../lib/hooks';
import { useLibrary } from '../../lib/library';
import { Icon } from '../ui/Icon';
import { Logo } from './Logo';

export function Header({ onOpenSearch }: { onOpenSearch: () => void }) {
  const scrolled = useScrolled(14);
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const libraryState = useLibrary();
  const savedCount = Object.keys(libraryState.watchlist).length;

  useLockBodyScroll(menuOpen);
  useEscapeKey(menuOpen, () => setMenuOpen(false));

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <>
      <header className={`site-header${scrolled ? ' is-scrolled' : ''}`}>
        <div className="site-header__inner shell">
          <div className="site-header__left">
            <Logo />
          </div>

          <nav className="main-nav" aria-label="Primary">
            {PRIMARY_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `main-nav__link${isActive ? ' is-active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="site-header__actions">
            <button className="search-trigger" onClick={onOpenSearch} aria-label="Search anime">
              <Icon name="search" size={16} />
              <span className="search-trigger__label">Search</span>
              <kbd className="search-trigger__kbd">⌘K</kbd>
            </button>

            <NavLink
              to="/library"
              className={({ isActive }) => `header-icon${isActive ? ' is-active' : ''}`}
              aria-label={`My library${savedCount ? `, ${savedCount} saved` : ''}`}
              title="My library"
            >
              <Icon name="layers" size={18} />
              {savedCount > 0 && <span className="header-icon__dot" />}
            </NavLink>

            <NavLink
              to="/settings"
              className={({ isActive }) => `header-icon header-icon--desktop${isActive ? ' is-active' : ''}`}
              aria-label="Settings"
              title="Settings"
            >
              <Icon name="sliders" size={18} />
            </NavLink>

            <button
              className="header-icon header-icon--menu"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={menuOpen}
            >
              <Icon name="menu" size={20} />
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div className="nav-sheet" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="nav-sheet__scrim" onClick={() => setMenuOpen(false)} />
          <div className="nav-sheet__panel">
            <div className="nav-sheet__head">
              <Logo />
              <button
                className="icon-btn"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                autoFocus
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <nav className="nav-sheet__primary" aria-label="Sections">
              {PRIMARY_NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `nav-sheet__link${isActive ? ' is-active' : ''}`}
                >
                  <span className="nav-sheet__link-icon">
                    <Icon name={item.icon} size={18} />
                  </span>
                  {item.label}
                  <Icon name="arrowUpRight" size={16} className="nav-sheet__arrow" />
                </NavLink>
              ))}
            </nav>

            <hr />

            <div className="nav-sheet__secondary">
              {SECONDARY_NAV.map((item) => (
                <Link key={item.to} to={item.to} className="nav-sheet__sublink">
                  {item.label}
                </Link>
              ))}
            </div>

            <div className="nav-sheet__foot">
              <button
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSearch();
                }}
              >
                <Icon name="search" size={15} /> Search the catalogue
              </button>
              <p className="nav-sheet__note">
                Metadata by AniList · Streams resolved by AniFlow
              </p>
            </div>
          </div>
        </div>
      )}

      <nav className="mobile-tabs" aria-label="Mobile navigation">
        {MOBILE_TABS.slice(0, 3).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `mobile-tabs__item${isActive ? ' is-active' : ''}`}
          >
            <Icon name={item.icon} size={20} />
            <span>{item.label}</span>
          </NavLink>
        ))}
        <button className="mobile-tabs__item" onClick={onOpenSearch}>
          <Icon name="search" size={20} />
          <span>Search</span>
        </button>
        {MOBILE_TABS.slice(3).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `mobile-tabs__item${isActive ? ' is-active' : ''}`}
          >
            <Icon name={item.icon} size={20} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </>
  );
}
