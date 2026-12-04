import { type DependencyList, useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, asApiError } from './errors';

interface AsyncState<T> {
  data: T | undefined;
  error: ApiError | undefined;
  loading: boolean;
}

/**
 * Loads data on mount and whenever `deps` change. Keeps the previous data on screen while
 * refreshing, ignores out-of-date responses, and exposes `reload()` for manual refresh.
 */
export function useAsync<T>(load: (signal: AbortSignal) => Promise<T>, deps: DependencyList) {
  const [state, setState] = useState<AsyncState<T>>({ data: undefined, error: undefined, loading: true });
  const [tick, setTick] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: undefined }));
    loadRef.current(controller.signal).then(
      (data) => { if (!controller.signal.aborted) setState({ data, error: undefined, loading: false }); },
      (err: unknown) => { if (!controller.signal.aborted) setState((s) => ({ data: s.data, error: asApiError(err), loading: false })); },
    );
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

export type ActionResult<R> = { ok: true; data: R } | { ok: false; error: ApiError };

/** Wraps a mutation: tracks pending state and the last error, and never throws into the caller. */
export function useAction<A extends unknown[], R>(action: (...args: A) => Promise<R>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const actionRef = useRef(action);
  actionRef.current = action;

  const run = useCallback(async (...args: A): Promise<ActionResult<R>> => {
    setPending(true);
    setError(null);
    try {
      const data = await actionRef.current(...args);
      setPending(false);
      return { ok: true, data };
    } catch (e) {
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
export function useFormState<T extends Record<string, string>>(initial: T) {
  const [values, setValues] = useState<T>(initial);
  const bind = <K extends keyof T>(key: K) => ({
    name: String(key),
    value: values[key],
    onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [key]: e.target.value })),
  });
  const set = <K extends keyof T>(key: K, value: string) => setValues((v) => ({ ...v, [key]: value }));
  return { values, bind, set, setValues };
}

/** Removes blank strings so optional fields are omitted instead of sent as "". */
export function omitEmpty<T extends Record<string, unknown>>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== '' && v !== undefined)) as Partial<T>;
}

/** Returns `value` after it has stopped changing for `delayMs` (keeps search boxes from firing a request per keystroke). */
export function useDebounced<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}
