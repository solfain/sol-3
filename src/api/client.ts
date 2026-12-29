/**
 * AniList GraphQL transport.
 *
 * Responsibilities kept deliberately narrow:
 *  - POST documents, parse the GraphQL envelope, throw typed errors
 *  - smooth request pacing (AniList allows ~90 req/min, we stay well under)
 *  - in-flight de-duplication, memory + sessionStorage caching with TTLs
 *  - retry/backoff for 429 and transient 5xx responses
 *  - a tiny health channel so the UI can explain throttling honestly
 */

const ENDPOINT = 'https://graphql.anilist.co';
const STORAGE_PREFIX = 'ash:api:';
const MAX_CACHED_ENTRIES = 36;
const MIN_REQUEST_GAP = 480;
const REQUEST_TIMEOUT = 20_000;

export type ApiErrorKind = 'network' | 'timeout' | 'rate-limit' | 'server' | 'query';

export class ApiError extends Error {
  kind: ApiErrorKind;
  status?: number;

  constructor(message: string, kind: ApiErrorKind, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
  }
}

export function describeApiError(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.kind) {
      case 'rate-limit':
        return 'AniList is throttling requests. ASH retried automatically — give it a moment.';
      case 'timeout':
        return 'The request to AniList timed out. Check your connection and try again.';
      case 'network':
        return 'ASH could not reach AniList. Check your connection, or a blocker may be filtering the API.';
      case 'server':
        return 'AniList returned an unexpected error. Try again shortly.';
      case 'query':
        return error.message || 'AniList rejected the request.';
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong while loading this content.';
}

/* ------------------------------------------------------------------ */
/* Health channel                                                      */
/* ------------------------------------------------------------------ */

type Health = { throttled: boolean; message: string | null };
let health: Health = { throttled: false, message: null };
const healthListeners = new Set<(h: Health) => void>();

function setHealth(next: Health) {
  if (next.throttled === health.throttled && next.message === health.message) return;
  health = next;
  healthListeners.forEach((fn) => fn(health));
}

export function subscribeToApiHealth(fn: (h: Health) => void): () => void {
  healthListeners.add(fn);
  fn(health);
  return () => healthListeners.delete(fn);
}

/* ------------------------------------------------------------------ */
/* Cache                                                              */
/* ------------------------------------------------------------------ */

interface CacheEntry {
  at: number;
  ttl: number;
  data: unknown;
}

const memory = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<unknown>>();

function storage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function hash(input: string): string {
  let h = 5381;
  for (let i = 0; i < input.length; i += 1) h = (h * 33) ^ input.charCodeAt(i);
  return (h >>> 0).toString(36);
}

function cacheKey(query: string, variables: Record<string, unknown>): string {
  return `${STORAGE_PREFIX}${hash(query)}:${hash(JSON.stringify(variables))}`;
}

