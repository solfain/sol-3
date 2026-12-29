import { Link } from 'react-router-dom';

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="brand" aria-label="ASH — home">
      <svg className="brand__mark" viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <linearGradient id="ash-mark" x1="16" y1="3" x2="16" y2="29" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="var(--accent-soft)" />
            <stop offset="0.55" stopColor="var(--accent)" />
            <stop offset="1" stopColor="var(--accent-deep)" />
          </linearGradient>
        </defs>
        <path
          d="M16 3.2c6.2 6.4 10.2 11 10.2 16.3A10.2 10.2 0 0 1 16 29.7a10.2 10.2 0 0 1-10.2-10.2C5.8 14.2 9.8 9.6 16 3.2Z"
          fill="url(#ash-mark)"
        />
        <path
          d="M16 18c2.5 2.8 3.9 4.8 3.9 7.1A3.9 3.9 0 0 1 16 29c-2.2 0-3.9-1.7-3.9-3.9 0-2.3 1.4-4.3 3.9-7.1Z"
          fill="var(--bg)"
          opacity="0.82"
        />
      </svg>
      <span className="brand__word">
        ASH
        {!compact && <span className="brand__suffix">streaming</span>}
      </span>
    </Link>
  );
}
