import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { EmptyState } from './Feedback.jsx';
export function DataTable({ rows, columns, rowKey, emptyTitle, emptyHint, caption }) {
    if (rows.length === 0)
        return _jsx(EmptyState, { title: emptyTitle, hint: emptyHint });
    return (_jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "table", style: { '--cols': columns.length }, children: [caption && _jsx("caption", { className: "sr-only", children: caption }), _jsx("thead", { children: _jsx("tr", { children: columns.map((c) => (_jsx("th", { scope: "col", className: c.align === 'right' ? 'is-right' : '', children: c.header }, c.header))) }) }), _jsx("tbody", { children: rows.map((row) => (_jsx("tr", { children: columns.map((c) => (_jsx("td", { "data-label": c.header, className: `${c.align === 'right' ? 'is-right' : ''} ${c.className ?? ''}`.trim(), children: c.cell(row) }, c.header))) }, rowKey(row)))) })] }) }));
}
