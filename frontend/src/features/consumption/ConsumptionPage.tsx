import { useMemo, useState } from 'react';
import { consumptionApi, type ConsumptionFilters, type ConsumptionOverview } from '../../api/consumption.api';
import { metersApi } from '../../api/meters.api';
import { structureApi } from '../../api/structure.api';
import { ErrorState, LoadingBlock } from '../../components/Feedback';
import { Field, SelectInput, TextInput } from '../../components/Form';
import { PageHeader } from '../../components/PageHeader';
import { useAsync } from '../../lib/hooks';

const today = new Date();
const dateInput = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const initialFrom = new Date(today.getTime() - 29 * 86400000);
const fmt = (n: number | null, unit?: string | null) => n === null ? '—' : `${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ''}`;

export function ConsumptionPage() {
  const [from, setFrom] = useState(dateInput(initialFrom));
  const [to, setTo] = useState(dateInput(today));
  const [buildingId, setBuildingId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [meterId, setMeterId] = useState('');
  const [granularity, setGranularity] = useState<ConsumptionFilters['granularity']>('day');
  const filters = useMemo(() => ({ from: `${from}T00:00:00.000Z`, to: `${to}T23:59:59.999Z`, buildingId: buildingId || undefined, departmentId: departmentId || undefined, meterId: meterId || undefined, granularity }), [from, to, buildingId, departmentId, meterId, granularity]);
  const report = useAsync((signal) => consumptionApi.overview(filters, signal), [filters]);
  const buildings = useAsync((signal) => structureApi.listBuildings(signal), []);
  const departments = useAsync((signal) => structureApi.listDepartments(signal), []);
  const meters = useAsync((signal) => metersApi.list({ buildingId: buildingId || undefined, status: 'ACTIVE' }, signal), [buildingId]);
  const data = report.data;

  return <>
    <PageHeader title="Energy monitoring" description="Understand electricity consumption from validated cumulative meter readings." />
    <section className="monitor-filters">
      <Field label="From"><TextInput type="date" value={from} onChange={e => setFrom(e.target.value)} /></Field>
      <Field label="To"><TextInput type="date" value={to} onChange={e => setTo(e.target.value)} /></Field>
      <Field label="Building"><SelectInput value={buildingId} onChange={e => { setBuildingId(e.target.value); setDepartmentId(''); setMeterId(''); }}><option value="">All buildings</option>{(buildings.data ?? []).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</SelectInput></Field>
      <Field label="Department"><SelectInput value={departmentId} onChange={e => setDepartmentId(e.target.value)}><option value="">All departments</option>{(departments.data ?? []).filter(d => !buildingId || d.building?.id === buildingId).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</SelectInput></Field>
      <Field label="Meter"><SelectInput value={meterId} onChange={e => setMeterId(e.target.value)}><option value="">All meters</option>{(meters.data ?? []).map(m => <option key={m.id} value={m.id}>{m.name} · {m.meterIdentifier}</option>)}</SelectInput></Field>
      <Field label="Interval"><SelectInput value={granularity} onChange={e => setGranularity(e.target.value as ConsumptionFilters['granularity'])}><option value="hour">Hourly</option><option value="day">Daily</option><option value="week">Weekly</option><option value="month">Monthly</option></SelectInput></Field>
    </section>
    {report.loading && !data ? <LoadingBlock /> : report.error && !data ? <ErrorState error={report.error} onRetry={report.reload} /> : data ? <>
      <div className="monitor-kpis">
        <Kpi label="Total consumption" value={data.summary.totalConsumption === null ? 'Mixed units' : fmt(data.summary.totalConsumption, data.summary.unit)} detail={`${data.summary.readingIntervals} valid consumption intervals`} />
        <Kpi label="Average per interval" value={fmt(data.summary.averagePerInterval, data.summary.unit)} detail={`Based on ${data.series.length || data.summary.readingIntervals} available intervals`} />
        <Kpi label="Peak interval" value={fmt(data.summary.peakInterval?.value ?? null, data.summary.unit)} detail={data.summary.peakInterval?.at ? new Date(data.summary.peakInterval.at).toLocaleString() : 'No interval data'} />
        <Kpi label="Active meters" value={String(data.summary.activeMeters)} detail={`${data.summary.readingsNeedingReview} readings need review`} />
      </div>
      <section className="monitor-panel">
        <div className="monitor-panel__head"><div><h2>Consumption trend</h2><p className="muted small">{granularity?.[0].toUpperCase()}{granularity?.slice(1)} totals from valid readings</p></div><span className="muted small">{data.summary.unit ?? 'Multiple units'}</span></div>
        {data.series.length ? <TrendChart data={data.series} /> : <div className="monitor-empty">{data.dataQuality.chartSuppressedReason ?? (data.summary.readingIntervals ? 'No chartable intervals are available.' : 'No valid consumption intervals exist for this period. Add at least two valid readings for a meter to calculate consumption.')}</div>}
      </section>
      <div className="monitor-breakdowns">
        <Breakdown title="Consumption by building" rows={data.buildings.map(x => ({ name: x.name, value: x.value, unit: x.unit }))} />
        <Breakdown title="Consumption by department" rows={data.departments.map(x => ({ name: x.name, value: x.value, unit: x.unit }))} />
      </div>
      <section className="monitor-panel"><div className="monitor-panel__head"><h2>Highest-consuming meters</h2></div>{data.meters.length ? <div className="table-wrap"><table className="table"><thead><tr><th>Meter</th><th>Meter ID</th><th className="is-right">Consumption</th></tr></thead><tbody>{data.meters.slice(0, 10).map(m => <tr key={`${m.id}-${m.unit}`}><td>{m.name}</td><td>{m.identifier}</td><td className="is-right">{fmt(m.value, m.unit)}</td></tr>)}</tbody></table></div> : <p className="muted">No meter consumption data for this period.</p>}</section>
      <section className="monitor-footnote"><strong>Data quality & interpretation</strong><p>{data.dataQuality.note}</p>{data.latestReading && <p>Latest valid reading: <strong>{data.latestReading.meter.name}</strong> ({data.latestReading.meter.meterIdentifier}) — {fmt(Number(data.latestReading.readingValue), data.latestReading.meter.unit)} at {new Date(data.latestReading.readingAt).toLocaleString()}.</p>}</section>
    </> : null}
  </>;
}

function Kpi({ label, value, detail }: { label: string; value: string; detail: string }) { return <article className="monitor-kpi"><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>; }
function Breakdown({ title, rows }: { title: string; rows: { name: string; value: number; unit: string }[] }) { const max = Math.max(...rows.map(r => r.value), 1); return <section className="monitor-panel"><h2>{title}</h2>{rows.length ? <div className="breakdown-list">{rows.slice(0, 8).map((r) => <div className="breakdown-item" key={`${r.name}-${r.unit}`}><div><span>{r.name}</span><strong>{fmt(r.value, r.unit)}</strong></div><div className="breakdown-track"><i style={{ width: `${Math.max(2, r.value / max * 100)}%` }} /></div></div>)}</div> : <p className="muted small">No consumption data available.</p>}</section>; }
function TrendChart({ data }: { data: ConsumptionOverview['series'] }) { const width = 900, height = 260, pad = 34; const max = Math.max(...data.map(d => d.value), 1); const points = data.map((d, i) => ({ x: pad + (data.length === 1 ? 0 : i * (width - pad * 2) / (data.length - 1)), y: height - pad - d.value / max * (height - pad * 2), ...d })); const line = points.map(p => `${p.x},${p.y}`).join(' '); const area = `${pad},${height-pad} ${line} ${points[points.length-1]?.x ?? pad},${height-pad}`; return <div className="trend-chart"><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Consumption trend chart"><line x1={pad} y1={height-pad} x2={width-pad} y2={height-pad} className="chart-axis"/><line x1={pad} y1={pad} x2={pad} y2={height-pad} className="chart-axis"/><polygon points={area} className="chart-area"/><polyline points={line} className="chart-line"/>{points.map((p) => <circle key={p.at} cx={p.x} cy={p.y} r="3.5" className="chart-point"><title>{new Date(p.at).toLocaleString()}: {p.value.toLocaleString()}</title></circle>)}<text x={pad} y={height-8} className="chart-label">{new Date(data[0].at).toLocaleDateString()}</text><text x={width-pad} y={height-8} textAnchor="end" className="chart-label">{new Date(data[data.length-1].at).toLocaleDateString()}</text><text x={pad} y={pad-10} className="chart-label">{max.toLocaleString()}</text></svg></div>; }
