import { Link } from 'react-router-dom';
import { Icon } from '../ui/Icon';
import { Logo } from './Logo';

const GENRE_LINKS = [
  { label: 'Action', to: '/genres/action' },
  { label: 'Fantasy', to: '/genres/fantasy' },
  { label: 'Romance', to: '/genres/romance' },
  { label: 'Sci-Fi', to: '/genres/sci-fi' },
  { label: 'Slice of Life', to: '/genres/slice-of-life' },
];

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="site-footer__top">
          <div className="site-footer__brand">
            <Logo />
            <p>
              A quiet, cinematic home for anime. Follow the season, keep your place, and pick up
              exactly where you left off.
            </p>
            <div className="site-footer__badges">
              <span className="chip">
                <span className="status-dot" /> Streaming now
              </span>
              <span className="chip">No account needed</span>
            </div>
          </div>

          <div className="site-footer__cols">
            <div>
              <h4>Browse</h4>
              <Link to="/explore">Explore catalogue</Link>
              <Link to="/trending">Trending</Link>
              <Link to="/latest">Latest updates</Link>
              <Link to="/genres">All genres</Link>
            </div>
            <div>
              <h4>Genres</h4>
              {GENRE_LINKS.map((genre) => (
                <Link key={genre.to} to={genre.to}>
                  {genre.label}
                </Link>
              ))}
            </div>
            <div>
              <h4>Your space</h4>
              <Link to="/library">My library</Link>
              <Link to="/library?tab=watchlist">Watchlist</Link>
              <Link to="/library?tab=continue">Continue watching</Link>
              <Link to="/settings">Settings</Link>
            </div>
            <div>
              <h4>ASH</h4>
              <Link to="/about">About</Link>
              <Link to="/contact">Contact</Link>
              <Link to="/privacy">Privacy</Link>
              <Link to="/terms">Terms</Link>
            </div>
          </div>
        </div>

        <div className="site-footer__wordmark" aria-hidden="true">
          ASH
        </div>

        <div className="site-footer__bottom">
          <p>© {new Date().getFullYear()} ASH. Built for the love of the medium.</p>
          <p className="site-footer__credits">
            Anime data by{' '}
            <a href="https://anilist.co" target="_blank" rel="noreferrer noopener">
              AniList <Icon name="arrowUpRight" size={12} />
            </a>{' '}
            · Playback by{' '}
            <a href="https://api.aniflow.cc" target="_blank" rel="noreferrer noopener">
              AniFlow <Icon name="arrowUpRight" size={12} />
            </a>
            . ASH does not host or store any video files.
          </p>
        </div>
      </div>
    </footer>
  );
}
