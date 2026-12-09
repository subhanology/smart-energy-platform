import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export function Button({ variant = 'primary', size = 'md', loading = false, disabled, className = '', children, type = 'button', ...rest }) {
    return (_jsxs("button", { type: type, className: `btn btn--${variant} btn--${size} ${className}`.trim(), disabled: disabled || loading, "aria-busy": loading || undefined, ...rest, children: [loading && _jsx("span", { className: "spinner spinner--inline", "aria-hidden": "true" }), children] }));
}
