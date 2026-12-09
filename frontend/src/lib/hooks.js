import { useCallback, useEffect, useRef, useState } from 'react';
import { asApiError } from './errors.js';
/**
 * Loads data on mount and whenever `deps` change. Keeps the previous data on screen while
 * refreshing, ignores out-of-date responses, and exposes `reload()` for manual refresh.
 */
export function useAsync(load, deps) {
    const [state, setState] = useState({ data: undefined, error: undefined, loading: true });
    const [tick, setTick] = useState(0);
    const loadRef = useRef(load);
    loadRef.current = load;
    useEffect(() => {
        const controller = new AbortController();
        setState((s) => ({ ...s, loading: true, error: undefined }));
        loadRef.current(controller.signal).then((data) => { if (!controller.signal.aborted)
            setState({ data, error: undefined, loading: false }); }, (err) => { if (!controller.signal.aborted)
            setState((s) => ({ data: s.data, error: asApiError(err), loading: false })); });
        return () => controller.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [...deps, tick]);
    const reload = useCallback(() => setTick((t) => t + 1), []);
    return { ...state, reload };
}
/** Wraps a mutation: tracks pending state and the last error, and never throws into the caller. */
export function useAction(action) {
    const [pending, setPending] = useState(false);
    const [error, setError] = useState(null);
    const actionRef = useRef(action);
    actionRef.current = action;
    const run = useCallback(async (...args) => {
        setPending(true);
        setError(null);
        try {
            const data = await actionRef.current(...args);
            setPending(false);
            return { ok: true, data };
        }
        catch (e) {
            const err = asApiError(e);
            setPending(false);
            setError(err);
            return { ok: false, error: err };
        }
    }, []);
    const reset = useCallback(() => setError(null), []);
    return { run, pending, error, fieldErrors: error?.fieldErrors ?? {}, reset };
}
/** Controlled-form helper: `bind('name')` gives value + onChange for inputs, selects and textareas. */
export function useFormState(initial) {
    const [values, setValues] = useState(initial);
    const bind = (key) => ({
        name: String(key),
        value: values[key],
        onChange: (e) => setValues((v) => ({ ...v, [key]: e.target.value })),
    });
    const set = (key, value) => setValues((v) => ({ ...v, [key]: value }));
    return { values, bind, set, setValues };
}
/** Removes blank strings so optional fields are omitted instead of sent as "". */
export function omitEmpty(obj) {
    return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== '' && v !== undefined));
}
/** Returns `value` after it has stopped changing for `delayMs` (keeps search boxes from firing a request per keystroke). */
export function useDebounced(value, delayMs = 300) {
    const [debounced, setDebounced] = useState(value);
    useEffect(() => {
        const id = setTimeout(() => setDebounced(value), delayMs);
        return () => clearTimeout(id);
    }, [value, delayMs]);
    return debounced;
}
