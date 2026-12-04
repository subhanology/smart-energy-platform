import { apiErrorFromResponse, networkError } from './errors';
import type { Session } from '../types/api';

/**
 * The only module that talks to the network. Responsibilities:
 *  - attach the in-memory access token;
 *  - on 401, silently refresh the session ONCE (shared by all concurrent requests) and retry;
 *  - turn every failure into an ApiError with safe, user-facing text.
 *
 * Tokens: the short-lived access token lives only in memory (never localStorage, so XSS cannot
 * read it from storage). The long-lived refresh token is an httpOnly cookie the browser manages.
 */

interface HttpConfig {
  baseUrl: string;
  fetchImpl?: typeof fetch;
}

let config: HttpConfig = { baseUrl: '' };
let accessToken: string | null = null;
let onSessionLost: (() => void) | null = null;
let refreshInFlight: Promise<Session | null> | null = null;

export function configureHttp(next: HttpConfig): void {
  config = next;
}
export function setAccessToken(token: string | null): void {
  accessToken = token;
}
export function setSessionLostHandler(handler: (() => void) | null): void {
  onSessionLost = handler;
}
/** Test helper. */
export function resetHttpState(): void {
  accessToken = null;
  onSessionLost = null;
  refreshInFlight = null;
}

const doFetch = (url: string, init: RequestInit) => (config.fetchImpl ?? fetch)(url, init);

async function parseBody(res: Response): Promise<unknown> {
  if (res.status === 204) return undefined;
  const text = await res.text().catch(() => '');
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined; // HTML error pages, proxies, etc. are deliberately discarded
  }
}

async function rawRequest(path: string, init: RequestInit): Promise<{ res: Response; body: unknown }> {
  let res: Response;
  try {
    res = await doFetch(config.baseUrl + path, { ...init, credentials: 'include' });
  } catch {
    throw networkError();
  }
  return { res, body: await parseBody(res) };
}

/**
 * Exchanges the refresh cookie for a new access token. Concurrent callers share one request:
 * the backend rotates refresh tokens, so two parallel refreshes would invalidate each other.
 */
export function refreshSession(): Promise<Session | null> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const { res, body } = await rawRequest('/auth/refresh', { method: 'POST' });
        if (!res.ok) return null;
        const session = body as Session;
        setAccessToken(session.accessToken);
        return session;
      } catch {
        return null;
      } finally {
        // Cleared on the next tick so callers already awaiting it still receive the shared result.
        setTimeout(() => { refreshInFlight = null; }, 0);
      }
    })();
  }
  return refreshInFlight;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  /** Set false for endpoints that must not trigger the refresh-and-retry flow (login, register, ...). */
  auth?: boolean;
  signal?: AbortSignal;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, auth = true, signal } = options;
  const url = buildUrl(path, query);

  const attempt = () => {
    const headers: Record<string, string> = {};
    let payload: BodyInit | undefined;
    if (body instanceof FormData) payload = body;
    else if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;
    return rawRequest(url, { method, headers, body: payload, signal });
  };

  let { res, body: data } = await attempt();

  if (res.status === 401 && auth) {
    const renewed = await refreshSession();
    if (renewed) {
      ({ res, body: data } = await attempt());
    } else {
      setAccessToken(null);
      onSessionLost?.();
    }
  }

  if (!res.ok) throw apiErrorFromResponse(res.status, data);
  return data as T;
}
