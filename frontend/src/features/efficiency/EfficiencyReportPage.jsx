import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo, useState } from 'react';
import { efficiencyApi } from '../../api/efficiency.api';
import { structureApi } from '../../api/structure.api';
import { ErrorState, LoadingBlock } from './../../components/Feedback.jsx';
import { Field, SelectInput, TextInput } from './../../components/Form.jsx';
import { PageHeader } from './../../components/PageHeader.jsx';
import { useAsync } from './../../lib/hooks.js';
const today = new Date();
const dateValue = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fmt = (v, unit) => `${v.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${unit}`;
export function EfficiencyReportPage() {
    const [from, setFrom] = useState(dateValue(new Date(today.getTime() - 29 * 86400000)));
    const [to, setTo] = useState(dateValue(today));
    const [buildingId, setBuildingId] = useState('');
    const [departmentId, setDepartmentId] = useState('');
    const range = useMemo(() => ({ from: `${from}T00:00:00.000Z`, to: `${to}T23:59:59.999Z` }), [from, to]);
    const report = useAsync(signal => efficiencyApi.report(range.from, range.to, buildingId || undefined, departmentId || undefined, signal), [range, buildingId, departmentId]);
    const buildings = useAsync(signal => structureApi.listBuildings(signal), []);
    const departments = useAsync(signal => structureApi.listDepartments(signal), []);
    const data = report.data;
    const exportCsv = () => {
        if (!data)
            return;
        const rows = [['Type', 'Name', 'Unit', 'Consumption', 'Previous period', 'Change %', 'Share %', 'Active meters', 'Average per meter']];
        for (const [type, items] of [['Building', data.buildingPerformance], ['Department', data.departmentPerformance]])
            for (const x of items)
                rows.push([type, x.name, x.unit, String(x.consumption), String(x.previousConsumption), x.changePercent === null ? '' : String(x.changePercent), String(x.sharePercent), String(x.activeMeters), String(x.averagePerMeter)]);
        const csv = rows.map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = 'energy-efficiency-report.csv';
        a.click();
        URL.revokeObjectURL(url);
    };
    return _jsxs(_Fragment, { children: [_jsx(PageHeader, { title: "Energy efficiency reports", description: "Review consumption patterns, period changes and relative usage across your organization." }), _jsxs("section", { className: "monitor-filters", children: [_jsx(Field, { label: "From", children: _jsx(TextInput, { type: "date", value: from, onChange: e => setFrom(e.target.value) }) }), _jsx(Field, { label: "To", children: _jsx(TextInput, { type: "date", value: to, onChange: e => setTo(e.target.value) }) }), _jsx(Field, { label: "Building", children: _jsxs(SelectInput, { value: buildingId, onChange: e => { setBuildingId(e.target.value); setDepartmentId(''); }, children: [_jsx("option", { value: "", children: "All buildings" }), (buildings.data ?? []).map(x => _jsx("option", { value: x.id, children: x.name }, x.id))] }) }), _jsx(Field, { label: "Department", children: _jsxs(SelectInput, { value: departmentId, onChange: e => setDepartmentId(e.target.value), children: [_jsx("option", { value: "", children: "All departments" }), (departments.data ?? []).map(x => _jsx("option", { value: x.id, children: x.name }, x.id))] }) })] }), report.loading && !data ? _jsx(LoadingBlock, {}) : report.error && !data ? _jsx(ErrorState, { error: report.error, onRetry: report.reload }) : data ? _jsxs(_Fragment, { children: [_jsxs("section", { className: "monitor-panel", children: [_jsxs("div", { className: "monitor-panel__head", children: [_jsxs("div", { children: [_jsx("h2", { children: "Reporting summary" }), _jsx("p", { className: "muted small", children: "Selected period compared with the immediately preceding period of equal duration" })] }), _jsx("button", { className: "btn btn--secondary", onClick: exportCsv, children: "Export CSV" })] }), _jsxs("div", { className: "monitor-kpis", children: [_jsxs("article", { className: "monitor-kpi", children: [_jsx("span", { children: "Valid consumption intervals" }), _jsx("strong", { children: data.summary.validIntervals.toLocaleString() }), _jsx("small", { children: "Included in this report" })] }), _jsxs("article", { className: "monitor-kpi", children: [_jsx("span", { children: "Active meters" }), _jsx("strong", { children: data.summary.activeMeters }), _jsx("small", { children: "Within selected filters" })] }), _jsxs("article", { className: "monitor-kpi", children: [_jsx("span", { children: "Readings needing review" }), _jsx("strong", { children: data.summary.readingsNeedingReview }), _jsx("small", { children: "Excluded from consumption calculations" })] }), data.summary.totalByUnit.map(x => _jsxs("article", { className: "monitor-kpi", children: [_jsxs("span", { children: ["Total \u00B7 ", x.unit] }), _jsx("strong", { children: fmt(x.consumption, x.unit) }), _jsxs("small", { children: ["Previous: ", fmt(x.previousConsumption, x.unit), " \u00B7 ", x.changePercent === null ? 'No baseline' : `${x.changePercent > 0 ? '+' : ''}${x.changePercent.toFixed(1)}% change`] })] }, x.unit))] })] }), _jsxs("section", { className: "monitor-panel", children: [_jsx("h2", { children: "Building performance" }), _jsx(PerformanceTable, { rows: data.buildingPerformance })] }), _jsxs("section", { className: "monitor-panel", children: [_jsx("h2", { children: "Department performance" }), _jsx(PerformanceTable, { rows: data.departmentPerformance })] }), _jsxs("section", { className: "monitor-panel", children: [_jsx("h2", { children: "Usage observations" }), data.observations.length ? _jsx("ul", { children: data.observations.map((x, i) => _jsx("li", { children: x }, i)) }) : _jsx("p", { className: "muted", children: "No notable changes were identified in the available data." })] })] }) : null] });
}
function PerformanceTable({ rows }) {
    return rows.length ? _jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Name" }), _jsx("th", { children: "Consumption" }), _jsx("th", { children: "Previous" }), _jsx("th", { children: "Change" }), _jsx("th", { children: "Share" }), _jsx("th", { children: "Active meters" }), _jsx("th", { children: "Average / meter" })] }) }), _jsx("tbody", { children: rows.map(x => _jsxs("tr", { children: [_jsxs("td", { "data-label": "Name", children: [_jsx("strong", { children: x.name }), _jsx("div", { className: "muted small", children: x.unit })] }), _jsx("td", { "data-label": "Consumption", children: fmt(x.consumption, x.unit) }), _jsx("td", { "data-label": "Previous", children: fmt(x.previousConsumption, x.unit) }), _jsx("td", { "data-label": "Change", children: x.changePercent === null ? '—' : `${x.changePercent > 0 ? '+' : ''}${x.changePercent.toFixed(1)}%` }), _jsxs("td", { "data-label": "Share", children: [x.sharePercent.toFixed(1), "%"] }), _jsx("td", { "data-label": "Active meters", children: x.activeMeters }), _jsx("td", { "data-label": "Average / meter", children: fmt(x.averagePerMeter, x.unit) })] }, x.id + x.unit)) })] }) }) : _jsx("div", { className: "monitor-empty", children: "No valid consumption data for this selection." });
}
