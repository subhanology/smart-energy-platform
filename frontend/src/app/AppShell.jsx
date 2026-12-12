import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { Button } from './../components/Button.jsx';
import { useAuth } from './../features/auth/AuthContext.jsx';
import { humanize } from './../lib/format.js';
import { can } from './../lib/permissions.js';
import { Link, useLocation } from './../lib/router.jsx';
import { privateRoutes } from './routes.jsx';
const GROUPS = ['Overview', 'Organization', 'Energy', 'Finance'];
export function AppShell({ children }) {
    const { user, organization, logout } = useAuth();
    const { pathname } = useLocation();
    const [open, setOpen] = useState(false);
    const [signingOut, setSigningOut] = useState(false);
    useEffect(() => setOpen(false), [pathname]);
    const visible = privateRoutes.filter((r) => r.group && (!r.permission || can(user?.role, r.permission)));
    return (_jsxs("div", { className: "shell", children: [_jsxs("aside", { className: `sidebar ${open ? 'is-open' : ''}`, "aria-label": "Main navigation", children: [_jsx("div", { className: "brand", children: "Smart Energy" }), _jsx("nav", { children: GROUPS.map((group) => {
                            const items = visible.filter((r) => r.group === group);
                            if (items.length === 0)
                                return null;
                            return (_jsxs("div", { className: "nav-group", children: [_jsx("p", { className: "nav-group__title", children: group }), items.map((r) => (_jsx(Link, { to: r.path, className: `nav-link ${pathname === r.path ? 'is-active' : ''}`, "aria-current": pathname === r.path ? 'page' : undefined, children: r.title }, r.path)))] }, group));
                        }) })] }), open && _jsx("div", { className: "scrim", onClick: () => setOpen(false), "aria-hidden": "true" }), _jsxs("div", { className: "shell__main", children: [_jsxs("header", { className: "topbar", children: [_jsx("button", { type: "button", className: "icon-btn menu-btn", "aria-label": "Open navigation", "aria-expanded": open, onClick: () => setOpen((o) => !o), children: "\u2630" }), _jsx("span", { className: "topbar__org", children: organization?.name }), _jsxs("div", { className: "topbar__user", children: [_jsxs("div", { className: "topbar__who", children: [_jsx("strong", { children: user?.fullName }), _jsx("span", { className: "muted small", children: user ? humanize(user.role) : '' })] }), _jsx(Button, { variant: "secondary", size: "sm", loading: signingOut, onClick: async () => { setSigningOut(true); await logout(); }, children: "Sign out" })] })] }), _jsx("main", { className: "content", id: "content", children: children })] })] }));
}
