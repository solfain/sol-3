import { useSyncExternalStore } from 'react';
import { readStorage, writeStorage } from './storage';

type Listener = () => void;

export interface Store<T> {
  get(): T;
  set(next: T | ((prev: T) => T)): void;
  subscribe(listener: Listener): () => void;
  use(): T;
}

/**
 * A tiny persisted store built on useSyncExternalStore.
 * No dependency, cross-tab aware, and tolerant of malformed storage.
 */
export function createStore<T>(
  key: string,
  initial: T,
  decode?: (raw: unknown) => T,
): Store<T> {
  const hydrate = (): T => {
    const raw = readStorage<unknown>(key, initial);
    if (decode) {
      try {
        return decode(raw);
      } catch {
        return initial;
      }
    }
    return (raw ?? initial) as T;
  };

  let state = hydrate();
  const listeners = new Set<Listener>();

  const emit = () => listeners.forEach((listener) => listener());

  const subscribe = (listener: Listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const get = () => state;

  const set = (next: T | ((prev: T) => T)) => {
    const value = typeof next === 'function' ? (next as (prev: T) => T)(state) : next;
    if (Object.is(value, state)) return;
    state = value;
    writeStorage(key, state);
    emit();
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (event) => {
      if (event.key !== key) return;
      state = hydrate();
      emit();
    });
  }

  return {
    get,
    set,
    subscribe,
    use: () => useSyncExternalStore(subscribe, get, get),
  };
}
