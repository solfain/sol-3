import { createStore } from './store';
import { STORAGE_KEYS } from './storage';

export type ThemeKey = 'ash' | 'midnight' | 'ink';
export type AccentKey = 'ember' | 'aurora' | 'jade' | 'sakura';
export type TitleLanguagePref = 'english' | 'romaji';
export type AudioPref = 'sub' | 'dub';

export interface Preferences {
  theme: ThemeKey;
  accent: AccentKey;
  titleLanguage: TitleLanguagePref;
  defaultAudio: AudioPref;
  autoplayNext: boolean;
  autoplayCountdown: number;
  saveProgress: boolean;
  blurSpoilers: boolean;
  reduceMotion: boolean;
  heroMotion: boolean;
  volume: number;
  playbackRate: number;
}

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'ash',
  accent: 'ember',
  titleLanguage: 'english',
  defaultAudio: 'sub',
  autoplayNext: true,
  autoplayCountdown: 8,
  saveProgress: true,
  blurSpoilers: false,
  reduceMotion: false,
  heroMotion: true,
  volume: 1,
  playbackRate: 1,
};

const RATES = [0.75, 1, 1.25, 1.5, 2];

export const THEME_OPTIONS: { value: ThemeKey; label: string; description: string }[] = [
  { value: 'ash', label: 'Ash', description: 'Charcoal black with warm ivory type' },
  { value: 'midnight', label: 'Midnight', description: 'Deep blue-black, cooler contrast' },
  { value: 'ink', label: 'Ink', description: 'True black for OLED displays' },
];

export const ACCENT_OPTIONS: { value: AccentKey; label: string; swatch: string }[] = [
  { value: 'ember', label: 'Ember', swatch: '#ff5b3a' },
  { value: 'aurora', label: 'Aurora', swatch: '#6a8dff' },
  { value: 'jade', label: 'Jade', swatch: '#3ddc97' },
  { value: 'sakura', label: 'Sakura', swatch: '#ff6f9c' },
];

const sanitize = (raw: unknown): Preferences => {
  const value = (raw ?? {}) as Partial<Preferences>;
  const themes: ThemeKey[] = ['ash', 'midnight', 'ink'];
  const accents: AccentKey[] = ['ember', 'aurora', 'jade', 'sakura'];
  return {
    ...DEFAULT_PREFERENCES,
    ...value,
    theme: themes.includes(value.theme as ThemeKey) ? (value.theme as ThemeKey) : DEFAULT_PREFERENCES.theme,
    accent: accents.includes(value.accent as AccentKey)
      ? (value.accent as AccentKey)
      : DEFAULT_PREFERENCES.accent,
    titleLanguage: value.titleLanguage === 'romaji' ? 'romaji' : 'english',
    defaultAudio: value.defaultAudio === 'dub' ? 'dub' : 'sub',
    autoplayNext: value.autoplayNext !== false,
    autoplayCountdown:
      typeof value.autoplayCountdown === 'number' && value.autoplayCountdown >= 3
        ? Math.min(30, Math.round(value.autoplayCountdown))
        : DEFAULT_PREFERENCES.autoplayCountdown,
    saveProgress: value.saveProgress !== false,
    blurSpoilers: value.blurSpoilers === true,
    reduceMotion: value.reduceMotion === true,
    heroMotion: value.heroMotion !== false,
    volume:
      typeof value.volume === 'number' && value.volume >= 0 && value.volume <= 1
        ? Math.round(value.volume * 100) / 100
        : DEFAULT_PREFERENCES.volume,
    playbackRate: RATES.includes(Number(value.playbackRate))
      ? Number(value.playbackRate)
      : DEFAULT_PREFERENCES.playbackRate,
  };
};

export const preferencesStore = createStore<Preferences>(
  STORAGE_KEYS.preferences,
  DEFAULT_PREFERENCES,
  sanitize,
);

export const preferences = {
  get: preferencesStore.get,
  set: preferencesStore.set,
  update<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    preferencesStore.set((prev) => ({ ...prev, [key]: value }));
  },
  reset() {
    preferencesStore.set(DEFAULT_PREFERENCES);
  },
};

export function usePreferences(): Preferences {
  return preferencesStore.use();
}

export function applyPreferences(prefs: Preferences): void {
  const root = document.documentElement;
  root.dataset.theme = prefs.theme;
  root.dataset.accent = prefs.accent;
  root.dataset.motion = prefs.reduceMotion ? 'reduced' : 'full';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    const colors: Record<ThemeKey, string> = {
      ash: '#07080a',
      midnight: '#060911',
      ink: '#000000',
    };
    meta.setAttribute('content', colors[prefs.theme]);
  }
}
