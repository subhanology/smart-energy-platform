import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { alertsApi } from '../../api/alerts.api';
import { metersApi } from '../../api/meters.api';
import { structureApi } from '../../api/structure.api';
import { Button } from './../../components/Button.jsx';
import { ErrorState, LoadingBlock } from './../../components/Feedback.jsx';
import { Field, SelectInput, TextInput } from './../../components/Form.jsx';
import { PageHeader } from './../../components/PageHeader.jsx';
import { useToast } from './../../components/Toast.jsx';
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
    const [evaluationResult, setEvaluationResult] = useState(null);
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
            setNotifications(n.filter(item => !item.readAt));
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
        setEvaluationResult(r);
        toast.success(`Evaluation complete: ${r.generatedAlerts} new alert(s) generated.`);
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
    return _jsxs(_Fragment, { children: [_jsx(PageHeader, { title: "Thresholds & alerts", actions: _jsxs(_Fragment, { children: [_jsx(Button, { variant: "secondary", onClick: () => setShowForm(v => !v), children: showForm ? 'Close form' : 'Add threshold' }), _jsx(Button, { onClick: () => void evaluate(), loading: busy, children: "Evaluate now" })] }) }), showForm && _jsxs("section", { className: "billing-panel", children: [_jsx("h2", { children: "New consumption threshold" }), _jsxs("form", { className: "budget-form", onSubmit: saveRule, children: [_jsx(Field, { label: "Rule name", required: true, children: _jsx(TextInput, { required: true, minLength: 3, value: form.name, onChange: e => set('name', e.target.value), placeholder: "Engineering Block daily limit" }) }), _jsx(Field, { label: "Applies to", children: _jsxs(SelectInput, { value: form.targetType, onChange: e => set('targetType', e.target.value), children: [_jsx("option", { value: "METER", children: "Meter" }), _jsx("option", { value: "BUILDING", children: "Building" }), _jsx("option", { value: "DEPARTMENT", children: "Department" })] }) }), form.targetType === 'METER' && _jsx(Field, { label: "Meter", required: true, children: _jsxs(SelectInput, { required: true, value: form.meterId ?? '', onChange: e => set('meterId', e.target.value), children: [_jsx("option", { value: "", children: "Select meter" }), meters.map(m => _jsxs("option", { value: m.id, children: [m.name, " \u00B7 ", m.meterIdentifier] }, m.id))] }) }), form.targetType === 'BUILDING' && _jsx(Field, { label: "Building", required: true, children: _jsxs(SelectInput, { required: true, value: form.buildingId ?? '', onChange: e => set('buildingId', e.target.value), children: [_jsx("option", { value: "", children: "Select building" }), buildings.map(b => _jsx("option", { value: b.id, children: b.name }, b.id))] }) }), form.targetType === 'DEPARTMENT' && _jsx(Field, { label: "Department", required: true, children: _jsxs(SelectInput, { required: true, value: form.departmentId ?? '', onChange: e => set('departmentId', e.target.value), children: [_jsx("option", { value: "", children: "Select department" }), departments.map(d => _jsxs("option", { value: d.id, children: [d.name, " \u00B7 ", d.code] }, d.id))] }) }), _jsx(Field, { label: "Evaluation period", children: _jsxs(SelectInput, { value: form.period, onChange: e => set('period', e.target.value), children: [_jsx("option", { value: "DAILY", children: "Daily" }), _jsx("option", { value: "WEEKLY", children: "Weekly" }), _jsx("option", { value: "MONTHLY", children: "Monthly" })] }) }), _jsx(Field, { label: "Consumption threshold", required: true, children: _jsx(TextInput, { required: true, type: "number", min: "1", step: "1", value: String(form.threshold), onChange: e => set('threshold', Number(e.target.value)) }) }), _jsx(Field, { label: "Severity", children: _jsxs(SelectInput, { value: form.severity, onChange: e => set('severity', e.target.value), children: [_jsx("option", { value: "INFO", children: "Info" }), _jsx("option", { value: "WARNING", children: "Warning" }), _jsx("option", { value: "CRITICAL", children: "Critical" })] }) }), _jsx(Field, { label: "Duplicate cooldown (minutes)", children: _jsx(TextInput, { type: "number", min: "0", max: "10080", value: String(form.cooldownMinutes), onChange: e => set('cooldownMinutes', Number(e.target.value)) }) }), _jsx("div", { className: "budget-form__wide", children: _jsx(Button, { type: "submit", loading: busy, children: "Save threshold rule" }) })] })] }), loading ? _jsx(LoadingBlock, {}) : error ? _jsx(ErrorState, { error: error, onRetry: load }) : _jsxs(_Fragment, { children: [evaluationResult && _jsxs("section", { className: "billing-panel", children: [_jsxs("div", { className: "monitor-panel__head", children: [_jsx("h2", { children: "Last evaluation" }), _jsx(Button, { size: "sm", variant: "ghost", onClick: () => setEvaluationResult(null), children: "Dismiss" })] }), _jsxs("div", { className: "monitor-kpis", children: [_jsxs("article", { className: "monitor-kpi", children: [_jsx("span", { children: "Rules checked" }), _jsx("strong", { children: evaluationResult.evaluatedRules })] }), _jsxs("article", { className: "monitor-kpi", children: [_jsx("span", { children: "Budgets checked" }), _jsx("strong", { children: evaluationResult.evaluatedBudgets })] }), _jsxs("article", { className: "monitor-kpi", children: [_jsx("span", { children: "New alerts" }), _jsx("strong", { children: evaluationResult.generatedAlerts })] })] }), evaluationResult.generatedAlerts === 0 && _jsx("p", { className: "muted small", children: "No new alert was created. Check whether consumption reached the threshold, whether an unresolved alert already exists, or whether the duplicate cooldown is still active." })] }), _jsxs("section", { className: "monitor-kpis", children: [_jsxs("article", { className: "monitor-kpi", children: [_jsx("span", { children: "Open alerts" }), _jsx("strong", { children: alerts.filter(a => a.status !== 'RESOLVED').length }), _jsx("small", { children: "Requires attention" })] }), _jsxs("article", { className: "monitor-kpi", children: [_jsx("span", { children: "Critical" }), _jsx("strong", { children: alerts.filter(a => a.severity === 'CRITICAL' && a.status !== 'RESOLVED').length }), _jsx("small", { children: "Unresolved critical alerts" })] }), _jsxs("article", { className: "monitor-kpi", children: [_jsx("span", { children: "Active rules" }), _jsx("strong", { children: rules.filter(r => r.enabled).length }), _jsx("small", { children: "Consumption thresholds" })] })] }), _jsxs("section", { className: "billing-panel", children: [_jsxs("div", { className: "monitor-panel__head", children: [_jsx("h2", { children: "In-app notifications" }), _jsxs("span", { className: "muted small", children: [notifications.filter(n => !n.readAt).length, " unread"] })] }), notifications.length === 0 ? _jsx("p", { className: "muted small", children: "No unread notifications." }) : _jsx("div", { className: "billing-history", children: notifications.slice(0, 8).map(n => _jsxs("div", { children: [_jsxs("span", { children: [_jsx("strong", { children: n.title }), _jsx("br", {}), _jsx("small", { children: n.message })] }), _jsxs("span", { children: [_jsx(Button, { size: "sm", variant: "ghost", onClick: async () => { await alertsApi.markRead(n.id); setNotifications(current => current.filter(item => item.id !== n.id)); }, children: "Mark read" }), _jsx("br", {}), _jsx("small", { children: new Date(n.createdAt).toLocaleString() })] })] }, n.id)) })] }), _jsxs("section", { className: "billing-panel", children: [_jsxs("div", { className: "monitor-panel__head", children: [_jsx("h2", { children: "Alert history" }), _jsx(Field, { label: "Status", children: _jsxs(SelectInput, { value: filter, onChange: e => setFilter(e.target.value), children: [_jsx("option", { value: "", children: "All statuses" }), _jsx("option", { value: "OPEN", children: "Open" }), _jsx("option", { value: "ACKNOWLEDGED", children: "Acknowledged" }), _jsx("option", { value: "INVESTIGATING", children: "Investigating" }), _jsx("option", { value: "RESOLVED", children: "Resolved" })] }) })] }), alerts.length === 0 ? _jsx("div", { className: "monitor-empty", children: "No alerts found. Create a threshold rule and select Evaluate now, or add a valid meter reading to trigger automatic evaluation." }) :
                                _jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Alert" }), _jsx("th", { children: "Severity" }), _jsx("th", { children: "Status" }), _jsx("th", { children: "Observed / threshold" }), _jsx("th", { children: "Created" }), _jsx("th", { children: "Actions" })] }) }), _jsx("tbody", { children: alerts.map(a => _jsxs("tr", { children: [_jsxs("td", { "data-label": "Alert", children: [_jsx("strong", { children: a.title }), _jsx("div", { className: "muted small", children: a.description })] }), _jsx("td", { "data-label": "Severity", children: _jsx("span", { className: `badge ${a.severity === 'CRITICAL' ? 'badge--red' : a.severity === 'WARNING' ? 'badge--amber' : 'badge--green'}`, children: a.severity }) }), _jsx("td", { "data-label": "Status", children: a.status.replaceAll('_', ' ') }), _jsxs("td", { "data-label": "Observed / threshold", children: [a.observedValue ?? '—', " / ", a.thresholdValue ?? '—'] }), _jsx("td", { "data-label": "Created", children: new Date(a.createdAt).toLocaleString() }), _jsx("td", { "data-label": "Actions", children: _jsxs("div", { className: "row", children: [a.status === 'OPEN' && _jsx(Button, { size: "sm", variant: "secondary", onClick: () => void changeStatus(a, 'ACKNOWLEDGED'), children: "Acknowledge" }), a.status === 'ACKNOWLEDGED' && _jsx(Button, { size: "sm", variant: "secondary", onClick: () => void changeStatus(a, 'INVESTIGATING'), children: "Investigate" }), a.status !== 'RESOLVED' && _jsx(Button, { size: "sm", onClick: () => void changeStatus(a, 'RESOLVED'), children: "Resolve" }), a.status === 'RESOLVED' && _jsx(Button, { size: "sm", variant: "secondary", onClick: () => void changeStatus(a, 'OPEN'), children: "Reopen" })] }) })] }, a.id)) })] }) })] }), _jsxs("section", { className: "billing-panel", children: [_jsx("h2", { children: "Configured threshold rules" }), rules.length === 0 ? _jsx("p", { className: "muted small", children: "No threshold rules configured." }) : _jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Rule" }), _jsx("th", { children: "Target" }), _jsx("th", { children: "Period" }), _jsx("th", { children: "Threshold" }), _jsx("th", { children: "Severity" }), _jsx("th", { children: "Enabled" })] }) }), _jsx("tbody", { children: rules.map(r => _jsxs("tr", { children: [_jsx("td", { "data-label": "Rule", children: r.name }), _jsx("td", { "data-label": "Target", children: r.targetType }), _jsx("td", { "data-label": "Period", children: r.period }), _jsx("td", { "data-label": "Threshold", children: r.threshold }), _jsx("td", { "data-label": "Severity", children: r.severity }), _jsx("td", { "data-label": "Enabled", children: _jsx("input", { "aria-label": `Enable ${r.name}`, type: "checkbox", checked: r.enabled, onChange: async (e) => { await alertsApi.updateRule(r.id, { enabled: e.target.checked }); await load(); } }) })] }, r.id)) })] }) })] })] })] });
}
