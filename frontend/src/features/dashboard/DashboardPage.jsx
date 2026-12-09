import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { organizationApi } from '../../api/organization.api';
import { readingsApi } from '../../api/readings.api';
import { Alert, ErrorState, LoadingBlock } from './../../components/Feedback.jsx';
import { PageHeader } from './../../components/PageHeader.jsx';
import { useAsync } from './../../lib/hooks.js';
import { Link } from './../../lib/router.jsx';
import { useAuth } from './../auth/AuthContext.jsx';
export function DashboardPage() {
    const { user, organization } = useAuth();
    const org = useAsync((s) => organizationApi.get(s), []);
    const review = useAsync((s) => readingsApi.list({ status: 'NEEDS_REVIEW', pageSize: 1 }, s), []);
    if (org.loading && !org.data)
        return _jsx(LoadingBlock, {});
    if (org.error && !org.data)
        return _jsx(ErrorState, { error: org.error, onRetry: org.reload });
    const counts = org.data?._count;
    const needsReview = review.data?.total ?? 0;
    const tiles = [
        { label: 'Buildings', value: counts?.buildings, to: '/buildings' },
        { label: 'Departments', value: counts?.departments, to: '/departments' },
        { label: 'Meters', value: counts?.meters, to: '/meters' },
        { label: 'Users', value: counts?.users, to: '/users' },
    ];
    return (_jsxs(_Fragment, { children: [_jsx(PageHeader, { title: `Welcome, ${user?.fullName.split(' ')[0] ?? ''}`, description: organization?.name }), needsReview > 0 && (_jsxs(Alert, { tone: "warning", children: [needsReview, " ", needsReview === 1 ? 'reading needs' : 'readings need', " review. ", _jsx(Link, { to: "/readings?status=NEEDS_REVIEW", children: "Review now" })] })), _jsx("div", { className: "tiles", children: tiles.map((t) => {
                    const body = (_jsxs(_Fragment, { children: [_jsx("span", { className: "tile__value", children: t.value ?? '—' }), _jsx("span", { className: "tile__label", children: t.label })] }));
                    return t.to ? _jsx(Link, { to: t.to, className: "tile", children: body }, t.label) : _jsx("div", { className: "tile", children: body }, t.label);
                }) })] }));
}
