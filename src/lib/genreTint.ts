/**
 * A colour identity per AniList genre.
 *
 * Used for genre tiles, the genre strip and genre pages so browsing the
 * catalogue reads as a spectrum instead of one grey wall. Values are chosen
 * to sit well on ink and to stay distinguishable from the ember accent.
 */

const TINTS: Record<string, string> = {
  action: '#ff5733',
  adventure: '#ffa23a',
  comedy: '#ffd447',
  drama: '#b98bff',
  ecchi: '#ff6f9c',
  fantasy: '#8b7bff',
  horror: '#c2415b',
  'mahou shoujo': '#ff8ac4',
  mecha: '#3fc6e0',
  music: '#ff5f9e',
  mystery: '#6f7bff',
  psychological: '#9a6bff',
  romance: '#ff4f87',
  'sci-fi': '#35d0d8',
  'slice of life': '#7fd88f',
  sports: '#2fd08a',
  supernatural: '#a98bff',
  thriller: '#ff7a4d',
  'boys love': '#6fb2ff',
  'girls love': '#ff8fb8',
  'gender bender': '#c58bff',
  isekai: '#57c8ff',
  'post-apocalyptic': '#d8894a',
  'time travel': '#5f9bff',
  'martial arts': '#e0574b',
  'school': '#6fc3ff',
  military: '#9aa4b2',
  historical: '#d0a165',
  demons: '#cf4b6b',
  magic: '#a98bff',
};

const FALLBACKS = ['#ff5733', '#8b7bff', '#3fc6e0', '#ff4f87', '#2fd08a', '#ffa23a'];

export function genreTint(genre?: string | null): string {
  if (!genre) return 'var(--accent)';
  const key = genre.trim().toLowerCase();
  const known = TINTS[key];
  if (known) return known;

  let hash = 0;
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) >>> 0;
  }
  return FALLBACKS[hash % FALLBACKS.length];
}
