import type { SVGProps } from 'react';

/**
 * ASH icon set — hand-drawn 24px line icons, 1.6 stroke, round joins.
 * Kept local so the whole product shares one visual grammar.
 */

export type IconName =
  | 'home'
  | 'compass'
  | 'grid'
  | 'flame'
  | 'clock'
  | 'search'
  | 'bookmark'
  | 'bookmarkFilled'
  | 'heart'
  | 'heartFilled'
  | 'sliders'
  | 'play'
  | 'pause'
  | 'next'
  | 'prev'
  | 'chevronLeft'
  | 'chevronRight'
  | 'chevronDown'
  | 'arrowRight'
  | 'arrowUpRight'
  | 'star'
  | 'starFilled'
  | 'calendar'
  | 'check'
  | 'plus'
  | 'close'
  | 'menu'
  | 'volume'
  | 'volumeMuted'
  | 'pip'
  | 'speed'
  | 'skip'
  | 'fullscreen'
  | 'fullscreenExit'
  | 'external'
  | 'info'
  | 'alert'
  | 'reload'
  | 'sparkle'
  | 'subtitles'
  | 'mic'
  | 'trash'
  | 'mail'
  | 'shield'
  | 'layers'
  | 'list'
  | 'filter'
  | 'eye'
  | 'eyeOff'
  | 'globe'
  | 'spinner'
  | 'tv'
  | 'disc';

