import { useMemo, useState } from 'react';
import { efficiencyApi } from '../../api/efficiency.api';
import { structureApi } from '../../api/structure.api';
import { ErrorState, LoadingBlock } from '../../components/Feedback';
import { Field, SelectInput, TextInput } from '../../components/Form';
import { PageHeader } from '../../components/PageHeader';
import { useAsync } from '../../lib/hooks';

const today = new Date();
const dateValue = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const fmt = (v: number, unit: string) => `${v.toLocaleString(undefined,{maximumFractionDigits:2})} ${unit}`;
export function EfficiencyReportPage() {
  const [from,setFrom] = useState(dateValue(new Date(today.getTime()-29*86400000)));
  const [to,setTo] = useState(dateValue(today));
  const [buildingId,setBuildingId] = useState('');
  const [departmentId,setDepartmentId] = useState('');
  const range=useMemo(()=>({from:`${from}T00:00:00.000Z`,to:`${to}T23:59:59.999Z`}),[from,to]);
  const report=useAsync(signal=>efficiencyApi.report(range.from,range.to,buildingId||undefined,departmentId||undefined,signal),[range,buildingId,departmentId]);
  const buildings=useAsync(signal=>structureApi.listBuildings(signal),[]);
  const departments=useAsync(signal=>structureApi.listDepartments(signal),[]);
  const data=report.data;
  const exportCsv=()=>{
    if(!data)return;
    const rows=[['Type','Name','Unit','Consumption','Previous period','Change %','Share %','Active meters','Average per meter']];
    for(const [type,items] of [['Building',data.buildingPerformance],['Department',data.departmentPerformance]] as const)
      for(const x of items) rows.push([type,x.name,x.unit,String(x.consumption),String(x.previousConsumption),x.changePercent===null?'':String(x.changePercent),String(x.sharePercent),String(x.activeMeters),String(x.averagePerMeter)]);
    const csv=rows.map(row=>row.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a'); a.href=url; a.download='energy-efficiency-report.csv'; a.click(); URL.revokeObjectURL(url);
  };
  return <>
    <PageHeader title="Energy efficiency reports" description="Review consumption patterns, period changes and relative usage across your organization." />
    <section className="monitor-filters">
      <Field label="From"><TextInput type="date" value={from} onChange={e=>setFrom(e.target.value)}/></Field>
      <Field label="To"><TextInput type="date" value={to} onChange={e=>setTo(e.target.value)}/></Field>
      <Field label="Building"><SelectInput value={buildingId} onChange={e=>{setBuildingId(e.target.value);setDepartmentId('');}}><option value="">All buildings</option>{(buildings.data??[]).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</SelectInput></Field>
      <Field label="Department"><SelectInput value={departmentId} onChange={e=>setDepartmentId(e.target.value)}><option value="">All departments</option>{(departments.data??[]).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</SelectInput></Field>
    </section>
    {report.loading&&!data?<LoadingBlock/>:report.error&&!data?<ErrorState error={report.error} onRetry={report.reload}/>:data?<>
      <section className="monitor-panel">
        <div className="monitor-panel__head"><div><h2>Reporting summary</h2><p className="muted small">Selected period compared with the immediately preceding period of equal duration</p></div><button className="btn btn--secondary" onClick={exportCsv}>Export CSV</button></div>
        <div className="monitor-kpis">
          <article className="monitor-kpi"><span>Valid consumption intervals</span><strong>{data.summary.validIntervals.toLocaleString()}</strong><small>Included in this report</small></article>
          <article className="monitor-kpi"><span>Active meters</span><strong>{data.summary.activeMeters}</strong><small>Within selected filters</small></article>
          <article className="monitor-kpi"><span>Readings needing review</span><strong>{data.summary.readingsNeedingReview}</strong><small>Excluded from consumption calculations</small></article>
          {data.summary.totalByUnit.map(x=><article className="monitor-kpi" key={x.unit}><span>Total · {x.unit}</span><strong>{fmt(x.consumption,x.unit)}</strong><small>Previous: {fmt(x.previousConsumption,x.unit)} · {x.changePercent===null?'No baseline':`${x.changePercent>0?'+':''}${x.changePercent.toFixed(1)}% change`}</small></article>)}
        </div>
      </section>
      <section className="monitor-panel"><h2>Building performance</h2><PerformanceTable rows={data.buildingPerformance}/></section>
      <section className="monitor-panel"><h2>Department performance</h2><PerformanceTable rows={data.departmentPerformance}/></section>
      <section className="monitor-panel"><h2>Usage observations</h2>{data.observations.length?<ul>{data.observations.map((x,i)=><li key={i}>{x}</li>)}</ul>:<p className="muted">No notable changes were identified in the available data.</p>}<p className="muted small">{data.methodology}</p></section>
    </>:null}
  </>;
}
function PerformanceTable({rows}:{rows: {id:string;name:string;unit:string;consumption:number;previousConsumption:number;changePercent:number|null;sharePercent:number;activeMeters:number;averagePerMeter:number}[]}) {
  return rows.length?<div className="table-wrap"><table className="table"><thead><tr><th>Name</th><th>Consumption</th><th>Previous</th><th>Change</th><th>Share</th><th>Active meters</th><th>Average / meter</th></tr></thead><tbody>{rows.map(x=><tr key={x.id+x.unit}><td><strong>{x.name}</strong><div className="muted small">{x.unit}</div></td><td>{fmt(x.consumption,x.unit)}</td><td>{fmt(x.previousConsumption,x.unit)}</td><td>{x.changePercent===null?'—':`${x.changePercent>0?'+':''}${x.changePercent.toFixed(1)}%`}</td><td>{x.sharePercent.toFixed(1)}%</td><td>{x.activeMeters}</td><td>{fmt(x.averagePerMeter,x.unit)}</td></tr>)}</tbody></table></div>:<div className="monitor-empty">No valid consumption data for this selection.</div>;
}
