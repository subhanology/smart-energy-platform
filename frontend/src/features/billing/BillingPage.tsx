import { useMemo, useState } from 'react';
import { billingApi, type InvoiceInput, type UtilityInvoice } from '../../api/billing.api';
import { metersApi } from '../../api/meters.api';
import { structureApi } from '../../api/structure.api';
import { Button } from '../../components/Button';
import { ErrorState, LoadingBlock } from '../../components/Feedback';
import { Field, FormError, SelectInput, TextArea, TextInput } from '../../components/Form';
import { PageHeader } from '../../components/PageHeader';
import { useAsync } from '../../lib/hooks';
import { useToast } from '../../components/Toast';

const date = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const money = (n: number, currency: string) => `${currency} ${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const initial = (): InvoiceInput => ({ invoiceNumber: '', provider: '', billingPeriodStart: date(new Date(new Date().getFullYear(), new Date().getMonth(), 1)), billingPeriodEnd: date(new Date()), billedUnits: 0, unit: 'kWh', energyCharges: 0, taxes: 0, otherCharges: 0, currency: 'PKR', dueDate: date(new Date()), issueDate: date(new Date()) });

export function BillingPage() {
  const toast = useToast();
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<InvoiceInput>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [paymentFor, setPaymentFor] = useState<string | null>(null);
  const [payment, setPayment] = useState({ amount: '', paymentDate: date(new Date()), reference: '', method: 'Bank transfer', notes: '' });
  const [filter, setFilter] = useState('ALL');
  const [historyFor, setHistoryFor] = useState<string | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const invoices = useAsync((signal) => billingApi.list(signal), []);
  const summary = useAsync((signal) => billingApi.summary(signal), []);
  const buildings = useAsync((signal) => structureApi.listBuildings(signal), []);
  const meters = useAsync((signal) => metersApi.list({ status: 'ACTIVE' }, signal), []);
  const rows = useMemo(() => (invoices.data ?? []).filter((i) => filter === 'ALL' || i.paymentStatus === filter || i.reconciliationStatus === filter), [invoices.data, filter]);

  const refresh = () => { invoices.reload(); summary.reload(); };
  const set = <K extends keyof InvoiceInput>(key: K, value: InvoiceInput[K]) => setForm((f) => ({ ...f, [key]: value }));
  const create = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await billingApi.create(form); toast.success('Utility invoice created.'); setForm(initial()); setShowCreate(false); refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to create invoice.'); }
    finally { setBusy(false); }
  };
  const reconcile = async (invoice: UtilityInvoice) => {
    try {
      const result = await billingApi.reconcile(invoice.id, undefined, 'Consumption compared with valid meter readings for the invoice billing period.');
      const r = result.reconciliation;
      toast.success(r ? `Reconciliation saved. Difference: ${r.difference.toLocaleString()} ${invoice.unit}.` : 'Reconciliation saved.'); refresh();
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Reconciliation failed.'); }
  };
  const addPayment = async (e: React.FormEvent) => {
    e.preventDefault(); if (!paymentFor) return; setBusy(true);
    try { await billingApi.addPayment(paymentFor, { amount: Number(payment.amount), paymentDate: payment.paymentDate, reference: payment.reference || undefined, method: payment.method || undefined, notes: payment.notes || undefined }); toast.success('Payment recorded.'); setPaymentFor(null); setPayment({ amount: '', paymentDate: date(new Date()), reference: '', method: 'Bank transfer', notes: '' }); refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Unable to record payment.'); }
    finally { setBusy(false); }
  };
  const upload = async (id: string, file?: File) => { if (!file) return; setUploading(id); try { await billingApi.upload(id, file); toast.success('Invoice document uploaded.'); refresh(); } catch (e) { toast.error(e instanceof Error ? e.message : 'Upload failed.'); } finally { setUploading(null); } };

  return <>
    <PageHeader title="Utility billing" description="Manage electricity invoices, compare billed units with meter consumption, and track full or partial payments." actions={<Button onClick={() => setShowCreate((v) => !v)}>{showCreate ? 'Close form' : 'Add utility invoice'}</Button>} />
    {summary.loading && !summary.data ? <LoadingBlock /> : summary.error ? <ErrorState error={summary.error} onRetry={summary.reload} /> : summary.data ? <div className="billing-kpis">
      <Kpi label="Invoices" value={String(summary.data.invoiceCount)} detail="Recorded utility invoices" />
      <Kpi label="Total invoiced" value={summary.data.totalInvoiced === null ? 'Multiple currencies' : money(summary.data.totalInvoiced, summary.data.currency)} detail={summary.data.totalsByCurrency.map(x => `${money(x.totalInvoiced, x.currency)}`).join(' · ') || 'All recorded invoices'} />
      <Kpi label="Payments recorded" value={summary.data.totalPaid === null ? 'Multiple currencies' : money(summary.data.totalPaid, summary.data.currency)} detail={summary.data.totalsByCurrency.map(x => money(x.totalPaid, x.currency)).join(' · ') || 'Full and partial payments'} />
      <Kpi label="Outstanding" value={summary.data.outstanding === null ? 'Multiple currencies' : money(summary.data.outstanding, summary.data.currency)} detail={`${summary.data.overdueCount} overdue · ${summary.data.pendingCount} pending or partial`} />
    </div> : null}

    {showCreate && <section className="billing-panel"><h2>New utility invoice</h2><p className="muted small">Enter invoice details from the electricity provider. Total amount is calculated from energy charges, taxes and other charges.</p>
      <form onSubmit={create} className="billing-form">
        <Field label="Invoice number" required><TextInput required value={form.invoiceNumber} onChange={e => set('invoiceNumber', e.target.value)} /></Field>
        <Field label="Utility provider" required><TextInput required value={form.provider} onChange={e => set('provider', e.target.value)} placeholder="e.g. Electricity distribution company" /></Field>
        <Field label="Billing period start" required><TextInput required type="date" value={form.billingPeriodStart} onChange={e => set('billingPeriodStart', e.target.value)} /></Field>
        <Field label="Billing period end" required><TextInput required type="date" value={form.billingPeriodEnd} onChange={e => set('billingPeriodEnd', e.target.value)} /></Field>
        <Field label="Billed units" required><TextInput required type="number" min="0.0001" step="0.0001" value={String(form.billedUnits || '')} onChange={e => set('billedUnits', Number(e.target.value))} /></Field>
        <Field label="Unit"><SelectInput value={form.unit} onChange={e => set('unit', e.target.value)}><option value="kWh">kWh</option><option value="MWh">MWh</option></SelectInput></Field>
        <Field label="Energy charges" required><TextInput required type="number" min="0" step="0.01" value={String(form.energyCharges || '')} onChange={e => set('energyCharges', Number(e.target.value))} /></Field>
        <Field label="Taxes"><TextInput type="number" min="0" step="0.01" value={String(form.taxes || '')} onChange={e => set('taxes', Number(e.target.value))} /></Field>
        <Field label="Other charges"><TextInput type="number" min="0" step="0.01" value={String(form.otherCharges || '')} onChange={e => set('otherCharges', Number(e.target.value))} /></Field>
        <Field label="Currency"><SelectInput value={form.currency} onChange={e => set('currency', e.target.value)}><option>PKR</option><option>USD</option><option>AED</option><option>EUR</option><option>GBP</option></SelectInput></Field>
        <Field label="Issue date"><TextInput type="date" value={form.issueDate ?? ''} onChange={e => set('issueDate', e.target.value)} /></Field>
        <Field label="Due date" required><TextInput required type="date" value={form.dueDate} onChange={e => set('dueDate', e.target.value)} /></Field>
        <Field label="Building (optional)"><SelectInput value={form.buildingId ?? ''} onChange={e => { set('buildingId', e.target.value || undefined); set('meterId', undefined); }}><option value="">Select building</option>{(buildings.data ?? []).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</SelectInput></Field>
        <Field label="Specific meter (optional)" hint="If selected, reconciliation uses only this meter."><SelectInput value={form.meterId ?? ''} onChange={e => set('meterId', e.target.value || undefined)}><option value="">Use building main meters</option>{(meters.data ?? []).filter(m => !form.buildingId || m.buildingId === form.buildingId).map(m => <option key={m.id} value={m.id}>{m.name} · {m.meterIdentifier}</option>)}</SelectInput></Field>
        <div className="billing-form__wide"><Field label="Notes"><TextArea value={form.notes ?? ''} onChange={e => set('notes', e.target.value)} /></Field></div>
        <div className="billing-form__wide"><div className="billing-total">Calculated invoice total <strong>{money(form.energyCharges + form.taxes + form.otherCharges, form.currency)}</strong></div><FormError error={error ? { message: error } as never : null} /></div>
        <div className="billing-form__wide billing-actions"><Button type="submit" loading={busy}>Save invoice</Button><Button variant="secondary" onClick={() => setShowCreate(false)}>Cancel</Button></div>
      </form>
    </section>}

    <section className="billing-panel"><div className="billing-toolbar"><div><h2>Invoices</h2><p className="muted small">Invoice reconciliation and payment status are tracked separately.</p></div><Field label="Filter"><SelectInput value={filter} onChange={e => setFilter(e.target.value)}><option value="ALL">All invoices</option><option value="PENDING">Pending</option><option value="PARTIALLY_PAID">Partially paid</option><option value="PAID">Paid</option><option value="OVERDUE">Overdue</option><option value="DISCREPANCY">Consumption discrepancy</option><option value="REVIEWED">Reconciled / reviewed</option></SelectInput></Field></div>
      {invoices.loading && !invoices.data ? <LoadingBlock /> : invoices.error && !invoices.data ? <ErrorState error={invoices.error} onRetry={invoices.reload} /> : rows.length === 0 ? <div className="monitor-empty">No invoices match this filter. Add your first utility invoice to get started.</div> : <div className="table-wrap"><table className="table billing-table"><thead><tr><th>Invoice / provider</th><th>Billing period</th><th>Units</th><th>Amount</th><th>Payment</th><th>Reconciliation</th><th>Actions</th></tr></thead><tbody>{rows.map(i => <>{<tr key={i.id}>
        <td data-label="Invoice / provider"><strong>{i.invoiceNumber}</strong><br/><span className="muted small">{i.provider}</span>{i.building && <><br/><span className="muted small">{i.building.name}</span></>}</td>
        <td data-label="Billing period">{new Date(i.billingPeriodStart).toLocaleDateString()} – {new Date(i.billingPeriodEnd).toLocaleDateString()}<br/><span className="muted small">Due {new Date(i.dueDate).toLocaleDateString()}</span></td>
        <td data-label="Units">{i.billedUnits.toLocaleString()} {i.unit}{i.recordedConsumption !== null && <><br/><span className="muted small">Meter: {i.recordedConsumption.toLocaleString()} {i.unit}</span></>}</td>
        <td data-label="Amount"><strong>{money(i.totalAmount, i.currency)}</strong><br/><span className="muted small">Paid {money(i.paidAmount, i.currency)} · Due {money(i.outstandingAmount, i.currency)}</span></td>
        <td data-label="Payment"><Status value={i.paymentStatus}/></td>
        <td data-label="Reconciliation"><Status value={i.reconciliationStatus}/>{i.consumptionDifference !== null && <><br/><span className="muted small">Δ {i.consumptionDifference.toLocaleString()} {i.unit}</span></>}</td>
        <td data-label="Actions"><div className="billing-row-actions"><Button size="sm" variant="secondary" onClick={() => void reconcile(i)}>Reconcile</Button><Button size="sm" variant="ghost" onClick={() => setHistoryFor(historyFor === i.id ? null : i.id)}>{historyFor === i.id ? 'Hide history' : `Payment history (${i.payments.length})`}</Button>{i.outstandingAmount > 0.009 && <Button size="sm" onClick={() => { setPaymentFor(i.id); setPayment(p => ({ ...p, amount: i.outstandingAmount.toFixed(2) })); }}>Record payment</Button>}<label className="btn btn--sm btn--secondary billing-upload">{uploading === i.id ? 'Uploading…' : i.attachmentOriginalName ? 'Replace document' : 'Attach PDF'}<input type="file" accept="application/pdf,image/png,image/jpeg" hidden disabled={uploading === i.id} onChange={e => void upload(i.id, e.target.files?.[0])}/></label>{i.attachmentOriginalName && <span className="muted small" title={i.attachmentOriginalName}>Document attached</span>}</div></td>
        </tr>}{historyFor === i.id && <tr key={`${i.id}-history`}><td colSpan={7} data-label="Payment history"><strong>Payment history</strong>{i.payments.length ? <div className="billing-history">{i.payments.map(p => <div key={p.id}><span>{new Date(p.paymentDate).toLocaleDateString()} · {p.method ?? 'Payment'}{p.reference ? ` · ${p.reference}` : ''}</span><strong>{money(p.amount, i.currency)}</strong></div>)}</div> : <p className="muted small">No payments have been recorded for this invoice.</p>}</td></tr>}</>)}</tbody></table></div>}
    </section>

    {paymentFor && <section className="billing-panel"><div className="billing-toolbar"><h2>Record payment</h2><Button variant="secondary" size="sm" onClick={() => setPaymentFor(null)}>Close</Button></div><form onSubmit={addPayment} className="billing-form billing-form--payment">
      <Field label="Payment amount" required><TextInput required type="number" min="0.01" step="0.01" value={payment.amount} onChange={e => setPayment(p => ({ ...p, amount: e.target.value }))}/></Field>
      <Field label="Payment date" required><TextInput required type="date" value={payment.paymentDate} onChange={e => setPayment(p => ({ ...p, paymentDate: e.target.value }))}/></Field>
      <Field label="Reference"><TextInput value={payment.reference} onChange={e => setPayment(p => ({ ...p, reference: e.target.value }))} placeholder="Bank transaction / receipt ID"/></Field>
      <Field label="Method"><SelectInput value={payment.method} onChange={e => setPayment(p => ({ ...p, method: e.target.value }))}><option>Bank transfer</option><option>Cheque</option><option>Cash</option><option>Online payment</option><option>Other</option></SelectInput></Field>
      <div className="billing-form__wide"><Field label="Notes"><TextArea value={payment.notes} onChange={e => setPayment(p => ({ ...p, notes: e.target.value }))}/></Field></div>
      <div className="billing-form__wide"><Button type="submit" loading={busy}>Save payment</Button></div>
    </form></section>}
    <div className="billing-note"><strong>Reconciliation logic</strong><p>Invoice reconciliation compares billed units with valid recorded meter consumption for the billing period. Building-level comparisons use main meters only to avoid counting both a main meter and its submeters. Payment reconciliation is separate: the outstanding balance is invoice total minus recorded payments.</p></div>
  </>;
}
function Kpi({ label, value, detail }: { label: string; value: string; detail: string }) { return <article className="monitor-kpi"><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>; }
function Status({ value }: { value: string }) { const tone = value === 'PAID' || value === 'MATCHED' || value === 'REVIEWED' ? 'green' : value === 'OVERDUE' || value === 'DISCREPANCY' ? 'red' : 'amber'; return <span className={`badge badge--${tone}`}>{value.replaceAll('_', ' ').toLowerCase()}</span>; }
