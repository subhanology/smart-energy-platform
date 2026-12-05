import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from 'react';
import { budgetsApi } from '../../api/budgets.api';
import { structureApi } from '../../api/structure.api';
import { Button } from '../../components/Button';
import { ErrorState, LoadingBlock } from '../../components/Feedback';
import { Field, SelectInput, TextInput } from '../../components/Form';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { formatDate } from '../../lib/format';
const today = () => new Date().toISOString().slice(0, 10);
const money = (value, currency) => `${currency} ${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export function BudgetsPage() {
    const toast = useToast();
    const [rows, setRows] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [changeReason, setChangeReason] = useState('');
    const [revisionFor, setRevisionFor] = useState(null);
    const [revisions, setRevisions] = useState([]);
    const [form, setForm] = useState({
        departmentId: '', name: '', periodStart: today(), periodEnd: today(), amount: 0,
        currency: 'PKR', allocationMethod: 'PER_UNIT_TARIFF', tariffRate: 0, warningThreshold: 80,
    });
    const activeDepartments = useMemo(() => departments.filter(d => d.status === 'ACTIVE'), [departments]);
    const load = async () => {
        setLoading(true);
        setError('');
        try {
            const [b, d] = await Promise.all([budgetsApi.list(), structureApi.listDepartments()]);
            setRows(b);
            setDepartments(d);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : 'Unable to load department budgets.');
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => { void load(); }, []);
    const set = (key, value) => setForm(old => ({ ...old, [key]: value }));
    const create = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const payload = { ...form, amount: Number(form.amount), ...(form.allocationMethod === 'PER_UNIT_TARIFF' ? { tariffRate: Number(form.tariffRate ?? 0) } : { tariffRate: undefined }) };
            if (editingId) {
                await budgetsApi.update(editingId, { ...payload, changeReason });
                toast.success('Budget updated and previous version preserved.');
            }
            else {
                await budgetsApi.create(payload);
                toast.success('Department budget created.');
            }
            setShowForm(false);
            setEditingId(null);
            setChangeReason('');
            setForm({ ...form, name: '', amount: 0 });
            await load();
        }
        catch (e) {
            toast.error(e instanceof Error ? e.message : 'Unable to create budget.');
        }
        finally {
            setSaving(false);
        }
    };
    const editBudget = (b) => {
        setEditingId(b.id);
        setChangeReason('');
        setForm({ departmentId: b.departmentId, name: b.name, periodStart: b.periodStart.slice(0, 10), periodEnd: b.periodEnd.slice(0, 10), amount: b.amount, currency: b.currency, allocationMethod: b.allocationMethod, tariffRate: b.tariffRate ?? undefined, warningThreshold: b.warningThreshold });
        setShowForm(true);
    };
    const showRevisions = async (id) => {
        try {
            const result = await budgetsApi.revisions(id);
            setRevisions(result);
            setRevisionFor(id);
        }
        catch (e) {
            toast.error(e instanceof Error ? e.message : 'Unable to load budget history.');
        }
    };
    return _jsxs(_Fragment, { children: [_jsx(PageHeader, { title: "Department energy budgets", description: "Set spending limits by department, track actual expenditure, and preserve every budget change.", actions: _jsx(Button, { onClick: () => { setShowForm(v => !v); setEditingId(null); }, children: showForm ? 'Close form' : 'Create budget' }) }), showForm && _jsxs("section", { className: "billing-panel", children: [_jsx("h2", { children: editingId ? 'Update department budget' : 'New department budget' }), _jsxs("form", { className: "budget-form", onSubmit: create, children: [_jsx(Field, { label: "Department", required: true, children: _jsxs(SelectInput, { required: true, value: form.departmentId, onChange: e => set('departmentId', e.target.value), children: [_jsx("option", { value: "", children: "Select department" }), activeDepartments.map(d => _jsxs("option", { value: d.id, children: [d.name, " \u00B7 ", d.code] }, d.id))] }) }), _jsx(Field, { label: "Budget name", required: true, children: _jsx(TextInput, { required: true, value: form.name, onChange: e => set('name', e.target.value), placeholder: "Q1 electricity budget" }) }), _jsx(Field, { label: "Period start", required: true, children: _jsx(TextInput, { required: true, type: "date", value: form.periodStart, onChange: e => set('periodStart', e.target.value) }) }), _jsx(Field, { label: "Period end", required: true, children: _jsx(TextInput, { required: true, type: "date", value: form.periodEnd, onChange: e => set('periodEnd', e.target.value) }) }), _jsx(Field, { label: "Budget amount", required: true, children: _jsx(TextInput, { required: true, type: "number", min: "0.01", step: "0.01", value: String(form.amount || ''), onChange: e => set('amount', Number(e.target.value)) }) }), _jsx(Field, { label: "Currency", children: _jsxs(SelectInput, { value: form.currency, onChange: e => set('currency', e.target.value), children: [_jsx("option", { children: "PKR" }), _jsx("option", { children: "USD" }), _jsx("option", { children: "AED" }), _jsx("option", { children: "EUR" }), _jsx("option", { children: "GBP" })] }) }), _jsx(Field, { label: "Cost allocation method", children: _jsxs(SelectInput, { value: form.allocationMethod, onChange: e => set('allocationMethod', e.target.value), children: [_jsx("option", { value: "PER_UNIT_TARIFF", children: "Recorded consumption \u00D7 tariff" }), _jsx("option", { value: "ALLOCATED_INVOICE", children: "Allocate utility invoice costs" })] }) }), form.allocationMethod === 'PER_UNIT_TARIFF' && _jsx(Field, { label: "Tariff rate per unit", required: true, hint: "In the selected budget currency per meter unit.", children: _jsx(TextInput, { required: true, type: "number", min: "0", step: "0.000001", value: String(form.tariffRate ?? ''), onChange: e => set('tariffRate', Number(e.target.value)) }) }), _jsx(Field, { label: "Warning threshold (%)", children: _jsx(TextInput, { type: "number", min: "1", max: "100", step: "1", value: String(form.warningThreshold), onChange: e => set('warningThreshold', Number(e.target.value)) }) }), _jsxs("div", { className: "budget-form__wide", children: [_jsx("p", { className: "muted small", children: "Invoice allocation uses matching-currency invoices whose billing periods fall within the budget period. Building-level invoice amounts are shared by department consumption." }), editingId && _jsx(Field, { label: "Reason for change", required: true, children: _jsx(TextInput, { required: true, minLength: 3, value: changeReason, onChange: e => setChangeReason(e.target.value), placeholder: "Explain why this budget is changing" }) }), _jsx(Button, { type: "submit", loading: saving, children: editingId ? "Save budget changes" : "Save budget" })] })] })] }), loading ? _jsx(LoadingBlock, {}) : error ? _jsx(ErrorState, { error: error, onRetry: load }) : rows.length === 0 ? _jsx("div", { className: "monitor-empty", children: "No budgets yet. Create a department budget to begin tracking expenditure." }) : _jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Department / period" }), _jsx("th", { children: "Budget" }), _jsx("th", { children: "Actual expenditure" }), _jsx("th", { children: "Utilization" }), _jsx("th", { children: "Remaining" }), _jsx("th", { children: "Status" }), _jsx("th", { children: "History" })] }) }), _jsx("tbody", { children: rows.map(b => _jsxs("tr", { children: [_jsxs("td", { children: [_jsx("strong", { children: b.department.name }), _jsxs("div", { className: "muted small", children: [b.name, " \u00B7 ", formatDate(b.periodStart), " \u2013 ", formatDate(b.periodEnd)] }), _jsx("div", { className: "muted small", children: b.allocationMethod === 'PER_UNIT_TARIFF' ? `Tariff: ${b.tariffRate ?? 0} / unit` : 'Invoice allocation' })] }), _jsx("td", { children: money(b.amount, b.currency) }), _jsx("td", { children: money(b.actualExpenditure, b.currency) }), _jsxs("td", { children: [_jsxs("strong", { children: [b.utilization.toFixed(1), "%"] }), _jsx("div", { className: "budget-track", children: _jsx("i", { style: { width: `${Math.min(100, b.utilization)}%` } }) })] }), _jsx("td", { className: b.remainingBalance < 0 ? 'budget-negative' : '', children: money(b.remainingBalance, b.currency) }), _jsx("td", { children: _jsx("span", { className: `badge ${b.status === 'EXCEEDED' ? 'badge--red' : b.status === 'APPROACHING' ? 'badge--amber' : 'badge--green'}`, children: b.status.replaceAll('_', ' ') }) }), _jsx("td", { children: _jsxs("div", { className: "row", children: [_jsx(Button, { size: "sm", variant: "secondary", onClick: () => editBudget(b), children: "Edit" }), _jsxs(Button, { size: "sm", variant: "ghost", onClick: () => void showRevisions(b.id), children: ["v", b.version, " \u00B7 History"] })] }) })] }, b.id)) })] }) }), revisionFor && _jsxs("section", { className: "billing-panel", children: [_jsxs("div", { className: "monitor-panel__head", children: [_jsx("h2", { children: "Budget revision history" }), _jsx(Button, { size: "sm", variant: "ghost", onClick: () => setRevisionFor(null), children: "Close" })] }), revisions.length === 0 ? _jsx("p", { className: "muted small", children: "No changes have been made to this budget." }) : _jsx("div", { className: "billing-history", children: revisions.map(r => _jsxs("div", { children: [_jsxs("span", { children: [_jsxs("strong", { children: ["Version ", r.version] }), _jsx("br", {}), _jsx("small", { children: r.changeReason })] }), _jsxs("span", { children: [money(Number(r.amount), r.currency), _jsx("br", {}), _jsx("small", { children: formatDate(r.changedAt) })] })] }, r.version)) })] }), _jsxs("div", { className: "billing-note", children: [_jsx("strong", { children: "How expenditure is calculated" }), _jsx("p", { children: "Only valid meter-reading consumption is used. Per-unit budgets multiply department consumption by the configured tariff. Invoice budgets allocate matching utility invoice costs. Different currencies are never combined." })] })] });
}
