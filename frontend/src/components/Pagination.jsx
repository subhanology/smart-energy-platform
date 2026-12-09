import { jsxs as _jsxs, jsx as _jsx } from "react/jsx-runtime";
import { Button } from './Button.jsx';
export function Pagination({ page, pageSize, total, onChange }) {
    const pages = Math.max(1, Math.ceil(total / pageSize));
    if (total <= pageSize)
        return _jsxs("p", { className: "muted pagination__info", children: [total, " ", total === 1 ? 'record' : 'records'] });
    const from = (page - 1) * pageSize + 1;
    const to = Math.min(total, page * pageSize);
    return (_jsxs("nav", { className: "pagination", "aria-label": "Pagination", children: [_jsxs("span", { className: "muted", children: [from, "\u2013", to, " of ", total] }), _jsxs("div", { className: "row", children: [_jsx(Button, { variant: "secondary", size: "sm", disabled: page <= 1, onClick: () => onChange(page - 1), children: "Previous" }), _jsxs("span", { className: "muted", children: ["Page ", page, " of ", pages] }), _jsx(Button, { variant: "secondary", size: "sm", disabled: page >= pages, onClick: () => onChange(page + 1), children: "Next" })] })] }));
}
