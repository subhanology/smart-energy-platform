import { jsx as _jsx } from "react/jsx-runtime";
import { useEffect } from 'react';
import { EmptyState, LoadingBlock } from './../components/Feedback.jsx';
import { useAuth } from './../features/auth/AuthContext.jsx';
import { can } from './../lib/permissions.js';
import { Link, navigate, useLocation } from './../lib/router.jsx';
import { AppShell } from './AppShell.jsx';
import { privateRoutes, publicRoutes } from './routes.jsx';
function RedirectToLogin({ from }) {
    useEffect(() => {
        navigate(from === '/' ? '/login' : `/login?next=${encodeURIComponent(from)}`, { replace: true });
    }, [from]);
    return null;
}
export function App() {
    const { status, user } = useAuth();
    const { pathname, query } = useLocation();
    const publicRoute = publicRoutes.find((r) => r.path === pathname);
    const privateRoute = privateRoutes.find((r) => r.path === pathname);
    useEffect(() => {
        const title = (publicRoute ?? privateRoute)?.title;
        document.title = title ? `${title} · Smart Energy` : 'Smart Energy';
    }, [publicRoute, privateRoute]);
    if (status === 'loading')
        return _jsx("div", { className: "state state--page", children: _jsx(LoadingBlock, { label: "Loading your workspace\u2026" }) });
    if (publicRoute)
        return publicRoute.element;
    if (status === 'unauthenticated')
        return _jsx(RedirectToLogin, { from: pathname + (query.size ? `?${query.toString()}` : '') });
    if (!privateRoute) {
        return (_jsx(AppShell, { children: _jsx(EmptyState, { title: "Page not found", hint: "The page you\u2019re looking for doesn\u2019t exist.", action: _jsx(Link, { to: "/", className: "btn btn--primary btn--md", children: "Go to dashboard" }) }) }));
    }
    if (privateRoute.permission && !can(user?.role, privateRoute.permission)) {
        return (_jsx(AppShell, { children: _jsx(EmptyState, { title: "You don\u2019t have access to this page", hint: "Contact your organization support if you need help.", action: _jsx(Link, { to: "/", className: "btn btn--primary btn--md", children: "Go to dashboard" }) }) }));
    }
    return _jsx(AppShell, { children: privateRoute.element });
}
