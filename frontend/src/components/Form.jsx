import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** Wraps a control with its label, hint and inline error. The label element makes the association implicit. */
export function Field({ label, error, hint, required, children, className = '' }) {
    return (_jsxs("label", { className: `field ${error ? 'field--invalid' : ''} ${className}`.trim(), children: [_jsxs("span", { className: "field__label", children: [label, required && _jsx("span", { "aria-hidden": "true", className: "field__required", children: " *" })] }), children, hint && !error && _jsx("span", { className: "field__hint", children: hint }), error && _jsx("span", { className: "field__error", role: "alert", children: error })] }));
}
export const TextInput = (props) => _jsx("input", { className: "input", ...props });
export const SelectInput = ({ children, ...props }) => (_jsx("select", { className: "input", ...props, children: children }));
export const TextArea = (props) => _jsx("textarea", { className: "input", rows: 3, ...props });
/** Form-level error that is not tied to one field (e.g. a rule violation or server problem). */
export function FormError({ error }) {
    if (!error)
        return null;
    // When every problem was attached to a field, the summary line is enough.
    return _jsx("div", { className: "alert alert--error", role: "alert", children: error.message });
}
export function FormGrid({ children }) {
    return _jsx("div", { className: "form-grid", children: children });
}
