import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { getErrorMessage } from './../lib/errors.js';
import { humanize } from './../lib/format.js';
import { Button } from './Button.jsx';
export function Alert({ tone = 'info', children }) {
    return _jsx("div", { className: `alert alert--${tone}`, role: tone === 'error' ? 'alert' : 'status', children: children });
}
export const Spinner = () => _jsx("span", { className: "spinner", role: "status", "aria-label": "Loading" });
export function LoadingBlock({ label = 'Loading…' }) {
    return (_jsxs("div", { className: "state", role: "status", children: [_jsx(Spinner, {}), _jsx("p", { className: "muted", children: label })] }));
}
export function EmptyState({ title, hint, action }) {
    return (_jsxs("div", { className: "state", children: [_jsx("p", { className: "state__title", children: title }), hint && _jsx("p", { className: "muted", children: hint }), action] }));
}
export function ErrorState({ error, onRetry }) {
    return (_jsxs("div", { className: "state", role: "alert", children: [_jsx("p", { className: "state__title", children: "We couldn\u2019t load this" }), _jsx("p", { className: "muted", children: getErrorMessage(error) }), onRetry && _jsx(Button, { variant: "secondary", onClick: onRetry, children: "Try again" })] }));
}
const TONES = {
    ACTIVE: 'green', VALID: 'green',
    UNDER_MAINTENANCE: 'amber', NEEDS_REVIEW: 'amber',
    INACTIVE: 'gray', MAIN: 'gray', SUBMETER: 'gray',
    REJECTED: 'red',
};
export function Badge({ value, label }) {
    return _jsx("span", { className: `badge badge--${TONES[value] ?? 'gray'}`, children: label ?? humanize(value) });
}
