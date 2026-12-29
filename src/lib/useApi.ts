import { useCallback, useEffect, useRef, useState } from 'react';

export interface ApiState<T> {
  data: T | null;
  error: unknown;
  loading: boolean;
}

interface Options {
  enabled?: boolean;
  keepPrevious?: boolean;
}

/**
 * Data-fetching hook with generation guards so stale responses never win.
 * The fetcher is read from a ref, so callers can pass inline closures safely.
 */
export function useApi<T>(
  fetcher: () => Promise<T>,
  deps: unknown[],
  options: Options = {},
): ApiState<T> & { refetch: () => void } {
  const { enabled = true, keepPrevious = false } = options;
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const [state, setState] = useState<ApiState<T>>({
    data: null,
    error: null,
    loading: enabled,
  });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setState({ data: null, error: null, loading: false });
      return;
    }
    let active = true;
    setState((prev) => ({
      data: keepPrevious ? prev.data : null,
      error: null,
      loading: true,
    }));

    fetcherRef
      .current()
      .then((data) => {
        if (!active) return;
        setState({ data, error: null, loading: false });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState((prev) => ({
          data: keepPrevious ? prev.data : null,
          error,
          loading: false,
        }));
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled, keepPrevious, nonce]);

  const refetch = useCallback(() => setNonce((value) => value + 1), []);

  return { ...state, refetch };
}

export function useDebouncedValue<T>(value: T, delay = 280): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
