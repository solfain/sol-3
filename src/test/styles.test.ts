/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';

/**
 * Regression guard: the design tokens were once authored but never
 * imported, so every `var(--...)` resolved to nothing and the whole site
 * rendered as unstyled HTML. These tests fail loudly if a stylesheet stops
 * being imported, if tokens load after the rules that consume them, or if
 * a consumed custom property is never defined.
 */
const sheets = import.meta.glob('/src/styles/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const main = (import.meta.glob('/src/main.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>)['/src/main.tsx'];

const names = Object.keys(sheets).map((path) => path.split('/').pop() as string);

describe('stylesheets', () => {
  it('has a stylesheet for every layer', () => {
    expect(names).toEqual(
      expect.arrayContaining(['tokens.css', 'base.css', 'components.css', 'pages.css', 'fx.css']),
    );
  });

  it('imports every stylesheet from main.tsx', () => {
    const missing = names.filter((file) => !main.includes(`./styles/${file}`));
    expect(missing).toEqual([]);
  });

  it('loads tokens before the layers that consume them', () => {
    const tokens = main.indexOf('./styles/tokens.css');
    expect(tokens).toBeGreaterThan(-1);

    for (const file of ['base.css', 'components.css', 'pages.css', 'fx.css']) {
      expect(main.indexOf(`./styles/${file}`)).toBeGreaterThan(tokens);
    }
  });

  it('defines every custom property it consumes', () => {
    const all = Object.values(sheets).join('\n');
    const defined = new Set([...all.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1]));
    const used = new Set([...all.matchAll(/var\((--[a-z0-9-]+)/g)].map((match) => match[1]));

    // Supplied inline by components, not by a stylesheet.
    used.delete('--reveal-delay');

    expect([...used].filter((name) => !defined.has(name))).toEqual([]);
  });
});
