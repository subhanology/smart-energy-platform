import { useMemo, useState } from 'react';
import { analyticsApi } from '../../api/analytics.api';
import { structureApi } from '../../api/structure.api';
import { ErrorState, LoadingBlock } from '../../components/Feedback';
import { Field, SelectInput, TextInput } from '../../components/Form';
import { PageHeader } from '../../components/PageHeader';
import { useAsync } from '../../lib/hooks';

const today = new Date();
const dateValue = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const startDefault = new Date(today.getTime() - 29 * 86400000);
const fmt = (v: number, unit: string) => `${v.toLocaleString(undefined,{maximumFractionDigits:2})} ${unit}`;
export function AnalyticsPage() {
  const [from,setFrom] = useState(dateValue(startDefault));
  const [to,setTo] = useState(dateValue(today));
  const [dimension,setDimension] = useState<'BUILDING'|'DEPARTMENT'>('BUILDING');
  const [buildingId,setBuildingId] = useState('');
  const [departmentId,setDepartmentId] = useState('');
  const range = useMemo(()=>({from:`${from}T00:00:00.000Z`,to:`${to}T23:59:59.999Z`}),[from,to]);
  const benchmark = useAsync(signal=>analyticsApi.benchmark(range.from,range.to,dimension,signal),[range,dimension]);
  const comparison = useAsync(signal=>analyticsApi.compare(range.from,range.to,buildingId||undefined,departmentId||undefined,signal),[range,buildingId,departmentId]);
  const buildings = useAsync(signal=>structureApi.listBuildings(signal),[]);
  const departments = useAsync(signal=>structureApi.listDepartments(signal),[]);
  const report=benchmark.data, compare=comparison.data;
  return <>
    <PageHeader title="Benchmark & period analytics" description="Compare the current reporting period with the previous equivalent period and benchmark buildings or departments within your organization."/>
    <section className="monitor-filters">
      <Field label="From"><TextInput type="date" value={from} onChange={e=>setFrom(e.target.value)}/></Field>
      <Field label="To"><TextInput type="date" value={to} onChange={e=>setTo(e.target.value)}/></Field>
      <Field label="Benchmark by"><SelectInput value={dimension} onChange={e=>setDimension(e.target.value as 'BUILDING'|'DEPARTMENT')}><option value="BUILDING">Buildings</option><option value="DEPARTMENT">Departments</option></SelectInput></Field>
      <Field label="Compare building (optional)"><SelectInput value={buildingId} onChange={e=>setBuildingId(e.target.value)}><option value="">Entire organization</option>{(buildings.data??[]).map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</SelectInput></Field>
      <Field label="Compare department (optional)"><SelectInput value={departmentId} onChange={e=>setDepartmentId(e.target.value)}><option value="">All departments</option>{(departments.data??[]).map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</SelectInput></Field>
    </section>
    <section className="monitor-panel">
      <div className="monitor-panel__head"><div><h2>Period-over-period comparison</h2><p className="muted small">Selected period vs the immediately preceding period of equal duration</p></div></div>
      {comparison.loading&&!compare?<LoadingBlock/>:comparison.error&&!compare?<ErrorState error={comparison.error} onRetry={comparison.reload}/>:compare?<>
        <div className="monitor-kpis">{compare.comparisons.length?compare.comparisons.map(c=><article className="monitor-kpi" key={c.unit}><span>Change · {c.unit}</span><strong className={c.changePercent!==null&&c.changePercent>0?'analytics-up':c.changePercent!==null&&c.changePercent<0?'analytics-down':''}>{c.changePercent===null?'—':`${c.changePercent>0?'+':''}${c.changePercent.toFixed(1)}%`}</strong><small>Current {fmt(c.current,c.unit)} · Previous {fmt(c.previous,c.unit)}</small></article>):<p className="muted small">No valid consumption intervals in either period.</p>}</div>
        <p className="muted small">{compare.intervalCounts.current} current valid intervals · {compare.intervalCounts.previous} previous valid intervals</p>
      </>:null}
    </section>
    <section className="monitor-panel">
      <div className="monitor-panel__head"><div><h2>{dimension==='BUILDING'?'Building':'Department'} benchmark</h2><p className="muted small">Rankings and peer averages are calculated separately for each meter unit</p></div></div>
      {benchmark.loading&&!report?<LoadingBlock/>:benchmark.error&&!report?<ErrorState error={benchmark.error} onRetry={benchmark.reload}/>:report?<>
        <div className="monitor-kpis"><article className="monitor-kpi"><span>Entities compared</span><strong>{report.summary.entitiesCompared}</strong><small>{dimension.toLowerCase()}s with valid consumption</small></article>{report.summary.units.map(u=><article className="monitor-kpi" key={u.unit}><span>Organization total · {u.unit}</span><strong>{fmt(u.totalConsumption,u.unit)}</strong><small>Within selected reporting period</small></article>)}</div>
        {report.rankings.length?<div className="table-wrap"><table className="table"><thead><tr><th>Rank</th><th>{dimension==='BUILDING'?'Building':'Department'}</th><th>Consumption</th><th>Peer average</th><th>Vs peer average</th><th>Share</th><th>Meters</th></tr></thead><tbody>{report.rankings.map(r=><tr key={r.id+r.unit}><td>#{r.rank}</td><td><strong>{r.name}</strong><div className="muted small">{r.unit} · {r.peerCount} peers</div></td><td>{fmt(r.consumption,r.unit)}</td><td>{fmt(r.peerAverage,r.unit)}</td><td>{r.differenceFromPeerAveragePercent===null?'—':`${r.differenceFromPeerAveragePercent>0?'+':''}${r.differenceFromPeerAveragePercent.toFixed(1)}%`}</td><td>{r.shareOfUnitTotalPercent.toFixed(1)}%</td><td>{r.contributingMeters}</td></tr>)}</tbody></table></div>:<div className="monitor-empty">No valid consumption intervals found for this benchmark period.</div>}
        <div className="monitor-footnote"><strong>How to interpret this benchmark</strong><p>{report.methodology}</p></div>
      </>:null}
    </section>
  </>;
}
