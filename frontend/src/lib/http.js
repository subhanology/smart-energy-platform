import { apiErrorFromResponse, networkError } from './errors.js';
let config = { baseUrl: '' };
let accessToken = null;
let onSessionLost = null;
let refreshInFlight = null;
export function configureHttp(next) {
    config = next;
}
export function setAccessToken(token) {
    accessToken = token;
}
export function setSessionLostHandler(handler) {
    onSessionLost = handler;
}
/** Test helper. */
export function resetHttpState() {
    accessToken = null;
    onSessionLost = null;
    refreshInFlight = null;
}
const doFetch = (url, init) => (config.fetchImpl ?? fetch)(url, init);
async function parseBody(res) {
    if (res.status === 204)
        return undefined;
    const text = await res.text().catch(() => '');
    if (!text)
        return undefined;
    try {
        return JSON.parse(text);
    }
    catch {
        return undefined; // HTML error pages, proxies, etc. are deliberately discarded
    }
}
async function rawRequest(path, init) {
    let res;
    try {
        res = await doFetch(config.baseUrl + path, { ...init, credentials: 'include' });
    }
    catch {
        throw networkError();
    }
    return { res, body: await parseBody(res) };
}
/**
 * Exchanges the refresh cookie for a new access token. Concurrent callers share one request:
 * the backend rotates refresh tokens, so two parallel refreshes would invalidate each other.
 */
export function refreshSession() {
    if (!refreshInFlight) {
        refreshInFlight = (async () => {
            try {
                const { res, body } = await rawRequest('/auth/refresh', { method: 'POST' });
                if (!res.ok)
                    return null;
                const session = body;
                setAccessToken(session.accessToken);
                return session;
            }
            catch {
                return null;
            }
            finally {
                // Cleared on the next tick so callers already awaiting it still receive the shared result.
                setTimeout(() => { refreshInFlight = null; }, 0);
            }
        })();
    }
    return refreshInFlight;
}
function buildUrl(path, query) {
    if (!query)
        return path;
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query))
        if (v !== undefined && v !== null && v !== '')
            params.set(k, String(v));
    const qs = params.toString();
    return qs ? `${path}?${qs}` : path;
}
export async function request(path, options = {}) {
    const { method = 'GET', body, query, auth = true, signal } = options;
    const url = buildUrl(path, query);
    const attempt = () => {
        const headers = {};
        let payload;
        if (body instanceof FormData)
            payload = body;
        else if (body !== undefined) {
            headers['Content-Type'] = 'application/json';
            payload = JSON.stringify(body);
        }
        if (auth && accessToken)
            headers.Authorization = `Bearer ${accessToken}`;
        return rawRequest(url, { method, headers, body: payload, signal });
    };
    let { res, body: data } = await attempt();
    if (res.status === 401 && auth) {
        const renewed = await refreshSession();
        if (renewed) {
            ({ res, body: data } = await attempt());
        }
        else {
            setAccessToken(null);
            onSessionLost?.();
        }
    }
    if (!res.ok)
        throw apiErrorFromResponse(res.status, data);
    return data;
}