function readCache(key: string): unknown | undefined {
  const mem = memory.get(key);
  if (mem && Date.now() - mem.at < mem.ttl) return mem.data;
  if (mem) memory.delete(key);

  const store = storage();
  if (!store) return undefined;
  try {
    const raw = store.getItem(key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as CacheEntry;
    if (!parsed || typeof parsed.at !== 'number' || Date.now() - parsed.at >= parsed.ttl) {
      store.removeItem(key);
      return undefined;
    }
    memory.set(key, parsed);
    return parsed.data;
  } catch {
    return undefined;
  }
}

function pruneStorage(store: Storage) {
  const keys: { key: string; at: number }[] = [];
  for (let i = 0; i < store.length; i += 1) {
    const key = store.key(i);
    if (!key || !key.startsWith(STORAGE_PREFIX)) continue;
    try {
      const parsed = JSON.parse(store.getItem(key) ?? '{}') as CacheEntry;
      keys.push({ key, at: Number(parsed.at) || 0 });
    } catch {
      store.removeItem(key);
    }
  }
  if (keys.length <= MAX_CACHED_ENTRIES) return;
  keys
    .sort((a, b) => a.at - b.at)
    .slice(0, keys.length - MAX_CACHED_ENTRIES)
    .forEach((entry) => store.removeItem(entry.key));
}

function writeCache(key: string, data: unknown, ttl: number) {
  memory.set(key, { at: Date.now(), ttl, data });
  const store = storage();
  if (!store) return;
  try {
    const serialised = JSON.stringify({ at: Date.now(), ttl, data });
    if (serialised.length > 500_000) return;
    store.setItem(key, serialised);
    pruneStorage(store);
  } catch {
    /* quota exceeded — memory cache still stands */
  }
}

export function clearApiCache() {
  memory.clear();
  const store = storage();
  if (!store) return;
  const doomed: string[] = [];
  for (let i = 0; i < store.length; i += 1) {
    const key = store.key(i);
    if (key?.startsWith(STORAGE_PREFIX)) doomed.push(key);
  }
  doomed.forEach((key) => store.removeItem(key));
}

/* ------------------------------------------------------------------ */
/* Pacing + transport                                                  */
/* ------------------------------------------------------------------ */

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let chain: Promise<unknown> = Promise.resolve();
let lastStarted = 0;

function schedule<T>(task: () => Promise<T>): Promise<T> {
  const run = chain.then(async () => {
    const wait = Math.max(0, MIN_REQUEST_GAP - (Date.now() - lastStarted));
    if (wait > 0) await sleep(wait);
    lastStarted = Date.now();
    return task();
  });
  chain = run.catch(() => undefined);
  return run;
}

interface GraphQLEnvelope<T> {
  data?: T | null;
  errors?: { message?: string; status?: number }[];
}

async function post<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  let response: Response;
  try {
    response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
      credentials: 'omit',
      mode: 'cors',
    });
  } catch (error) {
    clearTimeout(timer);
    if ((error as Error)?.name === 'AbortError') {
      throw new ApiError('Request timed out', 'timeout');
    }
    throw new ApiError('Network request failed', 'network');
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 429) {
    const retryAfter = Number(response.headers.get('retry-after'));
    const error = new ApiError('Rate limited by AniList', 'rate-limit', 429);
    (error as ApiError & { retryAfter?: number }).retryAfter = Number.isFinite(retryAfter)
      ? retryAfter * 1000
      : 2600;
    throw error;
  }

  let payload: GraphQLEnvelope<T> | null = null;
  try {
    payload = (await response.json()) as GraphQLEnvelope<T>;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message = payload?.errors?.[0]?.message;
    if (response.status >= 500) {
      throw new ApiError(message ?? 'AniList server error', 'server', response.status);
    }
    throw new ApiError(message ?? `AniList request failed (${response.status})`, 'query', response.status);
  }

  if (payload?.errors?.length) {
    throw new ApiError(payload.errors[0]?.message ?? 'AniList rejected the query', 'query');
  }

  if (!payload?.data) {
    throw new ApiError('AniList returned an empty payload', 'server', response.status);
  }

  return payload.data;
}

export interface RequestOptions {
  /** Milliseconds the response stays warm in cache. */
  ttl?: number;
  /** Skip caches entirely (detail pages refetch stale data on demand). */
  fresh?: boolean;
}

export async function gql<T>(
  query: string,
  variables: Record<string, unknown> = {},
  options: RequestOptions = {},
): Promise<T> {
  const ttl = options.ttl ?? 1000 * 60 * 10;
  const key = cacheKey(query, variables);

  if (!options.fresh) {
    const cached = readCache(key);
    if (cached !== undefined) return cached as T;

    const pending = inflight.get(key);
    if (pending) return pending as Promise<T>;
  }

  const task = (async () => {
    let attempt = 0;
    for (;;) {
      try {
        const data = await schedule(() => post<T>(query, variables));
        writeCache(key, data, ttl);
        setHealth({ throttled: false, message: null });
        return data;
      } catch (error) {
        attempt += 1;
        const isRateLimit = error instanceof ApiError && error.kind === 'rate-limit';
        const isTransient =
          isRateLimit ||
          (error instanceof ApiError &&
            (error.kind === 'server' || error.kind === 'network' || error.kind === 'timeout'));

        if (isRateLimit) {
          setHealth({ throttled: true, message: 'AniList is throttling — retrying' });
        }

        if (!isTransient || attempt >= 3) {
          if (isRateLimit) setHealth({ throttled: true, message: 'AniList rate limit reached' });
          throw error;
        }

        const retryAfter = (error as ApiError & { retryAfter?: number }).retryAfter;
        await sleep(retryAfter ?? 650 * attempt * attempt);
      }
    }
  })();

  inflight.set(key, task);
  try {
    return await task;
  } finally {
    inflight.delete(key);
  }
}
