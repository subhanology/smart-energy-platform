import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { alertsApi } from '../../api/alerts.api';
import { metersApi } from '../../api/meters.api';
import { structureApi } from '../../api/structure.api';
import { Button } from '../../components/Button';
import { ErrorState, LoadingBlock } from '../../components/Feedback';
import { Field, SelectInput, TextInput } from '../../components/Form';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
const emptyRule = { name: '', targetType: 'DEPARTMENT', departmentId: '', period: 'DAILY', threshold: 1000, severity: 'WARNING', cooldownMinutes: 1440 };
export function AlertsPage() {
    const toast = useToast();
    const [alerts, setAlerts] = useState([]);
    const [rules, setRules] = useState([]);
    const [notifications, setNotifications] = useState([]);
    const [buildings, setBuildings] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [meters, setMeters] = useState([]);
    const [form, setForm] = useState(emptyRule);
    const [showForm, setShowForm] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [filter, setFilter] = useState('');
    const load = async () => {
        setLoading(true);
        setError('');
        try {
            const [a, r, b, d, m, n] = await Promise.all([alertsApi.list(filter || undefined), alertsApi.rules(), structureApi.listBuildings(), structureApi.listDepartments(), metersApi.list({ status: 'ACTIVE' }), alertsApi.notifications()]);
            setAlerts(a);
            setRules(r);
            setBuildings(b);
            setDepartments(d);
            setMeters(m);
            setNotifications(n);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : 'Unable to load alerts.');
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => { void load(); }, [filter]);
    const set = (key, value) => setForm(old => ({ ...old, [key]: value }));
    const saveRule = async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
            const payload = { ...form, threshold: Number(form.threshold), cooldownMinutes: Number(form.cooldownMinutes),
                meterId: form.targetType === 'METER' ? form.meterId : undefined,
                buildingId: form.targetType === 'BUILDING' ? form.buildingId : undefined,
                departmentId: form.targetType === 'DEPARTMENT' ? form.departmentId : undefined };
            await alertsApi.createRule(payload);
            toast.success('Threshold rule created.');
            setForm(emptyRule);
            setShowForm(false);
            await load();
        }
        catch (e) {
            toast.error(e instanceof Error ? e.message : 'Unable to save threshold rule.');
        }
        finally {
            setBusy(false);
        }
    };
    const evaluate = async () => { setBusy(true); try {
        const r = await alertsApi.evaluate();
        toast.success(`Evaluation complete: ${r.generatedAlerts} new alert(s).`);
        await load();
    }
    catch (e) {
        toast.error(e instanceof Error ? e.message : 'Evaluation failed.');
    }
    finally {
        setBusy(false);
    } };
    const changeStatus = async (alert, status) => { try {
        await alertsApi.update(alert.id, { status, note: status === 'RESOLVED' ? 'Resolved from the alerts dashboard.' : undefined });
        toast.success('Alert updated.');
        await load();
    }
    catch (e) {
        toast.error(e instanceof Error ? e.message : 'Unable to update alert.');
    } };
    return _jsxs(_Fragment, { children: [_jsx(PageHeader, { title: "Thresholds & alerts", description: "Configure energy limits, review generated alerts, and track resolution.", actions: _jsxs(_Fragment, { children: [_jsx(Button, { variant: "secondary", onClick: () => setShowForm(v => !v), children: showForm ? 'Close form' : 'Add threshold' }), _jsx(Button, { onClick: () => void evaluate(), loading: busy, children: "Evaluate now" })] }) }), showForm && _jsxs("section", { className: "billing-panel", children: [_jsx("h2", { children: "New consumption threshold" }), _jsxs("form", { className: "budget-form", onSubmit: saveRule, children: [_jsx(Field, { label: "Rule name", required: true, children: _jsx(TextInput, { required: true, minLength: 3, value: form.name, onChange: e => set('name', e.target.value), placeholder: "Engineering Block daily limit" }) }), _jsx(Field, { label: "Applies to", children: _jsxs(SelectInput, { value: form.targetType, onChange: e => set('targetType', e.target.value), children: [_jsx("option", { value: "METER", children: "Meter" }), _jsx("option", { value: "BUILDING", children: "Building" }), _jsx("option", { value: "DEPARTMENT", children: "Department" })] }) }), form.targetType === 'METER' && _jsx(Field, { label: "Meter", required: true, children: _jsxs(SelectInput, { required: true, value: form.meterId ?? '', onChange: e => set('meterId', e.target.value), children: [_jsx("option", { value: "", children: "Select meter" }), meters.map(m => _jsxs("option", { value: m.id, children: [m.name, " \u00B7 ", m.meterIdentifier] }, m.id))] }) }), form.targetType === 'BUILDING' && _jsx(Field, { label: "Building", required: true, children: _jsxs(SelectInput, { required: true, value: form.buildingId ?? '', onChange: e => set('buildingId', e.target.value), children: [_jsx("option", { value: "", children: "Select building" }), buildings.map(b => _jsx("option", { value: b.id, children: b.name }, b.id))] }) }), form.targetType === 'DEPARTMENT' && _jsx(Field, { label: "Department", required: true, children: _jsxs(SelectInput, { required: true, value: form.departmentId ?? '', onChange: e => set('departmentId', e.target.value), children: [_jsx("option", { value: "", children: "Select department" }), departments.map(d => _jsxs("option", { value: d.id, children: [d.name, " \u00B7 ", d.code] }, d.id))] }) }), _jsx(Field, { label: "Evaluation period", children: _jsxs(SelectInput, { value: form.period, onChange: e => set('period', e.target.value), children: [_jsx("option", { value: "DAILY", children: "Daily" }), _jsx("option", { value: "WEEKLY", children: "Weekly" }), _jsx("option", { value: "MONTHLY", children: "Monthly" })] }) }), _jsx(Field, { label: "Consumption threshold", required: true, children: _jsx(TextInput, { required: true, type: "number", min: "0.0001", step: "0.01", value: String(form.threshold), onChange: e => set('threshold', Number(e.target.value)) }) }), _jsx(Field, { label: "Severity", children: _jsxs(SelectInput, { value: form.severity, onChange: e => set('severity', e.target.value), children: [_jsx("option", { value: "INFO", children: "Info" }), _jsx("option", { value: "WARNING", children: "Warning" }), _jsx("option", { value: "CRITICAL", children: "Critical" })] }) }), _jsx(Field, { label: "Duplicate cooldown (minutes)", children: _jsx(TextInput, { type: "number", min: "0", max: "10080", value: String(form.cooldownMinutes), onChange: e => set('cooldownMinutes', Number(e.target.value)) }) }), _jsxs("div", { className: "budget-form__wide", children: [_jsx("p", { className: "muted small", children: "Only valid consumption intervals are evaluated. For buildings and departments, submeter readings are preferred when available to prevent double-counting." }), _jsx(Button, { type: "submit", loading: busy, children: "Save threshold rule" })] })] })] }), loading ? _jsx(LoadingBlock, {}) : error ? _jsx(ErrorState, { error: error, onRetry: load }) : _jsxs(_Fragment, { children: [_jsxs("section", { className: "monitor-kpis", children: [_jsxs("article", { className: "monitor-kpi", children: [_jsx("span", { children: "Open alerts" }), _jsx("strong", { children: alerts.filter(a => a.status !== 'RESOLVED').length }), _jsx("small", { children: "Requires attention" })] }), _jsxs("article", { className: "monitor-kpi", children: [_jsx("span", { children: "Critical" }), _jsx("strong", { children: alerts.filter(a => a.severity === 'CRITICAL' && a.status !== 'RESOLVED').length }), _jsx("small", { children: "Unresolved critical alerts" })] }), _jsxs("article", { className: "monitor-kpi", children: [_jsx("span", { children: "Active rules" }), _jsx("strong", { children: rules.filter(r => r.enabled).length }), _jsx("small", { children: "Consumption thresholds" })] })] }), _jsxs("section", { className: "billing-panel", children: [_jsxs("div", { className: "monitor-panel__head", children: [_jsx("h2", { children: "In-app notifications" }), _jsxs("span", { className: "muted small", children: [notifications.filter(n => !n.readAt).length, " unread"] })] }), notifications.length === 0 ? _jsx("p", { className: "muted small", children: "No notifications yet." }) : _jsx("div", { className: "billing-history", children: notifications.slice(0, 8).map(n => _jsxs("div", { children: [_jsxs("span", { children: [_jsx("strong", { children: n.title }), _jsx("br", {}), _jsx("small", { children: n.message })] }), _jsxs("span", { children: [!n.readAt && _jsx(Button, { size: "sm", variant: "ghost", onClick: async () => { await alertsApi.markRead(n.id); await load(); }, children: "Mark read" }), _jsx("br", {}), _jsx("small", { children: new Date(n.createdAt).toLocaleString() })] })] }, n.id)) })] }), _jsxs("section", { className: "billing-panel", children: [_jsxs("div", { className: "monitor-panel__head", children: [_jsx("h2", { children: "Alert history" }), _jsx(Field, { label: "Status", children: _jsxs(SelectInput, { value: filter, onChange: e => setFilter(e.target.value), children: [_jsx("option", { value: "", children: "All statuses" }), _jsx("option", { value: "OPEN", children: "Open" }), _jsx("option", { value: "ACKNOWLEDGED", children: "Acknowledged" }), _jsx("option", { value: "INVESTIGATING", children: "Investigating" }), _jsx("option", { value: "RESOLVED", children: "Resolved" })] }) })] }), alerts.length === 0 ? _jsx("div", { className: "monitor-empty", children: "No alerts found. Create a threshold rule and select Evaluate now, or add a valid meter reading to trigger automatic evaluation." }) :
                                _jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Alert" }), _jsx("th", { children: "Severity" }), _jsx("th", { children: "Status" }), _jsx("th", { children: "Observed / threshold" }), _jsx("th", { children: "Created" }), _jsx("th", { children: "Actions" })] }) }), _jsx("tbody", { children: alerts.map(a => _jsxs("tr", { children: [_jsxs("td", { children: [_jsx("strong", { children: a.title }), _jsx("div", { className: "muted small", children: a.description })] }), _jsx("td", { children: _jsx("span", { className: `badge ${a.severity === 'CRITICAL' ? 'badge--red' : a.severity === 'WARNING' ? 'badge--amber' : 'badge--green'}`, children: a.severity }) }), _jsx("td", { children: a.status.replaceAll('_', ' ') }), _jsxs("td", { children: [a.observedValue ?? '—', " / ", a.thresholdValue ?? '—'] }), _jsx("td", { children: new Date(a.createdAt).toLocaleString() }), _jsx("td", { children: _jsxs("div", { className: "row", children: [a.status === 'OPEN' && _jsx(Button, { size: "sm", variant: "secondary", onClick: () => void changeStatus(a, 'ACKNOWLEDGED'), children: "Acknowledge" }), a.status !== 'RESOLVED' && _jsx(Button, { size: "sm", onClick: () => void changeStatus(a, 'RESOLVED'), children: "Resolve" })] }) })] }, a.id)) })] }) })] }), _jsxs("section", { className: "billing-panel", children: [_jsx("h2", { children: "Configured threshold rules" }), rules.length === 0 ? _jsx("p", { className: "muted small", children: "No threshold rules configured." }) : _jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Rule" }), _jsx("th", { children: "Target" }), _jsx("th", { children: "Period" }), _jsx("th", { children: "Threshold" }), _jsx("th", { children: "Severity" }), _jsx("th", { children: "Enabled" })] }) }), _jsx("tbody", { children: rules.map(r => _jsxs("tr", { children: [_jsx("td", { children: r.name }), _jsx("td", { children: r.targetType }), _jsx("td", { children: r.period }), _jsx("td", { children: r.threshold }), _jsx("td", { children: r.severity }), _jsx("td", { children: _jsx("input", { "aria-label": `Enable ${r.name}`, type: "checkbox", checked: r.enabled, onChange: async (e) => { await alertsApi.updateRule(r.id, { enabled: e.target.checked }); await load(); } }) })] }, r.id)) })] }) })] })] }), _jsxs("div", { className: "billing-note", children: [_jsx("strong", { children: "Budget alerts" }), _jsx("p", { children: "Department budgets are evaluated alongside consumption rules. Repeated unresolved conditions are suppressed, and generated alerts create in-app notifications for active users in the organization." })] })] });
}
