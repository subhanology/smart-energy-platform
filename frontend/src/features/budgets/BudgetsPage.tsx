import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { budgetsApi, type BudgetInput, type DepartmentBudget } from '../../api/budgets.api';
import { structureApi } from '../../api/structure.api';
import { Button } from '../../components/Button';
import { ErrorState, LoadingBlock } from '../../components/Feedback';
import { Field, SelectInput, TextInput } from '../../components/Form';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { formatDate } from '../../lib/format';
import type { Department } from '../../types/api';

const today = () => new Date().toISOString().slice(0, 10);
const money = (value: number, currency: string) => `${currency} ${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function BudgetsPage() {
  const toast = useToast();
  const [rows, setRows] = useState<DepartmentBudget[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [changeReason, setChangeReason] = useState('');
  const [revisionFor, setRevisionFor] = useState<string | null>(null);
  const [revisions, setRevisions] = useState<{version:number; amount:string; currency:string; changeReason:string; changedAt:string}[]>([]);
  const [form, setForm] = useState<BudgetInput>({
    departmentId: '', name: '', periodStart: today(), periodEnd: today(), amount: 0,
    currency: 'PKR', allocationMethod: 'PER_UNIT_TARIFF', tariffRate: 0, warningThreshold: 80,
  });
  const activeDepartments = useMemo(() => departments.filter(d => d.status === 'ACTIVE'), [departments]);
  const load = async () => {
    setLoading(true); setError('');
    try { const [b, d] = await Promise.all([budgetsApi.list(), structureApi.listDepartments()]); setRows(b); setDepartments(d); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to load department budgets.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const set = <K extends keyof BudgetInput>(key: K, value: BudgetInput[K]) => setForm(old => ({ ...old, [key]: value }));
  const create = async (e: FormEvent) => {
    e.preventDefault(); setSaving(true);
    try {
      const payload = { ...form, amount: Number(form.amount), ...(form.allocationMethod === 'PER_UNIT_TARIFF' ? { tariffRate: Number(form.tariffRate ?? 0) } : { tariffRate: undefined }) };
      if (editingId) { await budgetsApi.update(editingId, { ...payload, changeReason }); toast.success('Budget updated and previous version preserved.'); }
      else { await budgetsApi.create(payload); toast.success('Department budget created.'); }
      setShowForm(false); setEditingId(null); setChangeReason(''); setForm({ ...form, name: '', amount: 0 }); await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Unable to create budget.'); }
    finally { setSaving(false); }
  };
  const editBudget = (b: DepartmentBudget) => {
    setEditingId(b.id); setChangeReason('');
    setForm({ departmentId: b.departmentId, name: b.name, periodStart: b.periodStart.slice(0, 10), periodEnd: b.periodEnd.slice(0, 10), amount: b.amount, currency: b.currency, allocationMethod: b.allocationMethod, tariffRate: b.tariffRate ?? undefined, warningThreshold: b.warningThreshold });
    setShowForm(true);
  };
  const showRevisions = async (id: string) => {
    try { const result = await budgetsApi.revisions(id); setRevisions(result); setRevisionFor(id); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Unable to load budget history.'); }
  };
  return <>
    <PageHeader title="Department energy budgets" description="Set spending limits by department, track actual expenditure, and preserve every budget change." actions={<Button onClick={() => { setShowForm(v => !v); setEditingId(null); }}>{showForm ? 'Close form' : 'Create budget'}</Button>} />
    {showForm && <section className="billing-panel">
      <h2>{editingId ? 'Update department budget' : 'New department budget'}</h2>
      <form className="budget-form" onSubmit={create}>
        <Field label="Department" required><SelectInput required value={form.departmentId} onChange={e => set('departmentId', e.target.value)}><option value="">Select department</option>{activeDepartments.map(d => <option key={d.id} value={d.id}>{d.name} · {d.code}</option>)}</SelectInput></Field>
        <Field label="Budget name" required><TextInput required value={form.name} onChange={e => set('name', e.target.value)} placeholder="Q1 electricity budget" /></Field>
        <Field label="Period start" required><TextInput required type="date" value={form.periodStart} onChange={e => set('periodStart', e.target.value)} /></Field>
        <Field label="Period end" required><TextInput required type="date" value={form.periodEnd} onChange={e => set('periodEnd', e.target.value)} /></Field>
        <Field label="Budget amount" required><TextInput required type="number" min="0.01" step="0.01" value={String(form.amount || '')} onChange={e => set('amount', Number(e.target.value))} /></Field>
        <Field label="Currency"><SelectInput value={form.currency} onChange={e => set('currency', e.target.value)}><option>PKR</option><option>USD</option><option>AED</option><option>EUR</option><option>GBP</option></SelectInput></Field>
        <Field label="Cost allocation method"><SelectInput value={form.allocationMethod} onChange={e => set('allocationMethod', e.target.value as BudgetInput['allocationMethod'])}><option value="PER_UNIT_TARIFF">Recorded consumption × tariff</option><option value="ALLOCATED_INVOICE">Allocate utility invoice costs</option></SelectInput></Field>
        {form.allocationMethod === 'PER_UNIT_TARIFF' && <Field label="Tariff rate per unit" required hint="In the selected budget currency per meter unit."><TextInput required type="number" min="0" step="0.000001" value={String(form.tariffRate ?? '')} onChange={e => set('tariffRate', Number(e.target.value))} /></Field>}
        <Field label="Warning threshold (%)"><TextInput type="number" min="1" max="100" step="1" value={String(form.warningThreshold)} onChange={e => set('warningThreshold', Number(e.target.value))} /></Field>
        <div className="budget-form__wide"><p className="muted small">Invoice allocation uses matching-currency invoices whose billing periods fall within the budget period. Building-level invoice amounts are shared by department consumption.</p>{editingId && <Field label="Reason for change" required><TextInput required minLength="3" value={changeReason} onChange={e => setChangeReason(e.target.value)} placeholder="Explain why this budget is changing" /></Field>}<Button type="submit" loading={saving}>{editingId ? "Save budget changes" : "Save budget"}</Button></div>
      </form>
    </section>}
    {loading ? <LoadingBlock /> : error ? <ErrorState error={error} onRetry={load} /> : rows.length === 0 ? <div className="monitor-empty">No budgets yet. Create a department budget to begin tracking expenditure.</div> : <div className="table-wrap"><table className="table"><thead><tr><th>Department / period</th><th>Budget</th><th>Actual expenditure</th><th>Utilization</th><th>Remaining</th><th>Status</th><th>History</th></tr></thead><tbody>{rows.map(b => <tr key={b.id}>
      <td><strong>{b.department.name}</strong><div className="muted small">{b.name} · {formatDate(b.periodStart)} – {formatDate(b.periodEnd)}</div><div className="muted small">{b.allocationMethod === 'PER_UNIT_TARIFF' ? `Tariff: ${b.tariffRate ?? 0} / unit` : 'Invoice allocation'}</div></td>
      <td>{money(b.amount, b.currency)}</td><td>{money(b.actualExpenditure, b.currency)}</td>
      <td><strong>{b.utilization.toFixed(1)}%</strong><div className="budget-track"><i style={{ width: `${Math.min(100, b.utilization)}%` }} /></div></td>
      <td className={b.remainingBalance < 0 ? 'budget-negative' : ''}>{money(b.remainingBalance, b.currency)}</td>
      <td><span className={`badge ${b.status === 'EXCEEDED' ? 'badge--red' : b.status === 'APPROACHING' ? 'badge--amber' : 'badge--green'}`}>{b.status.replaceAll('_', ' ')}</span></td>
      <td><div className="row"><Button size="sm" variant="secondary" onClick={() => editBudget(b)}>Edit</Button><Button size="sm" variant="ghost" onClick={() => void showRevisions(b.id)}>v{b.version} · History</Button></div></td>
    </tr>)}</tbody></table></div>}
    {revisionFor && <section className="billing-panel"><div className="monitor-panel__head"><h2>Budget revision history</h2><Button size="sm" variant="ghost" onClick={() => setRevisionFor(null)}>Close</Button></div>{revisions.length === 0 ? <p className="muted small">No changes have been made to this budget.</p> : <div className="billing-history">{revisions.map(r => <div key={r.version}><span><strong>Version {r.version}</strong><br/><small>{r.changeReason}</small></span><span>{money(Number(r.amount), r.currency)}<br/><small>{formatDate(r.changedAt)}</small></span></div>)}</div>}</section>}
    <div className="billing-note"><strong>How expenditure is calculated</strong><p>Only valid meter-reading consumption is used. Per-unit budgets multiply department consumption by the configured tariff. Invoice budgets allocate matching utility invoice costs. Different currencies are never combined.</p></div>
  </>;
}
