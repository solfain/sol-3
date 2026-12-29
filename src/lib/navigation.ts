export interface NavItem {
  label: string;
  to: string;
  icon: 'home' | 'compass' | 'grid' | 'flame' | 'clock' | 'layers' | 'sliders';
  end?: boolean;
}

export const PRIMARY_NAV: NavItem[] = [
  { label: 'Home', to: '/', icon: 'home', end: true },
  { label: 'Explore', to: '/explore', icon: 'compass' },
  { label: 'Genres', to: '/genres', icon: 'grid' },
  { label: 'Trending', to: '/trending', icon: 'flame' },
  { label: 'Latest', to: '/latest', icon: 'clock' },
];

export const MOBILE_TABS: NavItem[] = [
  { label: 'Home', to: '/', icon: 'home', end: true },
  { label: 'Explore', to: '/explore', icon: 'compass' },
  { label: 'Genres', to: '/genres', icon: 'grid' },
  { label: 'Library', to: '/library', icon: 'layers' },
];

export const SECONDARY_NAV = [
  { label: 'My Library', to: '/library' },
  { label: 'Settings', to: '/settings' },
  { label: 'About ASH', to: '/about' },
  { label: 'Contact', to: '/contact' },
];
