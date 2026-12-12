import { useEffect, useMemo, useState } from 'react';
import { aiApi } from '../../api/ai.api.js';
import { metersApi } from '../../api/meters.api.js';
import { structureApi } from '../../api/structure.api.js';
import { Button } from '../../components/Button.jsx';
import { Alert, Badge, LoadingBlock } from '../../components/Feedback.jsx';
import { Field, SelectInput, TextInput } from '../../components/Form.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';

const dateInput = (date) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};
const today = new Date();
const defaultFrom = new Date(today);
defaultFrom.setDate(defaultFrom.getDate() - 365);
const fmt = (value, unit) => `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ''}`;

export function AiInsightsPage() {
  const [scopeType, setScopeType] = useState('METER');
  const [scopeId, setScopeId] = useState('');
  const [from, setFrom] = useState(dateInput(defaultFrom));
  const [to, setTo] = useState(dateInput(today));
  const [unit, setUnit] = useState('kWh');
  const [frequency, setFrequency] = useState('WEEKLY');
  const [horizon, setHorizon] = useState('4');
  const [meters, setMeters] = useState([]);
  const [buildings, setBuildings] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [optionsError, setOptionsError] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [forecast, setForecast] = useState(null);
  const [anomaly, setAnomaly] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      metersApi.list({ status: 'ACTIVE' }),
      structureApi.listBuildings(),
      structureApi.listDepartments(),
    ]).then(([meterRows, buildingRows, departmentRows]) => {
      if (!active) return;
      setMeters(Array.isArray(meterRows) ? meterRows : []);
      setBuildings(Array.isArray(buildingRows) ? buildingRows : []);
      setDepartments(Array.isArray(departmentRows) ? departmentRows : []);
      setOptionsError('');
    }).catch((err) => {
      if (active) setOptionsError(err?.message || 'Could not load meters and organization structure.');
    }).finally(() => {
      if (active) setLoadingOptions(false);
    });
    return () => { active = false; };
  }, []);

  const scopeOptions = useMemo(() => {
    if (scopeType === 'METER') return meters.map((m) => ({ id: m.id, label: `${m.name} · ${m.meterIdentifier}`, unit: m.unit }));
    if (scopeType === 'BUILDING') return buildings.map((b) => ({ id: b.id, label: b.name }));
    return departments.map((d) => ({ id: d.id, label: d.name }));
  }, [scopeType, meters, buildings, departments]);

  useEffect(() => {
    setScopeId(scopeOptions[0]?.id ?? '');
    if (scopeType === 'METER' && scopeOptions[0]?.unit) setUnit(scopeOptions[0].unit);
  }, [scopeType, scopeOptions]);

  const selectedMeter = scopeType === 'METER' ? meters.find((m) => m.id === scopeId) : null;
  useEffect(() => {
    if (selectedMeter?.unit) setUnit(selectedMeter.unit);
  }, [selectedMeter?.id, selectedMeter?.unit]);

  const validRange = from && to && from <= to;
  const requestBody = () => ({
    scopeType,
    scopeId,
    from: `${from}T00:00:00.000Z`,
    to: `${to}T23:59:59.999Z`,
    unit: unit.trim() || 'kWh',
  });

  async function runForecast(event) {
    event.preventDefault();
    setBusy('forecast'); setError(''); setForecast(null);
    try {
      const result = await aiApi.forecast({ ...requestBody(), frequency, horizon: Number(horizon) });
      setForecast(result);
    } catch (err) {
      setError(err?.message || 'Forecast could not be generated.');
    } finally {
      setBusy('');
    }
  }

  async function runAnomalies() {
    setBusy('anomalies'); setError(''); setAnomaly(null);
    try {
      const result = await aiApi.anomalies(requestBody());
      setAnomaly(result);
    } catch (err) {
      setError(err?.message || 'Anomaly detection could not be completed.');
    } finally {
      setBusy('');
    }
  }

  return (
    <>
      <PageHeader title="AI insights" />
      <section className="monitor-panel">
        <div className="monitor-panel__head">
          <div>
            <h2>Analysis settings</h2>
            <p className="muted small">Generate consumption forecasts and detect unusual usage from validated meter readings.</p>
          </div>
        </div>
        {loadingOptions ? <LoadingBlock label="Loading meters and organization structure…" /> : (
          <>
            {optionsError && <Alert tone="error">{optionsError}</Alert>}
            <form className="ai-form" onSubmit={runForecast}>
              <Field label="Analysis scope">
                <SelectInput value={scopeType} onChange={(e) => setScopeType(e.target.value)}>
                  <option value="METER">Meter</option>
                  <option value="BUILDING">Building</option>
                  <option value="DEPARTMENT">Department</option>
                </SelectInput>
              </Field>
              <Field label={scopeType === 'METER' ? 'Meter' : scopeType === 'BUILDING' ? 'Building' : 'Department'}>
                <SelectInput value={scopeId} onChange={(e) => setScopeId(e.target.value)} disabled={!scopeOptions.length}>
                  {!scopeOptions.length && <option value="">No active {scopeType.toLowerCase()}s available</option>}
                  {scopeOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                </SelectInput>
              </Field>
              <Field label="From">
                <TextInput type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} required />
              </Field>
              <Field label="To">
                <TextInput type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} required />
              </Field>
              <Field label="Unit">
                <TextInput value={unit} maxLength={30} onChange={(e) => setUnit(e.target.value)} />
              </Field>
              <Field label="Forecast frequency">
                <SelectInput value={frequency} onChange={(e) => setFrequency(e.target.value)}>
                  <option value="DAILY">Daily</option>
                  <option value="WEEKLY">Weekly</option>
                  <option value="MONTHLY">Monthly</option>
                </SelectInput>
              </Field>
              <Field label="Forecast horizon">
                <TextInput type="number" min="1" max="365" value={horizon} onChange={(e) => setHorizon(e.target.value)} required />
              </Field>
              <div className="ai-form__actions">
                <Button type="submit" loading={busy === 'forecast'} disabled={!scopeId || !validRange || busy !== '' || Number(horizon) < 1 || Number(horizon) > 365}>Generate forecast</Button>
                <Button type="button" variant="secondary" loading={busy === 'anomalies'} disabled={!scopeId || !validRange || busy !== ''} onClick={runAnomalies}>Detect anomalies</Button>
              </div>
            </form>
            {!scopeOptions.length && <p className="muted small">Add an active meter, building or department before running AI analysis.</p>}
            {!validRange && <Alert tone="warning">The start date must be on or before the end date.</Alert>}
          </>
        )}
      </section>

      {error && <Alert tone="error">{error}</Alert>}

      {forecast && (
        <section className="monitor-panel">
          <div className="monitor-panel__head">
            <div><h2>Forecast results</h2><p className="muted small">{forecast.model_name || 'Forecast model'} · {forecast.frequency} · {forecast.unit}</p></div>
            <Badge value={forecast.status} />
          </div>
          {forecast.message && <Alert tone={forecast.status === 'INSUFFICIENT_DATA' ? 'warning' : 'info'}>{forecast.message}</Alert>}
          {forecast.predictions?.length > 0 ? (
            <>
              <div className="monitor-kpis">
                <Kpi label="MAE" value={forecast.metrics?.mae} />
                <Kpi label="RMSE" value={forecast.metrics?.rmse} />
                <Kpi label="MAPE" value={forecast.metrics?.mape == null ? null : `${fmt(forecast.metrics.mape, '%')}`} />
              </div>
              <div className="table-wrap"><table className="table">
                <thead><tr><th>Period</th><th>Predicted consumption</th><th>Lower bound</th><th>Upper bound</th></tr></thead>
                <tbody>{forecast.predictions.map((p) => <tr key={p.timestamp}>
                  <td>{new Date(p.timestamp).toLocaleDateString()}</td><td>{fmt(p.predicted_consumption, forecast.unit)}</td><td>{fmt(p.lower_bound, forecast.unit)}</td><td>{fmt(p.upper_bound, forecast.unit)}</td>
                </tr>)}</tbody>
              </table></div>
            </>
          ) : <div className="monitor-empty">No forecast predictions are available for this selection.</div>}
          <p className="muted small">Generated {new Date(forecast.generated_at).toLocaleString()}</p>
        </section>
      )}

      {anomaly && (
        <section className="monitor-panel">
          <div className="monitor-panel__head">
            <div><h2>Anomaly detection results</h2><p className="muted small">Unusual consumption intervals identified by the model.</p></div>
            <Badge value={anomaly.status} />
          </div>
          {anomaly.message && <Alert tone={anomaly.status === 'INSUFFICIENT_DATA' ? 'warning' : 'info'}>{anomaly.message}</Alert>}
          {anomaly.anomalies?.length ? (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Date</th><th>Actual</th><th>Expected</th><th>Anomaly score</th><th>Severity</th><th>Explanation</th></tr></thead>
              <tbody>{anomaly.anomalies.map((item, index) => <tr key={`${item.timestamp}-${index}`}>
                <td>{new Date(item.timestamp).toLocaleString()}</td><td>{fmt(item.actual_consumption, anomaly.unit)}</td><td>{fmt(item.expected_consumption, anomaly.unit)}</td><td>{Number(item.anomaly_score).toFixed(3)}</td><td><Badge value={item.severity} /></td><td>{item.explanation}</td>
              </tr>)}</tbody>
            </table></div>
          ) : <div className="monitor-empty">No anomalies detected in the selected period.</div>}
          <p className="muted small">Generated {new Date(anomaly.generated_at).toLocaleString()}</p>
        </section>
      )}
    </>
  );
}

function Kpi({ label, value }) {
  return <article className="monitor-kpi"><span>{label}</span><strong>{value == null ? '—' : typeof value === 'number' ? value.toLocaleString(undefined, { maximumFractionDigits: 2 }) : value}</strong></article>;
}
