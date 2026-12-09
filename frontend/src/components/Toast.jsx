import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
const ToastContext = createContext(null);
let nextId = 1;
export function ToastProvider({ children }) {
    const [items, setItems] = useState([]);
    const push = useCallback((tone, message) => {
        const id = nextId++;
        setItems((list) => [...list, { id, tone, message }]);
        setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), tone === 'error' ? 8000 : 4500);
    }, []);
    const api = useMemo(() => ({ success: (m) => push('success', m), error: (m) => push('error', m) }), [push]);
    return (_jsxs(ToastContext.Provider, { value: api, children: [children, _jsx("div", { className: "toasts", "aria-live": "polite", children: items.map((t) => (_jsxs("div", { className: `toast toast--${t.tone}`, role: t.tone === 'error' ? 'alert' : 'status', children: [_jsx("span", { children: t.message }), _jsx("button", { type: "button", className: "icon-btn", "aria-label": "Dismiss", onClick: () => setItems((l) => l.filter((x) => x.id !== t.id)), children: "\u00D7" })] }, t.id))) })] }));
}
export function useToast() {
    const ctx = useContext(ToastContext);
    if (!ctx)
        throw new Error('useToast must be used inside <ToastProvider>');
    return ctx;
}
