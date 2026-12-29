import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { clearPlaybackCache } from '../api/aniflow';
import { clearApiCache } from '../api/client';
import { library } from '../lib/library';
import { preferences } from '../lib/preferences';

/** jsdom lacks a handful of browser APIs the app touches. */
if (!window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = ResizeObserverStub;

window.scrollTo = () => undefined;
Element.prototype.scrollBy = () => undefined;
Element.prototype.scrollIntoView = () => undefined;
Element.prototype.requestFullscreen = () => Promise.resolve();

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  clearApiCache();
  clearPlaybackCache();
  library.clearAll();
  preferences.reset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
