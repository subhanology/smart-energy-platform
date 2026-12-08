import { useEffect, useState, type FormEvent } from 'react';
import { alertsApi, type AlertItem, type AlertRule, type AlertRuleInput, type AlertStatus, type NotificationItem } from '../../api/alerts.api';
import { metersApi } from '../../api/meters.api';
import { structureApi } from '../../api/structure.api';
import { Button } from '../../components/Button';
import { ErrorState, LoadingBlock } from '../../components/Feedback';
import { Field, SelectInput, TextInput } from '../../components/Form';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import type { Building, Department } from '../../types/api';

const emptyRule: AlertRuleInput = { name: '', targetType: 'DEPARTMENT', departmentId: '', period: 'DAILY', threshold: 1000, severity: 'WARNING', cooldownMinutes: 1440 };
export function AlertsPage() {
  const toast = useToast();
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [meters, setMeters] = useState<{id:string;name:string;meterIdentifier:string}[]>([]);
  const [form, setForm] = useState<AlertRuleInput>(emptyRule);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [evaluationResult, setEvaluationResult] = useState<{ evaluatedRules: number; evaluatedBudgets: number; generatedAlerts: number } | null>(null);
  const [filter, setFilter] = useState('');
  const load = async () => {
    setLoading(true); setError('');
    try {
      const [a,r,b,d,m,n] = await Promise.all([alertsApi.list(filter || undefined), alertsApi.rules(), structureApi.listBuildings(), structureApi.listDepartments(), metersApi.list({status:'ACTIVE'}), alertsApi.notifications()]);
      setAlerts(a); setRules(r); setBuildings(b); setDepartments(d); setMeters(m); setNotifications(n.filter(item => !item.readAt));
    } catch(e) { setError(e instanceof Error ? e.message : 'Unable to load alerts.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [filter]);
  const set = <K extends keyof AlertRuleInput>(key: K, value: AlertRuleInput[K]) => setForm(old => ({...old, [key]: value}));
  const saveRule = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    try {
      const payload = {...form, threshold:Number(form.threshold), cooldownMinutes:Number(form.cooldownMinutes),
        meterId: form.targetType === 'METER' ? form.meterId : undefined,
        buildingId: form.targetType === 'BUILDING' ? form.buildingId : undefined,
        departmentId: form.targetType === 'DEPARTMENT' ? form.departmentId : undefined};
      await alertsApi.createRule(payload); toast.success('Threshold rule created.'); setForm(emptyRule); setShowForm(false); await load();
    } catch(e) { toast.error(e instanceof Error ? e.message : 'Unable to save threshold rule.'); }
    finally { setBusy(false); }
  };
  const evaluate = async () => { setBusy(true); try { const r = await alertsApi.evaluate(); setEvaluationResult(r); toast.success(`Evaluation complete: ${r.generatedAlerts} new alert(s) generated.`); await load(); } catch(e) { toast.error(e instanceof Error ? e.message : 'Evaluation failed.'); } finally { setBusy(false); } };
  const changeStatus = async (alert: AlertItem, status: AlertStatus) => { try { await alertsApi.update(alert.id,{status,note:status==='RESOLVED'?'Resolved from the alerts dashboard.':undefined}); toast.success('Alert updated.'); await load(); } catch(e) { toast.error(e instanceof Error ? e.message : 'Unable to update alert.'); } };
  return <>
    <PageHeader title="Thresholds & alerts" actions={<><Button variant="secondary" onClick={() => setShowForm(v=>!v)}>{showForm?'Close form':'Add threshold'}</Button><Button onClick={() => void evaluate()} loading={busy}>Evaluate now</Button></>} />
    {showForm && <section className="billing-panel"><h2>New consumption threshold</h2><form className="budget-form" onSubmit={saveRule}>
      <Field label="Rule name" required><TextInput required minLength={3} value={form.name} onChange={e=>set('name',e.target.value)} placeholder="Engineering Block daily limit" /></Field>
      <Field label="Applies to"><SelectInput value={form.targetType} onChange={e=>set('targetType',e.target.value as AlertRuleInput['targetType'])}><option value="METER">Meter</option><option value="BUILDING">Building</option><option value="DEPARTMENT">Department</option></SelectInput></Field>
      {form.targetType==='METER' && <Field label="Meter" required><SelectInput required value={form.meterId??''} onChange={e=>set('meterId',e.target.value)}><option value="">Select meter</option>{meters.map(m=><option key={m.id} value={m.id}>{m.name} · {m.meterIdentifier}</option>)}</SelectInput></Field>}
      {form.targetType==='BUILDING' && <Field label="Building" required><SelectInput required value={form.buildingId??''} onChange={e=>set('buildingId',e.target.value)}><option value="">Select building</option>{buildings.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</SelectInput></Field>}
      {form.targetType==='DEPARTMENT' && <Field label="Department" required><SelectInput required value={form.departmentId??''} onChange={e=>set('departmentId',e.target.value)}><option value="">Select department</option>{departments.map(d=><option key={d.id} value={d.id}>{d.name} · {d.code}</option>)}</SelectInput></Field>}
      <Field label="Evaluation period"><SelectInput value={form.period} onChange={e=>set('period',e.target.value as AlertRuleInput['period'])}><option value="DAILY">Daily</option><option value="WEEKLY">Weekly</option><option value="MONTHLY">Monthly</option></SelectInput></Field>
      <Field label="Consumption threshold" required><TextInput required type="number" min="1" step="1" value={String(form.threshold)} onChange={e=>set('threshold',Number(e.target.value))}/></Field>
      <Field label="Severity"><SelectInput value={form.severity} onChange={e=>set('severity',e.target.value as AlertRuleInput['severity'])}><option value="INFO">Info</option><option value="WARNING">Warning</option><option value="CRITICAL">Critical</option></SelectInput></Field>
      <Field label="Duplicate cooldown (minutes)"><TextInput type="number" min="0" max="10080" value={String(form.cooldownMinutes)} onChange={e=>set('cooldownMinutes',Number(e.target.value))}/></Field>
      <div className="budget-form__wide"><Button type="submit" loading={busy}>Save threshold rule</Button></div>
    </form></section>}
    {loading ? <LoadingBlock/> : error ? <ErrorState error={error} onRetry={load}/> : <>
      {evaluationResult && <section className="billing-panel"><div className="monitor-panel__head"><h2>Last evaluation</h2><Button size="sm" variant="ghost" onClick={() => setEvaluationResult(null)}>Dismiss</Button></div><div className="monitor-kpis"><article className="monitor-kpi"><span>Rules checked</span><strong>{evaluationResult.evaluatedRules}</strong></article><article className="monitor-kpi"><span>Budgets checked</span><strong>{evaluationResult.evaluatedBudgets}</strong></article><article className="monitor-kpi"><span>New alerts</span><strong>{evaluationResult.generatedAlerts}</strong></article></div>{evaluationResult.generatedAlerts===0 && <p className="muted small">No new alert was created. Check whether consumption reached the threshold, whether an unresolved alert already exists, or whether the duplicate cooldown is still active.</p>}</section>}
      <section className="monitor-kpis">
        <article className="monitor-kpi"><span>Open alerts</span><strong>{alerts.filter(a=>a.status!=='RESOLVED').length}</strong><small>Requires attention</small></article>
        <article className="monitor-kpi"><span>Critical</span><strong>{alerts.filter(a=>a.severity==='CRITICAL'&&a.status!=='RESOLVED').length}</strong><small>Unresolved critical alerts</small></article>
        <article className="monitor-kpi"><span>Active rules</span><strong>{rules.filter(r=>r.enabled).length}</strong><small>Consumption thresholds</small></article>
      </section>
      <section className="billing-panel"><div className="monitor-panel__head"><h2>In-app notifications</h2><span className="muted small">{notifications.filter(n=>!n.readAt).length} unread</span></div>
        {notifications.length===0?<p className="muted small">No unread notifications.</p>:<div className="billing-history">{notifications.slice(0,8).map(n=><div key={n.id}><span><strong>{n.title}</strong><br/><small>{n.message}</small></span><span><Button size="sm" variant="ghost" onClick={async()=>{await alertsApi.markRead(n.id);setNotifications(current=>current.filter(item=>item.id!==n.id));}}>Mark read</Button><br/><small>{new Date(n.createdAt).toLocaleString()}</small></span></div>)}</div>}
      </section>
      <section className="billing-panel"><div className="monitor-panel__head"><h2>Alert history</h2><Field label="Status"><SelectInput value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All statuses</option><option value="OPEN">Open</option><option value="ACKNOWLEDGED">Acknowledged</option><option value="INVESTIGATING">Investigating</option><option value="RESOLVED">Resolved</option></SelectInput></Field></div>
        {alerts.length===0 ? <div className="monitor-empty">No alerts found. Create a threshold rule and select Evaluate now, or add a valid meter reading to trigger automatic evaluation.</div> :
        <div className="table-wrap"><table className="table"><thead><tr><th>Alert</th><th>Severity</th><th>Status</th><th>Observed / threshold</th><th>Created</th><th>Actions</th></tr></thead><tbody>{alerts.map(a=><tr key={a.id}><td><strong>{a.title}</strong><div className="muted small">{a.description}</div></td><td><span className={`badge ${a.severity==='CRITICAL'?'badge--red':a.severity==='WARNING'?'badge--amber':'badge--green'}`}>{a.severity}</span></td><td>{a.status.replaceAll('_',' ')}</td><td>{a.observedValue??'—'} / {a.thresholdValue??'—'}</td><td>{new Date(a.createdAt).toLocaleString()}</td><td><div className="row">{a.status==='OPEN'&&<Button size="sm" variant="secondary" onClick={()=>void changeStatus(a,'ACKNOWLEDGED')}>Acknowledge</Button>}{a.status==='ACKNOWLEDGED'&&<Button size="sm" variant="secondary" onClick={()=>void changeStatus(a,'INVESTIGATING')}>Investigate</Button>}{a.status!=='RESOLVED'&&<Button size="sm" onClick={()=>void changeStatus(a,'RESOLVED')}>Resolve</Button>}{a.status==='RESOLVED'&&<Button size="sm" variant="secondary" onClick={()=>void changeStatus(a,'OPEN')}>Reopen</Button>}</div></td></tr>)}</tbody></table></div>}
      </section>
      <section className="billing-panel"><h2>Configured threshold rules</h2>{rules.length===0?<p className="muted small">No threshold rules configured.</p>:<div className="table-wrap"><table className="table"><thead><tr><th>Rule</th><th>Target</th><th>Period</th><th>Threshold</th><th>Severity</th><th>Enabled</th></tr></thead><tbody>{rules.map(r=><tr key={r.id}><td>{r.name}</td><td>{r.targetType}</td><td>{r.period}</td><td>{r.threshold}</td><td>{r.severity}</td><td><input aria-label={`Enable ${r.name}`} type="checkbox" checked={r.enabled} onChange={async e=>{await alertsApi.updateRule(r.id,{enabled:e.target.checked}); await load();}}/></td></tr>)}</tbody></table></div>}</section>
    </>}
  </>;
}