const PATHS: Record<IconName, JSX.Element> = {
  home: <path d="M3.8 10.7 12 4.2l8.2 6.5V19a1.6 1.6 0 0 1-1.6 1.6h-4.1v-5.9H9.5v5.9H5.4A1.6 1.6 0 0 1 3.8 19z" />,
  compass: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="m15 9-1.7 4.3L9 15l1.7-4.3z" />
    </>
  ),
  grid: (
    <>
      <rect x="3.6" y="3.6" width="7" height="7" rx="1.8" />
      <rect x="13.4" y="3.6" width="7" height="7" rx="1.8" />
      <rect x="3.6" y="13.4" width="7" height="7" rx="1.8" />
      <rect x="13.4" y="13.4" width="7" height="7" rx="1.8" />
    </>
  ),
  flame: (
    <path d="M12 3.3c3.6 3.7 5.8 6.3 5.8 9.5a5.8 5.8 0 0 1-11.6 0c0-3.2 2.2-5.8 5.8-9.5Zm0 7.2c1.4 1.6 2.2 2.7 2.2 4a2.2 2.2 0 0 1-4.4 0c0-1.3.8-2.4 2.2-4Z" />
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="M12 7.4V12l3.2 1.9" />
    </>
  ),
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="6.6" />
      <path d="m15.8 15.8 4 4" />
    </>
  ),
  bookmark: <path d="M6.4 4.6h11.2V20l-5.6-4.1L6.4 20z" />,
  bookmarkFilled: <path d="M6.4 4.6h11.2V20l-5.6-4.1L6.4 20z" fill="currentColor" stroke="none" />,
  heart: <path d="M12 19.4S4.4 14.9 4.4 9.9A4.1 4.1 0 0 1 12 7.3a4.1 4.1 0 0 1 7.6 2.6c0 5-7.6 9.5-7.6 9.5Z" />,
  heartFilled: (
    <path
      d="M12 19.4S4.4 14.9 4.4 9.9A4.1 4.1 0 0 1 12 7.3a4.1 4.1 0 0 1 7.6 2.6c0 5-7.6 9.5-7.6 9.5Z"
      fill="currentColor"
      stroke="none"
    />
  ),
  sliders: (
    <>
      <path d="M4 7.2h6.4M14.6 7.2H20M4 16.8h3.2M11.4 16.8H20" />
      <circle cx="12.5" cy="7.2" r="2.2" />
      <circle cx="9.3" cy="16.8" r="2.2" />
    </>
  ),
  play: <path d="M8 5.2 19 12 8 18.8z" fill="currentColor" stroke="none" />,
  pause: (
    <>
      <rect x="7.6" y="5.4" width="3.2" height="13.2" rx="1.1" fill="currentColor" stroke="none" />
      <rect x="13.2" y="5.4" width="3.2" height="13.2" rx="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  next: (
    <>
      <path d="M6.5 5.5 15 12l-8.5 6.5z" fill="currentColor" stroke="none" />
      <rect x="16.4" y="5.5" width="2.2" height="13" rx="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  prev: (
    <>
      <path d="M17.5 5.5 9 12l8.5 6.5z" fill="currentColor" stroke="none" />
      <rect x="5.4" y="5.5" width="2.2" height="13" rx="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  chevronLeft: <path d="m14.5 5.5-6 6.5 6 6.5" />,
  chevronRight: <path d="m9.5 5.5 6 6.5-6 6.5" />,
  chevronDown: <path d="m5.8 9.2 6.2 6 6.2-6" />,
  arrowRight: <path d="M4.5 12h14m0 0-5.2-5.2M18.5 12l-5.2 5.2" />,
  arrowUpRight: <path d="M7 17 17 7M9.2 7H17v7.8" />,
  star: <path d="m12 4.2 2.35 4.95 5.15.7-3.78 3.7.94 5.35L12 16.3l-4.66 2.6.94-5.35L4.5 9.85l5.15-.7z" />,
  starFilled: (
    <path
      d="m12 4.2 2.35 4.95 5.15.7-3.78 3.7.94 5.35L12 16.3l-4.66 2.6.94-5.35L4.5 9.85l5.15-.7z"
      fill="currentColor"
      stroke="none"
    />
  ),
  calendar: (
    <>
      <rect x="3.8" y="5.4" width="16.4" height="14.8" rx="2.4" />
      <path d="M3.8 10.2h16.4M8.6 3.8v3.2M15.4 3.8v3.2" />
    </>
  ),
  check: <path d="m5 12.6 4.6 4.4L19 6.8" />,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  menu: <path d="M4 8h16M4 16h10" />,
  volume: (
    <>
      <path d="M4.6 9.4h3l4-3.4v12l-4-3.4h-3z" />
      <path d="M15.2 9.4a3.6 3.6 0 0 1 0 5.2M17.8 7a7 7 0 0 1 0 10" />
    </>
  ),
  volumeMuted: (
    <>
      <path d="M4.6 9.4h3l4-3.4v12l-4-3.4h-3z" />
      <path d="m15.4 10.2 4 3.6M19.4 10.2l-4 3.6" />
    </>
  ),
  pip: (
    <>
      <rect x="3.4" y="5.2" width="17.2" height="13.6" rx="1.6" />
      <rect x="12.4" y="11.6" width="6.4" height="5.4" rx="0.8" />
    </>
  ),
  speed: (
    <>
      <circle cx="12" cy="12.6" r="7.2" />
      <path d="M12 12.6 15 9.4" />
      <path d="M9.4 3.4h5.2" />
    </>
  ),
  skip: <path d="M5.4 5.4v13.2L15 12zM17.6 5.4v13.2" />,
  fullscreen: <path d="M4.4 9V4.4H9M15 4.4h4.6V9M19.6 15v4.6H15M9 19.6H4.4V15" />,
  fullscreenExit: <path d="M9 4.4V9H4.4M19.6 9H15V4.4M15 19.6V15h4.6M4.4 15H9v4.6" />,
  external: (
    <>
      <path d="M13.6 4.4H19.6v6M19.6 4.4 11 13" />
      <path d="M18 14.4v4a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 18.4V7.8a1.6 1.6 0 0 1 1.6-1.6h4" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="M12 11v5.2M12 7.9v.7" />
    </>
  ),
  alert: (
    <>
      <path d="M12 4.2 21 19.4H3z" />
      <path d="M12 9.6v4.2M12 16.6v.6" />
    </>
  ),
  reload: (
    <>
      <path d="M20 12a8 8 0 1 1-2.6-5.9" />
      <path d="M20.4 4.6v4.6h-4.6" />
    </>
  ),
  sparkle: (
    <>
      <path d="M12 3.6c.7 4.4 2.6 6.4 7 7-4.4.7-6.3 2.7-7 7-.7-4.3-2.6-6.3-7-7 4.4-.6 6.3-2.6 7-7Z" />
      <path d="M18.6 15.4c.3 1.7 1 2.4 2.7 2.7-1.7.3-2.4 1-2.7 2.7-.3-1.7-1-2.4-2.7-2.7 1.7-.3 2.4-1 2.7-2.7Z" />
    </>
  ),
  subtitles: (
    <>
      <rect x="3.4" y="5.4" width="17.2" height="13.2" rx="2.6" />
      <path d="M7 14.4h3.4M13.4 14.4H17" />
    </>
  ),
  mic: (
    <>
      <rect x="9.2" y="3.4" width="5.6" height="10.2" rx="2.8" />
      <path d="M5.8 11.4a6.2 6.2 0 0 0 12.4 0M12 17.6v3" />
    </>
  ),
  trash: (
    <>
      <path d="M4.6 7h14.8M9.4 7V4.6h5.2V7M6.6 7l.9 12.2a1.6 1.6 0 0 0 1.6 1.4h5.8a1.6 1.6 0 0 0 1.6-1.4L17.4 7" />
      <path d="M10.4 10.8v6M13.6 10.8v6" />
    </>
  ),
  mail: (
    <>
      <rect x="3.4" y="5.4" width="17.2" height="13.2" rx="2.4" />
      <path d="m4.4 7 7.6 6 7.6-6" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.6 19.4 6v6.1c0 4-3 7-7.4 8.3-4.4-1.3-7.4-4.3-7.4-8.3V6z" />
      <path d="m9.2 12 2 2 3.6-3.8" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3.6 8.4 4.6-8.4 4.6L3.6 8.2z" />
      <path d="m4.4 12.6 7.6 4.2 7.6-4.2M4.4 16.8 12 21l7.6-4.2" />
    </>
  ),
  list: <path d="M8.4 6.4h11.2M8.4 12h11.2M8.4 17.6h11.2M4.4 6.4h.6M4.4 12h.6M4.4 17.6h.6" />,
  filter: <path d="M4 6h16l-6.2 7.3v5.6l-3.6 1.9v-7.5z" />,
  eye: (
    <>
      <path d="M2.8 12S6.4 6.2 12 6.2 21.2 12 21.2 12 17.6 17.8 12 17.8 2.8 12 2.8 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M9.8 6.6A9.4 9.4 0 0 1 12 6.2c5.6 0 9.2 5.8 9.2 5.8a17 17 0 0 1-3 3.6M6.2 8.1A17 17 0 0 0 2.8 12S6.4 17.8 12 17.8c1.4 0 2.7-.4 3.8-1" />
      <path d="m4 4 16 16" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="M3.6 12h16.8M12 3.6c2.2 2.4 3.3 5.2 3.3 8.4s-1.1 6-3.3 8.4c-2.2-2.4-3.3-5.2-3.3-8.4s1.1-6 3.3-8.4Z" />
    </>
  ),
  spinner: <path d="M21 12a9 9 0 1 1-6.2-8.6" />,
  tv: (
    <>
      <rect x="3.4" y="6.4" width="17.2" height="12" rx="2.4" />
      <path d="m8.6 3.6 3.4 2.8 3.4-2.8" />
    </>
  ),
  disc: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <circle cx="12" cy="12" r="2.2" />
    </>
  ),
};

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName;
  size?: number;
  strokeWidth?: number;
}

export function Icon({ name, size = 20, strokeWidth = 1.6, ...rest }: IconProps) {
  const filled =
    name === 'play' ||
    name === 'pause' ||
    name === 'next' ||
    name === 'prev' ||
    name === 'skip';
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={filled ? 0 : strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}
