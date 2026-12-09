import { jsx as _jsx } from "react/jsx-runtime";
import { useMemo, useSyncExternalStore } from 'react';
/**
 * Minimal History-API router (no dependency). Routes are plain paths; filters/params travel in the
 * query string. If the project later adopts react-router, only this file and routes.tsx change.
 */
const listeners = new Set();
const notify = () => listeners.forEach((l) => l());
function subscribe(listener) {
    listeners.add(listener);
    window.addEventListener('popstate', listener);
    return () => {
        listeners.delete(listener);
        window.removeEventListener('popstate', listener);
    };
}
const snapshot = () => window.location.pathname + window.location.search;
export function navigate(to, options = {}) {
    if (to === snapshot())
        return;
    window.history[options.replace ? 'replaceState' : 'pushState'](null, '', to);
    window.scrollTo(0, 0);
    notify();
}
export function useNavigate() {
    return navigate;
}
export function useLocation() {
    const current = useSyncExternalStore(subscribe, snapshot);
    return useMemo(() => {
        const url = new URL(current, window.location.origin);
        return { pathname: url.pathname.replace(/\/+$/, '') || '/', query: url.searchParams };
    }, [current]);
}
export function Link({ to, onClick, ...rest }) {
    const handle = (e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
            return;
        e.preventDefault();
        navigate(to);
    };
    return _jsx("a", { href: to, onClick: handle, ...rest });
}
