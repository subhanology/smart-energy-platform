import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo, useState } from 'react';
import { billingApi } from '../../api/billing.api';
import { metersApi } from '../../api/meters.api';
import { structureApi } from '../../api/structure.api';
import { Button } from '../../components/Button';
import { ErrorState, LoadingBlock } from '../../components/Feedback';
import { Field, FormError, SelectInput, TextArea, TextInput } from '../../components/Form';
import { PageHeader } from '../../components/PageHeader';
import { useAsync } from '../../lib/hooks';
import { useToast } from '../../components/Toast';
const date = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const money = (n, currency) => `${currency} ${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const initial = () => ({ invoiceNumber: '', provider: '', billingPeriodStart: date(new Date(new Date().getFullYear(), new Date().getMonth(), 1)), billingPeriodEnd: date(new Date()), billedUnits: 0, unit: 'kWh', energyCharges: 0, taxes: 0, otherCharges: 0, currency: 'PKR', dueDate: date(new Date()), issueDate: date(new Date()) });
export function BillingPage() {
    const toast = useToast();
    const [showCreate, setShowCreate] = useState(false);
    const [form, setForm] = useState(initial);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [paymentFor, setPaymentFor] = useState(null);
    const [payment, setPayment] = useState({ amount: '', paymentDate: date(new Date()), reference: '', method: 'Bank transfer', notes: '' });
    const [filter, setFilter] = useState('ALL');
    const [historyFor, setHistoryFor] = useState(null);
    const [uploading, setUploading] = useState(null);
    const invoices = useAsync((signal) => billingApi.list(signal), []);
    const summary = useAsync((signal) => billingApi.summary(signal), []);
    const buildings = useAsync((signal) => structureApi.listBuildings(signal), []);
    const meters = useAsync((signal) => metersApi.list({ status: 'ACTIVE' }, signal), []);
    const rows = useMemo(() => (invoices.data ?? []).filter((i) => filter === 'ALL' || i.paymentStatus === filter || i.reconciliationStatus === filter), [invoices.data, filter]);
    const refresh = () => { invoices.reload(); summary.reload(); };
    const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
    const create = async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
            await billingApi.create(form);
            toast.success('Utility invoice created.');
            setForm(initial());
            setShowCreate(false);
            refresh();
        }
        catch (e) {
            setError(e instanceof Error ? e.message : 'Unable to create invoice.');
        }
        finally {
            setBusy(false);
        }
    };
    const reconcile = async (invoice) => {
        try {
            const result = await billingApi.reconcile(invoice.id, undefined, 'Consumption compared with valid meter readings for the invoice billing period.');
            const r = result.reconciliation;
            toast.success(r ? `Reconciliation saved. Difference: ${r.difference.toLocaleString()} ${invoice.unit}.` : 'Reconciliation saved.');
            refresh();
        }
        catch (e) {
            toast.error(e instanceof Error ? e.message : 'Reconciliation failed.');
        }
    };
    const addPayment = async (e) => {
        e.preventDefault();
        if (!paymentFor)
            return;
        setBusy(true);
        try {
            await billingApi.addPayment(paymentFor, { amount: Number(payment.amount), paymentDate: payment.paymentDate, reference: payment.reference || undefined, method: payment.method || undefined, notes: payment.notes || undefined });
            toast.success('Payment recorded.');
            setPaymentFor(null);
            setPayment({ amount: '', paymentDate: date(new Date()), reference: '', method: 'Bank transfer', notes: '' });
            refresh();
        }
        catch (e) {
            toast.error(e instanceof Error ? e.message : 'Unable to record payment.');
        }
        finally {
            setBusy(false);
        }
    };
    const upload = async (id, file) => { if (!file)
        return; setUploading(id); try {
        await billingApi.upload(id, file);
        toast.success('Invoice document uploaded.');
        refresh();
    }
    catch (e) {
        toast.error(e instanceof Error ? e.message : 'Upload failed.');
    }
    finally {
        setUploading(null);
    } };
    return _jsxs(_Fragment, { children: [_jsx(PageHeader, { title: "Utility billing", description: "Manage electricity invoices, compare billed units with meter consumption, and track full or partial payments.", actions: _jsx(Button, { onClick: () => setShowCreate((v) => !v), children: showCreate ? 'Close form' : 'Add utility invoice' }) }), summary.loading && !summary.data ? _jsx(LoadingBlock, {}) : summary.error ? _jsx(ErrorState, { error: summary.error, onRetry: summary.reload }) : summary.data ? _jsxs("div", { className: "billing-kpis", children: [_jsx(Kpi, { label: "Invoices", value: String(summary.data.invoiceCount), detail: "Recorded utility invoices" }), _jsx(Kpi, { label: "Total invoiced", value: summary.data.totalInvoiced === null ? 'Multiple currencies' : money(summary.data.totalInvoiced, summary.data.currency), detail: summary.data.totalsByCurrency.map(x => `${money(x.totalInvoiced, x.currency)}`).join(' · ') || 'All recorded invoices' }), _jsx(Kpi, { label: "Payments recorded", value: summary.data.totalPaid === null ? 'Multiple currencies' : money(summary.data.totalPaid, summary.data.currency), detail: summary.data.totalsByCurrency.map(x => money(x.totalPaid, x.currency)).join(' · ') || 'Full and partial payments' }), _jsx(Kpi, { label: "Outstanding", value: summary.data.outstanding === null ? 'Multiple currencies' : money(summary.data.outstanding, summary.data.currency), detail: `${summary.data.overdueCount} overdue · ${summary.data.pendingCount} pending or partial` })] }) : null, showCreate && _jsxs("section", { className: "billing-panel", children: [_jsx("h2", { children: "New utility invoice" }), _jsx("p", { className: "muted small", children: "Enter invoice details from the electricity provider. Total amount is calculated from energy charges, taxes and other charges." }), _jsxs("form", { onSubmit: create, className: "billing-form", children: [_jsx(Field, { label: "Invoice number", required: true, children: _jsx(TextInput, { required: true, value: form.invoiceNumber, onChange: e => set('invoiceNumber', e.target.value) }) }), _jsx(Field, { label: "Utility provider", required: true, children: _jsx(TextInput, { required: true, value: form.provider, onChange: e => set('provider', e.target.value), placeholder: "e.g. Electricity distribution company" }) }), _jsx(Field, { label: "Billing period start", required: true, children: _jsx(TextInput, { required: true, type: "date", value: form.billingPeriodStart, onChange: e => set('billingPeriodStart', e.target.value) }) }), _jsx(Field, { label: "Billing period end", required: true, children: _jsx(TextInput, { required: true, type: "date", value: form.billingPeriodEnd, onChange: e => set('billingPeriodEnd', e.target.value) }) }), _jsx(Field, { label: "Billed units", required: true, children: _jsx(TextInput, { required: true, type: "number", min: "0.0001", step: "0.0001", value: String(form.billedUnits || ''), onChange: e => set('billedUnits', Number(e.target.value)) }) }), _jsx(Field, { label: "Unit", children: _jsxs(SelectInput, { value: form.unit, onChange: e => set('unit', e.target.value), children: [_jsx("option", { value: "kWh", children: "kWh" }), _jsx("option", { value: "MWh", children: "MWh" })] }) }), _jsx(Field, { label: "Energy charges", required: true, children: _jsx(TextInput, { required: true, type: "number", min: "0", step: "0.01", value: String(form.energyCharges || ''), onChange: e => set('energyCharges', Number(e.target.value)) }) }), _jsx(Field, { label: "Taxes", children: _jsx(TextInput, { type: "number", min: "0", step: "0.01", value: String(form.taxes || ''), onChange: e => set('taxes', Number(e.target.value)) }) }), _jsx(Field, { label: "Other charges", children: _jsx(TextInput, { type: "number", min: "0", step: "0.01", value: String(form.otherCharges || ''), onChange: e => set('otherCharges', Number(e.target.value)) }) }), _jsx(Field, { label: "Currency", children: _jsxs(SelectInput, { value: form.currency, onChange: e => set('currency', e.target.value), children: [_jsx("option", { children: "PKR" }), _jsx("option", { children: "USD" }), _jsx("option", { children: "AED" }), _jsx("option", { children: "EUR" }), _jsx("option", { children: "GBP" })] }) }), _jsx(Field, { label: "Issue date", children: _jsx(TextInput, { type: "date", value: form.issueDate ?? '', onChange: e => set('issueDate', e.target.value) }) }), _jsx(Field, { label: "Due date", required: true, children: _jsx(TextInput, { required: true, type: "date", value: form.dueDate, onChange: e => set('dueDate', e.target.value) }) }), _jsx(Field, { label: "Building (optional)", children: _jsxs(SelectInput, { value: form.buildingId ?? '', onChange: e => { set('buildingId', e.target.value || undefined); set('meterId', undefined); }, children: [_jsx("option", { value: "", children: "Select building" }), (buildings.data ?? []).map(b => _jsx("option", { value: b.id, children: b.name }, b.id))] }) }), _jsx(Field, { label: "Specific meter (optional)", hint: "If selected, reconciliation uses only this meter.", children: _jsxs(SelectInput, { value: form.meterId ?? '', onChange: e => set('meterId', e.target.value || undefined), children: [_jsx("option", { value: "", children: "Use building main meters" }), (meters.data ?? []).filter(m => !form.buildingId || m.buildingId === form.buildingId).map(m => _jsxs("option", { value: m.id, children: [m.name, " \u00B7 ", m.meterIdentifier] }, m.id))] }) }), _jsx("div", { className: "billing-form__wide", children: _jsx(Field, { label: "Notes", children: _jsx(TextArea, { value: form.notes ?? '', onChange: e => set('notes', e.target.value) }) }) }), _jsxs("div", { className: "billing-form__wide", children: [_jsxs("div", { className: "billing-total", children: ["Calculated invoice total ", _jsx("strong", { children: money(form.energyCharges + form.taxes + form.otherCharges, form.currency) })] }), _jsx(FormError, { error: error ? { message: error } : null })] }), _jsxs("div", { className: "billing-form__wide billing-actions", children: [_jsx(Button, { type: "submit", loading: busy, children: "Save invoice" }), _jsx(Button, { variant: "secondary", onClick: () => setShowCreate(false), children: "Cancel" })] })] })] }), _jsxs("section", { className: "billing-panel", children: [_jsxs("div", { className: "billing-toolbar", children: [_jsxs("div", { children: [_jsx("h2", { children: "Invoices" }), _jsx("p", { className: "muted small", children: "Invoice reconciliation and payment status are tracked separately." })] }), _jsx(Field, { label: "Filter", children: _jsxs(SelectInput, { value: filter, onChange: e => setFilter(e.target.value), children: [_jsx("option", { value: "ALL", children: "All invoices" }), _jsx("option", { value: "PENDING", children: "Pending" }), _jsx("option", { value: "PARTIALLY_PAID", children: "Partially paid" }), _jsx("option", { value: "PAID", children: "Paid" }), _jsx("option", { value: "OVERDUE", children: "Overdue" }), _jsx("option", { value: "DISCREPANCY", children: "Consumption discrepancy" }), _jsx("option", { value: "REVIEWED", children: "Reconciled / reviewed" })] }) })] }), invoices.loading && !invoices.data ? _jsx(LoadingBlock, {}) : invoices.error && !invoices.data ? _jsx(ErrorState, { error: invoices.error, onRetry: invoices.reload }) : rows.length === 0 ? _jsx("div", { className: "monitor-empty", children: "No invoices match this filter. Add your first utility invoice to get started." }) : _jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "table billing-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Invoice / provider" }), _jsx("th", { children: "Billing period" }), _jsx("th", { children: "Units" }), _jsx("th", { children: "Amount" }), _jsx("th", { children: "Payment" }), _jsx("th", { children: "Reconciliation" }), _jsx("th", { children: "Actions" })] }) }), _jsx("tbody", { children: rows.map(i => _jsxs(_Fragment, { children: [_jsxs("tr", { children: [_jsxs("td", { "data-label": "Invoice / provider", children: [_jsx("strong", { children: i.invoiceNumber }), _jsx("br", {}), _jsx("span", { className: "muted small", children: i.provider }), i.building && _jsxs(_Fragment, { children: [_jsx("br", {}), _jsx("span", { className: "muted small", children: i.building.name })] })] }), _jsxs("td", { "data-label": "Billing period", children: [new Date(i.billingPeriodStart).toLocaleDateString(), " \u2013 ", new Date(i.billingPeriodEnd).toLocaleDateString(), _jsx("br", {}), _jsxs("span", { className: "muted small", children: ["Due ", new Date(i.dueDate).toLocaleDateString()] })] }), _jsxs("td", { "data-label": "Units", children: [i.billedUnits.toLocaleString(), " ", i.unit, i.recordedConsumption !== null && _jsxs(_Fragment, { children: [_jsx("br", {}), _jsxs("span", { className: "muted small", children: ["Meter: ", i.recordedConsumption.toLocaleString(), " ", i.unit] })] })] }), _jsxs("td", { "data-label": "Amount", children: [_jsx("strong", { children: money(i.totalAmount, i.currency) }), _jsx("br", {}), _jsxs("span", { className: "muted small", children: ["Paid ", money(i.paidAmount, i.currency), " \u00B7 Due ", money(i.outstandingAmount, i.currency)] })] }), _jsx("td", { "data-label": "Payment", children: _jsx(Status, { value: i.paymentStatus }) }), _jsxs("td", { "data-label": "Reconciliation", children: [_jsx(Status, { value: i.reconciliationStatus }), i.consumptionDifference !== null && _jsxs(_Fragment, { children: [_jsx("br", {}), _jsxs("span", { className: "muted small", children: ["\u0394 ", i.consumptionDifference.toLocaleString(), " ", i.unit] })] })] }), _jsx("td", { "data-label": "Actions", children: _jsxs("div", { className: "billing-row-actions", children: [_jsx(Button, { size: "sm", variant: "secondary", onClick: () => void reconcile(i), children: "Reconcile" }), _jsx(Button, { size: "sm", variant: "ghost", onClick: () => setHistoryFor(historyFor === i.id ? null : i.id), children: historyFor === i.id ? 'Hide history' : `Payment history (${i.payments.length})` }), i.outstandingAmount > 0.009 && _jsx(Button, { size: "sm", onClick: () => { setPaymentFor(i.id); setPayment(p => ({ ...p, amount: i.outstandingAmount.toFixed(2) })); }, children: "Record payment" }), _jsxs("label", { className: "btn btn--sm btn--secondary billing-upload", children: [uploading === i.id ? 'Uploading…' : i.attachmentOriginalName ? 'Replace document' : 'Attach PDF', _jsx("input", { type: "file", accept: "application/pdf,image/png,image/jpeg", hidden: true, disabled: uploading === i.id, onChange: e => void upload(i.id, e.target.files?.[0]) })] }), i.attachmentOriginalName && _jsx("span", { className: "muted small", title: i.attachmentOriginalName, children: "Document attached" })] }) })] }, i.id), historyFor === i.id && _jsx("tr", { children: _jsxs("td", { colSpan: 7, "data-label": "Payment history", children: [_jsx("strong", { children: "Payment history" }), i.payments.length ? _jsx("div", { className: "billing-history", children: i.payments.map(p => _jsxs("div", { children: [_jsxs("span", { children: [new Date(p.paymentDate).toLocaleDateString(), " \u00B7 ", p.method ?? 'Payment', p.reference ? ` · ${p.reference}` : ''] }), _jsx("strong", { children: money(p.amount, i.currency) })] }, p.id)) }) : _jsx("p", { className: "muted small", children: "No payments have been recorded for this invoice." })] }) }, `${i.id}-history`)] })) })] }) })] }), paymentFor && _jsxs("section", { className: "billing-panel", children: [_jsxs("div", { className: "billing-toolbar", children: [_jsx("h2", { children: "Record payment" }), _jsx(Button, { variant: "secondary", size: "sm", onClick: () => setPaymentFor(null), children: "Close" })] }), _jsxs("form", { onSubmit: addPayment, className: "billing-form billing-form--payment", children: [_jsx(Field, { label: "Payment amount", required: true, children: _jsx(TextInput, { required: true, type: "number", min: "0.01", step: "0.01", value: payment.amount, onChange: e => setPayment(p => ({ ...p, amount: e.target.value })) }) }), _jsx(Field, { label: "Payment date", required: true, children: _jsx(TextInput, { required: true, type: "date", value: payment.paymentDate, onChange: e => setPayment(p => ({ ...p, paymentDate: e.target.value })) }) }), _jsx(Field, { label: "Reference", children: _jsx(TextInput, { value: payment.reference, onChange: e => setPayment(p => ({ ...p, reference: e.target.value })), placeholder: "Bank transaction / receipt ID" }) }), _jsx(Field, { label: "Method", children: _jsxs(SelectInput, { value: payment.method, onChange: e => setPayment(p => ({ ...p, method: e.target.value })), children: [_jsx("option", { children: "Bank transfer" }), _jsx("option", { children: "Cheque" }), _jsx("option", { children: "Cash" }), _jsx("option", { children: "Online payment" }), _jsx("option", { children: "Other" })] }) }), _jsx("div", { className: "billing-form__wide", children: _jsx(Field, { label: "Notes", children: _jsx(TextArea, { value: payment.notes, onChange: e => setPayment(p => ({ ...p, notes: e.target.value })) }) }) }), _jsx("div", { className: "billing-form__wide", children: _jsx(Button, { type: "submit", loading: busy, children: "Save payment" }) })] })] }), _jsxs("div", { className: "billing-note", children: [_jsx("strong", { children: "Reconciliation logic" }), _jsx("p", { children: "Invoice reconciliation compares billed units with valid recorded meter consumption for the billing period. Building-level comparisons use main meters only to avoid counting both a main meter and its submeters. Payment reconciliation is separate: the outstanding balance is invoice total minus recorded payments." })] })] });
}
function Kpi({ label, value, detail }) { return _jsxs("article", { className: "monitor-kpi", children: [_jsx("span", { children: label }), _jsx("strong", { children: value }), _jsx("small", { children: detail })] }); }
function Status({ value }) { const tone = value === 'PAID' || value === 'MATCHED' || value === 'REVIEWED' ? 'green' : value === 'OVERDUE' || value === 'DISCREPANCY' ? 'red' : 'amber'; return _jsx("span", { className: `badge badge--${tone}`, children: value.replaceAll('_', ' ').toLowerCase() }); }
