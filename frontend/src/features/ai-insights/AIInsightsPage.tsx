import { useMemo, useState } from 'react';
import { aiInsightsApi, type AIAnomaly, type EnergyForecast } from '../../api/ai-insights.api';
import { metersApi } from '../../api/meters.api';
import { structureApi } from '../../api/structure.api';
import { ErrorState, LoadingBlock } from '../../components/Feedback';
import { Field, SelectInput, TextInput } from '../../components/Form';
import { PageHeader } from '../../components/PageHeader';
import { useAsync } from '../../lib/hooks';

const fmt = (v: number | string | null | undefined, unit = '') => v == null ? '—' : `${Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ''}`;
const date = (v: string) => new Date(v).toLocaleDateString();
const value = (v: unknown) => typeof v === 'number' ? v : Number(v ?? 0);

export function AIInsightsPage() {
  const [scope, setScope] = useState<'organization' | 'building' | 'department' | 'meter'>('organization');
  const [targetId, setTargetId] = useState('');
  const [horizonDays, setHorizonDays] = useState('7');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const forecasts = useAsync((signal) => aiInsightsApi.forecasts(signal), [revision]);
  const anomalies = useAsync((signal) => aiInsightsApi.anomalies(signal), [revision]);
  const buildings = useAsync((signal) => structureApi.listBuildings(signal), []);
  const departments = useAsync((signal) => structureApi.listDepartments(signal), []);
  const meters = useAsync((signal) => metersApi.list({ status: 'ACTIVE' }, signal), []);
  const targetOptions = useMemo(() => {
    if (scope === 'building') return (buildings.data ?? []).map(x => ({ id: x.id, name: x.name }));
    if (scope === 'department') return (departments.data ?? []).map(x => ({ id: x.id, name: x.name }));
    if (scope === 'meter') return (meters.data ?? []).map(x => ({ id: x.id, name: `${x.name} · ${x.meterIdentifier}` }));
    return [];
  }, [scope, buildings.data, departments.data, meters.data]);

  async function run(action: () => Promise<unknown>, success: (result: any) => string) {
    setBusy(true); setActionError(''); setNotice('');
    try {
      const result = await action();
      setNotice(success(result));
      setRevision(v => v + 1);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The request could not be completed.');
    } finally { setBusy(false); }
  }

  const createForecast = () => {
    const body = {
      ...(scope === 'building' ? { buildingId: targetId } : {}),
      ...(scope === 'department' ? { departmentId: targetId } : {}),
      ...(scope === 'meter' ? { meterId: targetId } : {}),
      horizonDays: Number(horizonDays),
    };
    return run(() => aiInsightsApi.createForecast(body), r => `Forecast generated for ${r.targetName}.`);
  };

  return <>
    <PageHeader title="AI forecasting & anomaly detection" description="Explore estimated future consumption and investigate unusual usage patterns from validated meter data." />
    <section className="monitor-panel">
      <div className="monitor-panel__head"><div><h2>Generate an energy forecast</h2><p className="muted small">Uses up to 180 days of valid daily consumption. At least 14 days of readings are required.</p></div></div>
      <div className="monitor-filters">
        <Field label="Forecast scope"><SelectInput value={scope} onChange={e => { setScope(e.target.value as typeof scope); setTargetId(''); }}><option value="organization">Entire organization</option><option value="building">Building</option><option value="department">Department</option><option value="meter">Individual meter</option></SelectInput></Field>
        {scope !== 'organization' && <Field label="Select target"><SelectInput value={targetId} onChange={e => setTargetId(e.target.value)}><option value="">Choose target</option>{targetOptions.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</SelectInput></Field>}
        <Field label="Forecast horizon"><SelectInput value={horizonDays} onChange={e => setHorizonDays(e.target.value)}><option value="7">Next 7 days</option><option value="14">Next 14 days</option><option value="30">Next 30 days</option></SelectInput></Field>
        <div className="monitor-action"><button className="button button--primary" disabled={busy || (scope !== 'organization' && !targetId)} onClick={createForecast}>{busy ? 'Processing…' : 'Generate forecast'}</button></div>
      </div>
      {actionError && <p className="form-error" role="alert">{actionError}</p>}
      {notice && <p className="form-success" role="status">{notice}</p>}
    </section>

    <section className="monitor-panel">
      <div className="monitor-panel__head"><div><h2>Forecast history</h2><p className="muted small">Predictions include an approximate 95% uncertainty interval.</p></div><button className="button button--secondary" disabled={busy} onClick={() => run(() => aiInsightsApi.evaluateForecasts(), r => `Evaluated ${r.evaluatedPoints} forecast points against available actual readings.`)}>Evaluate against actuals</button></div>
      {forecasts.loading && !forecasts.data ? <LoadingBlock /> : forecasts.error && !forecasts.data ? <ErrorState error={forecasts.error} onRetry={forecasts.reload} /> : forecasts.data?.length ? <div className="ai-forecast-list">{forecasts.data.map(f => <ForecastCard key={f.id} forecast={f} />)}</div> : <p className="muted">No forecasts yet. Generate one after your scope has at least 14 days of valid consumption history.</p>}
    </section>

    <section className="monitor-panel">
      <div className="monitor-panel__head"><div><h2>AI-detected unusual usage</h2><p className="muted small">Separate from rule-based threshold alerts. Findings indicate unusual patterns, not their physical cause.</p></div><button className="button button--primary" disabled={busy} onClick={() => run(() => aiInsightsApi.detectAnomalies(), r => `Checked ${r.evaluatedIntervals} intervals; found ${r.newAnomalies} new unusual usage pattern(s).`)}>Scan for anomalies</button></div>
      {anomalies.loading && !anomalies.data ? <LoadingBlock /> : anomalies.error && !anomalies.data ? <ErrorState error={anomalies.error} onRetry={anomalies.reload} /> : anomalies.data?.length ? <div className="ai-anomaly-list">{anomalies.data.map(a => <AnomalyCard key={a.id} anomaly={a} note={reviewNotes[a.id] ?? ''} onNote={v => setReviewNotes(old => ({ ...old, [a.id]: v }))} busy={busy} onReview={(status) => run(() => aiInsightsApi.reviewAnomaly(a.id, { status, reviewNote: reviewNotes[a.id] }), () => 'Anomaly review saved.')} />)}</div> : <p className="muted">No AI anomaly findings yet. Run a scan after enough valid meter history is available.</p>}
    </section>
    <p className="monitor-footnote"><strong>Important:</strong> Forecasts are estimates, not guaranteed outcomes. Anomaly detection flags statistical deviations only; a human should investigate before concluding that equipment has failed, energy is being wasted or electricity is being stolen.</p>
  </>;
}

function ForecastCard({ forecast }: { forecast: EnergyForecast }) {
  const history = forecast.historyPoints.slice(-14);
  const entries = [
    ...history.map(point => ({ id: point.id, at: point.periodStart, amount: value(point.actualConsumption), kind: 'actual' as const })),
    ...forecast.points.map(point => ({ id: point.id, at: point.periodStart, amount: value(point.predicted), kind: 'forecast' as const })),
  ];
  const max = Math.max(1, ...entries.map(point => point.amount));
  return <article className="ai-forecast-card">
    <div className="monitor-panel__head"><div><h3>{forecast.targetName}</h3><p className="muted small">{forecast.targetType.toLowerCase()} · Generated {new Date(forecast.generatedAt).toLocaleString()} · {forecast.modelName}</p></div><strong>{forecast.points.length}-day forecast</strong></div>
    <div className="ai-chart-legend"><span><i className="ai-legend-actual" /> Historical actual</span><span><i className="ai-legend-forecast" /> Predicted</span></div>
    <div className="ai-forecast-chart">{entries.map(point => <div className="ai-forecast-bar" key={point.id}><div className={`ai-forecast-bar__value ai-forecast-bar__value--${point.kind}`} style={{ height: `${Math.max(3, point.amount / max * 100)}%` }} /><strong>{fmt(point.amount, forecast.unit)}</strong><small>{date(point.at)}</small></div>)}</div>
    <p className="muted small">Historical data: {date(forecast.historyFrom)} – {date(forecast.historyTo)}. The chart shows the 14 latest actual daily totals alongside future estimates. Prediction intervals express uncertainty; they are not guarantees.</p>
    {forecast.budgetRisk && <div className="ai-budget-risk"><strong>Budget risk assessment</strong>{forecast.budgetRisk.available ? <><p>Forecast: <strong>{fmt(forecast.budgetRisk.forecastConsumption, forecast.unit)}</strong> · Combined allowance: <strong>{fmt(forecast.budgetRisk.allowedEnergy, forecast.unit)}</strong> · <strong>{forecast.budgetRisk.atRisk ? 'Potential budget risk' : 'Within configured allowance'}</strong></p><ul>{forecast.budgetRisk.budgets?.map(b => <li key={b.budgetId}>{b.name}: {b.currency} {fmt(b.budgetAmount)}</li>)}</ul></> : <p className="muted small">{forecast.budgetRisk.reason}</p>}</div>}
    <div className="table-wrap"><table className="table"><thead><tr><th>Forecast date</th><th>Predicted</th><th>95% lower</th><th>95% upper</th><th>Actual</th></tr></thead><tbody>{forecast.points.map(point => <tr key={point.id}><td>{date(point.periodStart)}</td><td>{fmt(point.predicted, forecast.unit)}</td><td>{fmt(point.lowerBound, forecast.unit)}</td><td>{fmt(point.upperBound, forecast.unit)}</td><td>{fmt(point.actualConsumption, forecast.unit)}</td></tr>)}</tbody></table></div>
  </article>;
}

function AnomalyCard({ anomaly, note, onNote, onReview, busy }: { anomaly: AIAnomaly; note: string; onNote: (v: string) => void; onReview: (s: 'REVIEWED' | 'CONFIRMED' | 'DISMISSED') => void; busy: boolean }) {
  return <article className="ai-anomaly-card">
    <div className="monitor-panel__head"><div><h3>{anomaly.meter.name} <span className="muted small">({anomaly.meter.meterIdentifier})</span></h3><p className="muted small">{anomaly.building.name}{anomaly.department ? ` · ${anomaly.department.name}` : ''} · {new Date(anomaly.periodStart).toLocaleString()} · {anomaly.meter.unit}</p></div><span className={`ai-severity ai-severity--${anomaly.severity.toLowerCase()}`}>{anomaly.severity}</span></div>
    <p>{anomaly.explanation}</p>
    <div className="ai-anomaly-metrics"><span>Observed <strong>{fmt(anomaly.observedConsumption, anomaly.meter.unit)}</strong></span><span>Historical median <strong>{fmt(anomaly.expectedConsumption, anomaly.meter.unit)}</strong></span><span>Deviation <strong>{fmt(anomaly.deviationPercent, '%')}</strong></span><span>Status <strong>{anomaly.status}</strong></span></div>
    {anomaly.status === 'OPEN' ? <><Field label="Investigation note"><TextInput value={note} onChange={e => onNote(e.target.value)} placeholder="Record what was found (optional)" /></Field><div className="ai-review-actions"><button className="button button--secondary" disabled={busy} onClick={() => onReview('REVIEWED')}>Mark reviewed</button><button className="button button--secondary" disabled={busy} onClick={() => onReview('CONFIRMED')}>Confirm finding</button><button className="button button--secondary" disabled={busy} onClick={() => onReview('DISMISSED')}>Dismiss</button></div></> : <p className="muted small">Reviewed {anomaly.reviewNote ? `— ${anomaly.reviewNote}` : ''}</p>}
  </article>;
}
