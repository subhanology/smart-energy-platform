import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo, useState } from 'react';
import { billingApi } from '../../api/billing.api';
import { metersApi } from '../../api/meters.api';
import { Button } from './../../components/Button.jsx';
import { ErrorState, LoadingBlock } from './../../components/Feedback.jsx';
import { Field, FormError, SelectInput, TextArea, TextInput } from './../../components/Form.jsx';
import { PageHeader } from './../../components/PageHeader.jsx';
import { useAsync } from './../../lib/hooks.js';
import { useToast } from './../../components/Toast.jsx';
const date = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const money = (n, currency) => `${currency} ${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const initial = () => ({ invoiceNumber: '', provider: '', meterId: '', billingPeriodStart: date(new Date(new Date().getFullYear(), new Date().getMonth(), 1)), billingPeriodEnd: date(new Date()), billedUnits: 0, energyCharges: 0, currency: 'PKR', dueDate: date(new Date()), issueDate: date(new Date()) });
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
    const [reconciliation, setReconciliation] = useState(null);
    const invoices = useAsync((signal) => billingApi.list(signal), []);
    const summary = useAsync((signal) => billingApi.summary(signal), []);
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
            const result = await billingApi.reconcile(invoice.id);
            const r = result.reconciliation;
            if (r)
                setReconciliation({ invoiceNumber: invoice.invoiceNumber, ...r, differencePercent: r.billedUnits > 0 ? Math.abs(r.difference) / r.billedUnits * 100 : 0, status: result.reconciliationStatus });
            toast.success(r ? `Reconciliation complete: ${r.difference.toLocaleString()} kWh difference.` : 'Reconciliation saved.');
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
    return _jsxs(_Fragment, { children: [_jsx(PageHeader, { title: "Utility billing", actions: _jsx(Button, { onClick: () => setShowCreate((v) => !v), children: showCreate ? 'Close form' : 'Add utility invoice' }) }), summary.loading && !summary.data ? _jsx(LoadingBlock, {}) : summary.error ? _jsx(ErrorState, { error: summary.error, onRetry: summary.reload }) : summary.data ? _jsxs("div", { className: "billing-kpis", children: [_jsx(Kpi, { label: "Invoices", value: String(summary.data.invoiceCount), detail: "Recorded utility invoices" }), _jsx(Kpi, { label: "Total invoiced", value: summary.data.totalInvoiced === null ? 'Multiple currencies' : money(summary.data.totalInvoiced, summary.data.currency), detail: summary.data.totalsByCurrency.map(x => `${money(x.totalInvoiced, x.currency)}`).join(' · ') || 'All recorded invoices' }), _jsx(Kpi, { label: "Payments recorded", value: summary.data.totalPaid === null ? 'Multiple currencies' : money(summary.data.totalPaid, summary.data.currency), detail: summary.data.totalsByCurrency.map(x => money(x.totalPaid, x.currency)).join(' · ') || 'Full and partial payments' }), _jsx(Kpi, { label: "Outstanding", value: summary.data.outstanding === null ? 'Multiple currencies' : money(summary.data.outstanding, summary.data.currency), detail: `${summary.data.overdueCount} overdue · ${summary.data.pendingCount} pending or partial` })] }) : null, showCreate && _jsxs("section", { className: "billing-panel", children: [_jsx("h2", { children: "New utility invoice" }), _jsxs("form", { onSubmit: create, className: "billing-form", children: [_jsx(Field, { label: "Invoice number", required: true, children: _jsx(TextInput, { required: true, value: form.invoiceNumber, onChange: e => set('invoiceNumber', e.target.value) }) }), _jsx(Field, { label: "Utility provider", required: true, children: _jsx(TextInput, { required: true, value: form.provider, onChange: e => set('provider', e.target.value), placeholder: "e.g. Electricity distribution company" }) }), _jsx(Field, { label: "Billing period start", required: true, children: _jsx(TextInput, { required: true, type: "date", value: form.billingPeriodStart, onChange: e => set('billingPeriodStart', e.target.value) }) }), _jsx(Field, { label: "Billing period end", required: true, children: _jsx(TextInput, { required: true, type: "date", value: form.billingPeriodEnd, onChange: e => set('billingPeriodEnd', e.target.value) }) }), _jsx(Field, { label: "Billed units", required: true, children: _jsx(TextInput, { required: true, type: "number", min: "0.0001", step: "0.0001", value: String(form.billedUnits || ''), onChange: e => set('billedUnits', Number(e.target.value)) }) }), _jsx(Field, { label: "Invoice amount", required: true, children: _jsx(TextInput, { required: true, type: "number", min: "0", step: "0.01", value: String(form.energyCharges || ''), onChange: e => set('energyCharges', Number(e.target.value)) }) }), _jsx(Field, { label: "Currency", children: _jsxs(SelectInput, { value: form.currency, onChange: e => set('currency', e.target.value), children: [_jsx("option", { children: "PKR" }), _jsx("option", { children: "USD" }), _jsx("option", { children: "AED" }), _jsx("option", { children: "EUR" }), _jsx("option", { children: "GBP" })] }) }), _jsx(Field, { label: "Issue date", children: _jsx(TextInput, { type: "date", value: form.issueDate ?? '', onChange: e => set('issueDate', e.target.value) }) }), _jsx(Field, { label: "Due date", required: true, children: _jsx(TextInput, { required: true, type: "date", value: form.dueDate, onChange: e => set('dueDate', e.target.value) }) }), _jsx(Field, { label: "Meter", required: true, children: _jsxs(SelectInput, { required: true, value: form.meterId, onChange: e => set('meterId', e.target.value), children: [_jsx("option", { value: "", children: "Select meter" }), (meters.data ?? []).map(m => _jsxs("option", { value: m.id, children: [m.name, " \u00B7 ", m.meterIdentifier] }, m.id))] }) }), _jsxs("div", { className: "billing-form__wide", children: [_jsxs("div", { className: "billing-total", children: ["Invoice total ", _jsx("strong", { children: money(form.energyCharges, form.currency) })] }), _jsx(FormError, { error: error ? { message: error } : null })] }), _jsxs("div", { className: "billing-form__wide billing-actions", children: [_jsx(Button, { type: "submit", loading: busy, children: "Save invoice" }), _jsx(Button, { variant: "secondary", onClick: () => setShowCreate(false), children: "Cancel" })] })] })] }), _jsxs("section", { className: "billing-panel", children: [_jsxs("div", { className: "billing-toolbar", children: [_jsx("div", { children: _jsx("h2", { children: "Invoices" }) }), _jsx(Field, { label: "Filter", children: _jsxs(SelectInput, { value: filter, onChange: e => setFilter(e.target.value), children: [_jsx("option", { value: "ALL", children: "All invoices" }), _jsx("option", { value: "PENDING", children: "Pending" }), _jsx("option", { value: "PARTIALLY_PAID", children: "Partially paid" }), _jsx("option", { value: "PAID", children: "Paid" }), _jsx("option", { value: "OVERDUE", children: "Overdue" }), _jsx("option", { value: "DISCREPANCY", children: "Consumption discrepancy" }), _jsx("option", { value: "REVIEWED", children: "Reconciled / reviewed" })] }) })] }), invoices.loading && !invoices.data ? _jsx(LoadingBlock, {}) : invoices.error && !invoices.data ? _jsx(ErrorState, { error: invoices.error, onRetry: invoices.reload }) : rows.length === 0 ? _jsx("div", { className: "monitor-empty", children: "No invoices match this filter. Add your first utility invoice to get started." }) : _jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "table billing-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Invoice / provider" }), _jsx("th", { children: "Billing period" }), _jsx("th", { children: "Units" }), _jsx("th", { children: "Amount" }), _jsx("th", { children: "Payment" }), _jsx("th", { children: "Reconciliation" }), _jsx("th", { children: "Actions" })] }) }), _jsx("tbody", { children: rows.map(i => _jsxs(_Fragment, { children: [_jsxs("tr", { children: [_jsxs("td", { "data-label": "Invoice / provider", children: [_jsx("strong", { children: i.invoiceNumber }), _jsx("br", {}), _jsx("span", { className: "muted small", children: i.provider }), _jsx("br", {}), _jsx("span", { className: "muted small", children: i.meter?.name ?? i.meterId })] }), _jsxs("td", { "data-label": "Billing period", children: [new Date(i.billingPeriodStart).toLocaleDateString(), " \u2013 ", new Date(i.billingPeriodEnd).toLocaleDateString(), _jsx("br", {}), _jsxs("span", { className: "muted small", children: ["Due ", new Date(i.dueDate).toLocaleDateString()] })] }), _jsxs("td", { "data-label": "Units", children: [i.billedUnits.toLocaleString(), " ", i.unit, i.recordedConsumption !== null && _jsxs(_Fragment, { children: [_jsx("br", {}), _jsxs("span", { className: "muted small", children: ["Meter: ", i.recordedConsumption.toLocaleString(), " ", i.unit] })] })] }), _jsxs("td", { "data-label": "Amount", children: [_jsx("strong", { children: money(i.totalAmount, i.currency) }), _jsx("br", {}), _jsxs("span", { className: "muted small", children: ["Paid ", money(i.paidAmount, i.currency), " \u00B7 Due ", money(i.outstandingAmount, i.currency)] })] }), _jsx("td", { "data-label": "Payment", children: _jsx(Status, { value: i.paymentStatus }) }), _jsxs("td", { "data-label": "Reconciliation", children: [_jsx(Status, { value: i.reconciliationStatus }), i.consumptionDifference !== null && _jsxs(_Fragment, { children: [_jsx("br", {}), _jsxs("span", { className: "muted small", children: ["\u0394 ", i.consumptionDifference.toLocaleString(), " ", i.unit] })] })] }), _jsx("td", { "data-label": "Actions", children: _jsxs("div", { className: "billing-row-actions", children: [_jsx(Button, { size: "sm", variant: "secondary", onClick: () => void reconcile(i), children: "Reconcile" }), _jsx(Button, { size: "sm", variant: "ghost", onClick: () => setHistoryFor(historyFor === i.id ? null : i.id), children: historyFor === i.id ? 'Hide history' : `Payment history (${i.payments.length})` }), i.outstandingAmount > 0.009 && _jsx(Button, { size: "sm", onClick: () => { setPaymentFor(i.id); setPayment(p => ({ ...p, amount: i.outstandingAmount.toFixed(2) })); }, children: "Record payment" }), _jsxs("label", { className: "btn btn--sm btn--secondary billing-upload", children: [uploading === i.id ? 'Uploading…' : i.attachmentOriginalName ? 'Replace document' : 'Attach PDF', _jsx("input", { type: "file", accept: "application/pdf,image/png,image/jpeg", hidden: true, disabled: uploading === i.id, onChange: e => void upload(i.id, e.target.files?.[0]) })] }), i.attachmentOriginalName && _jsx("span", { className: "muted small", title: i.attachmentOriginalName, children: "Document attached" })] }) })] }, i.id), historyFor === i.id && _jsx("tr", { children: _jsxs("td", { colSpan: 7, "data-label": "Payment history", children: [_jsx("strong", { children: "Payment history" }), i.payments.length ? _jsx("div", { className: "billing-history", children: i.payments.map(p => _jsxs("div", { children: [_jsxs("span", { children: [new Date(p.paymentDate).toLocaleDateString(), " \u00B7 ", p.method ?? 'Payment', p.reference ? ` · ${p.reference}` : ''] }), _jsx("strong", { children: money(p.amount, i.currency) })] }, p.id)) }) : _jsx("p", { className: "muted small", children: "No payments have been recorded for this invoice." })] }) }, `${i.id}-history`)] })) })] }) })] }), paymentFor && _jsxs("section", { className: "billing-panel", children: [_jsxs("div", { className: "billing-toolbar", children: [_jsx("h2", { children: "Record payment" }), _jsx(Button, { variant: "secondary", size: "sm", onClick: () => setPaymentFor(null), children: "Close" })] }), _jsxs("form", { onSubmit: addPayment, className: "billing-form billing-form--payment", children: [_jsx(Field, { label: "Payment amount", required: true, children: _jsx(TextInput, { required: true, type: "number", min: "0.01", step: "0.01", value: payment.amount, onChange: e => setPayment(p => ({ ...p, amount: e.target.value })) }) }), _jsx(Field, { label: "Payment date", required: true, children: _jsx(TextInput, { required: true, type: "date", value: payment.paymentDate, onChange: e => setPayment(p => ({ ...p, paymentDate: e.target.value })) }) }), _jsx(Field, { label: "Reference", children: _jsx(TextInput, { value: payment.reference, onChange: e => setPayment(p => ({ ...p, reference: e.target.value })), placeholder: "Bank transaction / receipt ID" }) }), _jsx(Field, { label: "Method", children: _jsxs(SelectInput, { value: payment.method, onChange: e => setPayment(p => ({ ...p, method: e.target.value })), children: [_jsx("option", { children: "Bank transfer" }), _jsx("option", { children: "Cheque" }), _jsx("option", { children: "Cash" }), _jsx("option", { children: "Online payment" }), _jsx("option", { children: "Other" })] }) }), _jsx("div", { className: "billing-form__wide", children: _jsx(Field, { label: "Notes", children: _jsx(TextArea, { value: payment.notes, onChange: e => setPayment(p => ({ ...p, notes: e.target.value })) }) }) }), _jsx("div", { className: "billing-form__wide", children: _jsx(Button, { type: "submit", loading: busy, children: "Save payment" }) })] })] }), reconciliation && _jsxs("section", { className: "billing-panel", children: [_jsxs("div", { className: "billing-toolbar", children: [_jsxs("h2", { children: ["Reconciliation result \u2014 ", reconciliation.invoiceNumber] }), _jsx(Status, { value: reconciliation.status }), _jsx(Button, { size: "sm", variant: "secondary", onClick: () => setReconciliation(null), children: "Close" })] }), _jsxs("div", { className: "billing-kpis", children: [_jsx(Kpi, { label: "Billed units", value: `${reconciliation.billedUnits.toLocaleString()} kWh`, detail: "From the utility invoice" }), _jsx(Kpi, { label: "Recorded consumption", value: `${reconciliation.recordedConsumption.toLocaleString()} kWh`, detail: `${reconciliation.intervalCount} valid reading interval(s)` }), _jsx(Kpi, { label: "Difference", value: `${reconciliation.difference.toLocaleString()} kWh`, detail: `${reconciliation.differencePercent.toFixed(2)}% difference · ${reconciliation.difference > 0 ? "Invoice reports more units." : reconciliation.difference < 0 ? "Meter readings report more units." : "Values match."}` })] }), _jsx("p", { className: "muted small", children: "Positive difference means billed units exceed recorded consumption. Negative difference means recorded consumption exceeds billed units. Investigate missing readings, billing-period dates, meter assignment and invoice accuracy; reconciliation does not change readings or payments." })] })] });
}
function Kpi({ label, value, detail }) { return _jsxs("article", { className: "monitor-kpi", children: [_jsx("span", { children: label }), _jsx("strong", { children: value }), _jsx("small", { children: detail })] }); }
function Status({ value }) { const tone = value === 'PAID' || value === 'MATCHED' || value === 'REVIEWED' ? 'green' : value === 'OVERDUE' || value === 'DISCREPANCY' ? 'red' : 'amber'; return _jsx("span", { className: `badge badge--${tone}`, children: value.replaceAll('_', ' ').toLowerCase() }); }
