import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export function PageHeader({ title, actions }) {
    return (_jsxs("header", { className: "page-header", children: [_jsx("div", { children: _jsx("h1", { children: title }) }), actions && _jsx("div", { className: "row", children: actions })] }));
}
