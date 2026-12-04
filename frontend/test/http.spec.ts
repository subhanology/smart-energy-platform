import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { ApiError, MESSAGES } from '../src/lib/errors';
import { configureHttp, request, resetHttpState, setAccessToken, setSessionLostHandler } from '../src/lib/http';

interface Call { url: string; method: string; auth: string | null }
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const SESSION = { user: { id: 'u' }, organization: { id: 'o' }, accessToken: 'NEW' };

function setup(handler: (call: Call, n: number) => Response | Promise<Response>) {
  const calls: Call[] = [];
  configureHttp({
    baseUrl: 'http://api.test',
    fetchImpl: (async (url: string, init: RequestInit) => {
      const call = { url: url.replace('http://api.test', ''), method: init.method ?? 'GET', auth: (init.headers as Record<string, string> | undefined)?.Authorization ?? null };
      calls.push(call);
      return handler(call, calls.length);
    }) as typeof fetch,
  });
  return calls;
}

beforeEach(() => resetHttpState());

test('attaches the bearer token and serialises query strings, skipping blanks', async () => {
  const calls = setup(() => json(200, { ok: true }));
  setAccessToken('TOKEN');
  await request('/readings', { query: { page: 2, status: '', meterId: undefined, q: 'a b' } });
  assert.equal(calls[0].url, '/readings?page=2&q=a+b');
  assert.equal(calls[0].auth, 'Bearer TOKEN');
});

test('on 401 it refreshes once and transparently retries with the new token', async () => {
  const calls = setup((c, n) => (c.url === '/auth/refresh' ? json(200, SESSION) : n === 1 ? json(401, { code: 'UNAUTHENTICATED', message: 'expired' }) : json(200, { data: 1 })));
  setAccessToken('OLD');
  const result = await request<{ data: number }>('/meters');
  assert.deepEqual(result, { data: 1 });
  assert.deepEqual(calls.map((c) => c.url), ['/meters', '/auth/refresh', '/meters']);
  assert.equal(calls[2].auth, 'Bearer NEW');
});

test('concurrent 401s share ONE refresh (the backend rotates refresh tokens)', async () => {
  const calls = setup(async (c) => {
    if (c.url === '/auth/refresh') { await new Promise((r) => setTimeout(r, 20)); return json(200, SESSION); }
    return c.auth === 'Bearer NEW' ? json(200, { ok: 1 }) : json(401, { code: 'UNAUTHENTICATED', message: 'expired' });
  });
  setAccessToken('OLD');
  await Promise.all([request('/a'), request('/b'), request('/c')]);
  assert.equal(calls.filter((c) => c.url === '/auth/refresh').length, 1);
});

test('failed refresh signs the user out via the handler and surfaces a safe error', async () => {
  setup((c) => (c.url === '/auth/refresh' ? json(401, { code: 'UNAUTHENTICATED', message: 'gone' }) : json(401, { code: 'UNAUTHENTICATED', message: 'Your session has expired. Please sign in again.' })));
  let lost = 0;
  setSessionLostHandler(() => lost++);
  setAccessToken('OLD');
  await assert.rejects(request('/meters'), (e: unknown) => e instanceof ApiError && e.status === 401);
  assert.equal(lost, 1);
});

test('auth:false endpoints (login) never trigger refresh, so a wrong password is just an error', async () => {
  const calls = setup(() => json(401, { code: 'UNAUTHENTICATED', message: 'Invalid e-mail or password.' }));
  await assert.rejects(request('/auth/login', { method: 'POST', body: { email: 'a', password: 'b' }, auth: false }), /Invalid e-mail or password/);
  assert.equal(calls.length, 1);
});

test('network failure becomes a friendly message, not "Failed to fetch"', async () => {
  configureHttp({ baseUrl: 'http://api.test', fetchImpl: (async () => { throw new TypeError('Failed to fetch'); }) as typeof fetch });
  await assert.rejects(request('/x'), (e: unknown) => e instanceof ApiError && e.message === MESSAGES.network);
});

test('an HTML 502 from a proxy is hidden behind the generic message', async () => {
  setup(() => new Response('<html><h1>502 Bad Gateway</h1>nginx/1.2</html>', { status: 502 }));
  await assert.rejects(request('/x'), (e: unknown) => e instanceof ApiError && e.message === MESSAGES.server && !/nginx|502/.test(e.message));
});

test('204 responses resolve to undefined', async () => {
  setup(() => new Response(null, { status: 204 }));
  assert.equal(await request('/auth/logout', { method: 'POST', auth: false }), undefined);
});
