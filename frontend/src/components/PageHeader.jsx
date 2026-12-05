import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export function PageHeader({ title, description, actions }) {
    return (_jsxs("header", { className: "page-header", children: [_jsxs("div", { children: [_jsx("h1", { children: title }), description && _jsx("p", { className: "muted", children: description })] }), actions && _jsx("div", { className: "row", children: actions })] }));
}
