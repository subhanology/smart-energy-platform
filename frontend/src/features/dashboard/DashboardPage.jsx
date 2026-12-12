import { useMemo, useState } from 'react';
import { alertsApi } from '../../api/alerts.api.js';
import { analyticsApi } from '../../api/analytics.api.js';
import { billingApi } from '../../api/billing.api.js';
import { budgetsApi } from '../../api/budgets.api.js';
import { consumptionApi } from '../../api/consumption.api.js';
import { metersApi } from '../../api/meters.api.js';
import { organizationApi } from '../../api/organization.api.js';
import { readingsApi } from '../../api/readings.api.js';
import { Alert, Badge, ErrorState, LoadingBlock } from '../../components/Feedback.jsx';
import { Button } from '../../components/Button.jsx';
import { Icon } from '../../components/Icon.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';
import { useAsync } from '../../lib/hooks.js';
import { Link } from '../../lib/router.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import './dashboard.css';

const today = new Date();
const dateValue = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const shiftDays = (date, days) => { const next = new Date(date); next.setDate(next.getDate() + days); return next; };
const money = (value, currency = 'PKR') => value == null ? '—' : new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(Number(value));
const number = (value, digits = 1) => value == null ? '—' : Number(value).toLocaleString(undefined, { maximumFractionDigits: digits });
const shortDate = (value) => value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '—';

export function DashboardPage() {
  const { user, organization } = useAuth();
  const [range, setRange] = useState('30');
  const [noticeError, setNoticeError] = useState('');
  const [markingId, setMarkingId] = useState(null);
  const from = useMemo(() => {
    if (range === 'month') return dateValue(new Date(today.getFullYear(), today.getMonth(), 1));
    return dateValue(shiftDays(today, -(Number(range) - 1)));
  }, [range]);
  const to = dateValue(today);
  const filters = useMemo(() => ({
    from: `${from}T00:00:00.000Z`,
    to: `${to}T23:59:59.999Z`,
    granularity: range === '90' ? 'week' : range === 'month' ? 'day' : 'day',
  }), [from, to, range]);

  const org = useAsync((signal) => organizationApi.get(signal), []);
  const energy = useAsync((signal) => consumptionApi.overview(filters, signal), [filters]);
  const comparison = useAsync((signal) => analyticsApi.compare(filters.from, filters.to, undefined, undefined, signal), [filters.from, filters.to]);
  const buildingRank = useAsync((signal) => analyticsApi.benchmark(filters.from, filters.to, 'BUILDING', signal), [filters.from, filters.to]);
  const departmentRank = useAsync((signal) => analyticsApi.benchmark(filters.from, filters.to, 'DEPARTMENT', signal), [filters.from, filters.to]);
  const billing = useAsync((signal) => billingApi.summary(signal), []);
  const invoices = useAsync((signal) => billingApi.list(signal), []);
  const budgets = useAsync((signal) => budgetsApi.list({ from, to }, signal), [from, to]);
  const alerts = useAsync((signal) => alertsApi.list(), []);
  const notifications = useAsync((signal) => alertsApi.notifications(signal), []);
  const meters = useAsync((signal) => metersApi.list({ status: 'ACTIVE' }, signal), []);
  const review = useAsync((signal) => readingsApi.list({ status: 'NEEDS_REVIEW', pageSize: 1 }, signal), []);

  const energyData = energy.data;
  const summary = energyData?.summary;
  const alertRows = alerts.data ?? [];
  const unreadNotifications = (notifications.data ?? []).filter((item) => !item.readAt);
  const openAlerts = alertRows.filter((item) => item.status !== 'RESOLVED');
  const criticalAlerts = openAlerts.filter((item) => item.severity === 'CRITICAL');
  const budgetRows = budgets.data ?? [];
  const currencyTotals = billing.data?.totalsByCurrency ?? [];
  const invoiceRows = [...(invoices.data ?? [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const chartSeries = energyData?.series ?? [];
  const maxChartValue = Math.max(...chartSeries.map((point) => Number(point.value)), 1);
  const needsReview = review.data?.total ?? 0;
  const periodInvoices = invoiceRows.filter((invoice) => new Date(invoice.billingPeriodStart) <= new Date(`${to}T23:59:59.999Z`) && new Date(invoice.billingPeriodEnd) >= new Date(`${from}T00:00:00.000Z`));
  const periodCurrencies = [...new Set(periodInvoices.map((invoice) => invoice.currency || 'PKR'))];
  const periodCost = periodInvoices.reduce((sum, invoice) => sum + Number(invoice.totalAmount || 0), 0);

  async function markNotificationRead(id) {
    setMarkingId(id);
    setNoticeError('');
    try {
      await alertsApi.markRead(id);
      notifications.reload();
    } catch (error) {
      setNoticeError(error?.message ?? 'Could not update this notification.');
    } finally {
      setMarkingId(null);
    }
  }

  return (
    <div className="dashboard-page">
      <PageHeader
        title={`Welcome back, ${user?.fullName?.split(' ')[0] ?? 'there'}`}
        actions={
          <div className="dashboard-range" aria-label="Dashboard reporting period">
            {[['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['month', 'This month']].map(([value, label]) => (
              <button key={value} type="button" className={range === value ? 'dashboard-range__button is-active' : 'dashboard-range__button'} onClick={() => setRange(value)} aria-pressed={range === value}>{label}</button>
            ))}
          </div>
        }
      />
      <div className="dashboard-intro">
        <div>
          <p className="dashboard-eyebrow">{organization?.name ?? org.data?.name ?? 'Your organization'}</p>
          <p className="muted small">Energy and operations overview · {shortDate(filters.from)} – {shortDate(filters.to)}</p>
        </div>
        <div className="dashboard-refresh">
          <span className="dashboard-live-dot" /> Live organization data
          <Button size="sm" variant="secondary" onClick={() => { org.reload(); energy.reload(); comparison.reload(); buildingRank.reload(); departmentRank.reload(); billing.reload(); invoices.reload(); budgets.reload(); alerts.reload(); notifications.reload(); meters.reload(); review.reload(); }}>Refresh</Button>
        </div>
      </div>

      {(org.error || energy.error || alerts.error) && (
        <Alert tone="warning">Some dashboard data could not be loaded. The available sections are still shown; use Refresh to try again.</Alert>
      )}

      <section className="dashboard-kpis" aria-label="Organization key metrics">
        <KpiCard label="Energy consumed" value={summary ? summary.totalConsumption === null ? 'Mixed units' : `${number(summary.totalConsumption)} ${summary.unit}` : '—'} detail={summary ? `${number(summary.readingIntervals, 0)} valid intervals in selected period` : 'Consumption for selected period'} icon={<Icon name="trend" size={17} />} tone="green" loading={energy.loading && !energy.data} to="/consumption" />
        <KpiCard label="Electricity cost" value={periodCurrencies.length > 1 ? 'Multiple currencies' : periodInvoices.length ? money(periodCost, periodCurrencies[0]) : '—'} detail={periodInvoices.length ? `${periodInvoices.length} invoice(s) in selected period` : 'No invoices in selected period'} icon={<Icon name="currency" size={17} />} tone="blue" loading={invoices.loading && !invoices.data} to="/billing" />
        <KpiCard label="Active meters" value={meters.data ? number(Array.isArray(meters.data) ? meters.data.length : meters.data.total ?? 0, 0) : '—'} detail={org.data?._count?.buildings != null ? `${org.data._count.buildings} buildings · ${org.data._count.departments ?? 0} departments` : 'Operational meters'} icon={<Icon name="meter" size={17} />} tone="violet" loading={meters.loading && !meters.data} to="/meters" />
        <KpiCard label="Open alerts" value={alerts.data ? number(openAlerts.length, 0) : '—'} detail={criticalAlerts.length ? `${criticalAlerts.length} critical need attention` : 'No unresolved critical alerts'} icon={<Icon name="alerts" size={17} />} tone={criticalAlerts.length ? 'red' : 'amber'} loading={alerts.loading && !alerts.data} to="/alerts" />
      </section>

      <section className="dashboard-main-grid">
        <article className="dashboard-panel dashboard-panel--wide">
          <PanelHeading title="Energy consumption trend" subtitle={`Valid meter consumption · ${summary?.unit ?? 'units shown separately'}`} link="/consumption" linkLabel="Open monitoring" />
          {energy.loading && !energy.data ? <LoadingBlock /> : energy.error && !energy.data ? <ErrorState error={energy.error} onRetry={energy.reload} /> : chartSeries.length ? (
            <div className="dashboard-chart">
              <div className="dashboard-chart__summary">
                <strong>{summary?.totalConsumption == null ? 'Mixed measurement units' : `${number(summary.totalConsumption)} ${summary.unit}`}</strong>
                <span>{range === 'month' ? 'Month to date' : `Last ${range} days`}</span>
              </div>
              <div className="dashboard-chart__bars" role="img" aria-label="Energy consumption by reporting interval">
                {chartSeries.map((point, index) => (
                  <div className="dashboard-chart__column" key={point.at} title={`${new Date(point.at).toLocaleDateString()}: ${number(point.value)} ${summary?.unit ?? ''}`}>
                    <div className="dashboard-chart__bar-wrap"><i className="dashboard-chart__bar" style={{ height: `${Math.max(3, Number(point.value) / maxChartValue * 100)}%` }} /></div>
                    {(index === 0 || index === chartSeries.length - 1 || index === Math.floor(chartSeries.length / 2)) && <span>{shortDate(point.at)}</span>}
                  </div>
                ))}
              </div>
            </div>
          ) : <EmptyPanel message={energyData?.dataQuality?.chartSuppressedReason ?? 'No valid consumption intervals found for this period.'} />}
        </article>

        <article className="dashboard-panel">
          <PanelHeading title="Period comparison" subtitle="Selected period vs the immediately preceding period" link="/analytics" linkLabel="Explore analytics" />
          {comparison.loading && !comparison.data ? <LoadingBlock /> : comparison.error && !comparison.data ? <ErrorState error={comparison.error} onRetry={comparison.reload} /> : comparison.data?.comparisons?.length ? (
            <div className="dashboard-comparison-list">
              {comparison.data.comparisons.map((item) => (
                <div className="dashboard-comparison" key={item.unit}>
                  <div><strong>{item.unit}</strong><span>{number(item.current)} current</span></div>
                  <div><span>{number(item.previous)} previous</span><strong className={item.changePercent == null ? '' : item.changePercent > 0 ? 'is-increase' : item.changePercent < 0 ? 'is-decrease' : ''}>{item.changePercent == null ? 'No baseline' : `${item.changePercent > 0 ? '+' : ''}${number(item.changePercent)}%`}</strong></div>
                </div>
              ))}
              <p className="dashboard-comparison-note">Higher consumption is not automatically better. Comparisons use valid readings and keep different meter units separate.</p>
            </div>
          ) : <EmptyPanel message="No valid readings are available for both comparison periods yet." />}
        </article>

        <article className="dashboard-panel">
          <PanelHeading title="Meter data quality" subtitle="Reading and collection status" link="/readings" linkLabel="View readings" />
          <div className="dashboard-stat-list">
            <StatLine label="Active meters" value={meters.data ? number(Array.isArray(meters.data) ? meters.data.length : meters.data.total ?? 0, 0) : '—'} />
            <StatLine label="Readings needing review" value={review.data ? number(needsReview, 0) : '—'} tone={needsReview ? 'warning' : 'normal'} />
            <StatLine label="Valid intervals" value={summary ? number(summary.readingIntervals, 0) : '—'} />
          </div>
          {energyData?.latestReading && <div className="dashboard-latest-reading"><span>Latest valid reading</span><strong>{energyData.latestReading.meter.name}</strong><small>{number(Number(energyData.latestReading.readingValue))} {energyData.latestReading.meter.unit} · {new Date(energyData.latestReading.readingAt).toLocaleString()}</small></div>}
          {needsReview > 0 && <Link className="dashboard-inline-link" to="/readings?status=NEEDS_REVIEW">Review pending readings →</Link>}
        </article>

        <article className="dashboard-panel">
          <PanelHeading title="Building performance" subtitle="Highest consumption · selected period" link="/analytics" linkLabel="View analytics" />
          <RankedList loading={buildingRank.loading && !buildingRank.data} error={buildingRank.error} rows={buildingRank.data?.rankings ?? []} unitFallback="kWh" empty="No building consumption data for this period." />
        </article>

        <article className="dashboard-panel">
          <PanelHeading title="Department performance" subtitle="Highest consumption · selected period" link="/analytics" linkLabel="View analytics" />
          <RankedList loading={departmentRank.loading && !departmentRank.data} error={departmentRank.error} rows={departmentRank.data?.rankings ?? []} unitFallback="kWh" empty="No department consumption data for this period." />
        </article>

        <article className="dashboard-panel dashboard-panel--wide">
          <PanelHeading title="Department budget monitoring" subtitle="Active budgets overlapping the selected period" link="/budgets" linkLabel="Manage budgets" />
          {budgets.loading && !budgets.data ? <LoadingBlock /> : budgets.error && !budgets.data ? <ErrorState error={budgets.error} onRetry={budgets.reload} /> : budgetRows.length ? (
            <div className="dashboard-budget-list">
              {budgetRows.slice(0, 6).map((budget) => (
                <div className="dashboard-budget-row" key={budget.id}>
                  <div className="dashboard-budget-row__top">
                    <div><strong>{budget.department?.name ?? budget.name}</strong><span>{budget.name} · {budget.currency}</span></div>
                    <Badge value={budget.status === 'EXCEEDED' ? 'REJECTED' : budget.status === 'APPROACHING' ? 'NEEDS_REVIEW' : 'ACTIVE'} label={budget.status === 'EXCEEDED' ? 'Exceeded' : budget.status === 'APPROACHING' ? 'Approaching' : 'Within budget'} />
                  </div>
                  <div className="dashboard-budget-track"><i className={budget.status === 'EXCEEDED' ? 'is-danger' : budget.status === 'APPROACHING' ? 'is-warning' : ''} style={{ width: `${Math.min(100, Math.max(0, Number(budget.utilization)))}%` }} /></div>
                  <div className="dashboard-budget-row__bottom"><span>{money(budget.actualExpenditure, budget.currency)} spent of {money(budget.amount, budget.currency)}</span><strong>{number(budget.utilization, 1)}%</strong></div>
                </div>
              ))}
            </div>
          ) : <EmptyPanel message="No active department budgets overlap this reporting period." />}
        </article>

        <article className="dashboard-panel">
          <PanelHeading title="Alerts requiring attention" subtitle={`${openAlerts.length} unresolved alerts`} link="/alerts" linkLabel="Open alerts" />
          {alerts.loading && !alerts.data ? <LoadingBlock /> : alerts.error && !alerts.data ? <ErrorState error={alerts.error} onRetry={alerts.reload} /> : openAlerts.length ? (
            <div className="dashboard-alert-list">
              {openAlerts.slice(0, 5).map((item) => (
                <Link to="/alerts" className="dashboard-alert-item" key={item.id}>
                  <span className={`dashboard-alert-icon is-${item.severity?.toLowerCase()}`}><Icon name="warning" size={15} /></span>
                  <span className="dashboard-alert-item__body"><strong>{item.title}</strong><small>{item.description}</small><small>{item.entityType} · {shortDate(item.createdAt)}</small></span>
                  <Badge value={item.severity === 'CRITICAL' ? 'REJECTED' : item.severity === 'WARNING' ? 'NEEDS_REVIEW' : 'ACTIVE'} label={item.severity} />
                </Link>
              ))}
            </div>
          ) : <EmptyPanel message="You're all caught up. There are no unresolved alerts." />}
        </article>

        <article className="dashboard-panel">
          <PanelHeading title="Notifications" subtitle={`${unreadNotifications.length} unread`} link="/alerts" linkLabel="Manage alerts" />
          {noticeError && <Alert tone="error">{noticeError}</Alert>}
          {notifications.loading && !notifications.data ? <LoadingBlock /> : notifications.error && !notifications.data ? <ErrorState error={notifications.error} onRetry={notifications.reload} /> : unreadNotifications.length ? (
            <div className="dashboard-notifications">
              {unreadNotifications.slice(0, 5).map((item) => (
                <div className="dashboard-notification" key={item.id}>
                  <div><strong>{item.title}</strong><p>{item.message}</p><small>{new Date(item.createdAt).toLocaleString()}</small></div>
                  <Button size="sm" variant="ghost" loading={markingId === item.id} disabled={markingId !== null} onClick={() => markNotificationRead(item.id)}>Mark read</Button>
                </div>
              ))}
            </div>
          ) : <EmptyPanel message="No unread notifications." />}
        </article>

        <article className="dashboard-panel dashboard-panel--wide">
          <PanelHeading title="Recent utility invoices" subtitle="Latest billing records" link="/billing" linkLabel="View all invoices" />
          {invoices.loading && !invoices.data ? <LoadingBlock /> : invoices.error && !invoices.data ? <ErrorState error={invoices.error} onRetry={invoices.reload} /> : invoiceRows.length ? (
            <div className="table-wrap">
              <table className="table dashboard-invoice-table">
                <thead><tr><th>Invoice</th><th>Meter</th><th>Due date</th><th>Amount</th><th>Status</th></tr></thead>
                <tbody>{invoiceRows.slice(0, 5).map((invoice) => <tr key={invoice.id}>
                  <td data-label="Invoice"><strong>{invoice.invoiceNumber}</strong><small>{invoice.provider}</small></td>
                  <td data-label="Meter">{invoice.meter?.name ?? '—'}</td>
                  <td data-label="Due date">{shortDate(invoice.dueDate)}</td>
                  <td data-label="Amount">{money(invoice.totalAmount, invoice.currency)}</td>
                  <td data-label="Status"><Badge value={invoice.paymentStatus === 'OVERDUE' ? 'REJECTED' : invoice.paymentStatus === 'PAID' ? 'ACTIVE' : 'NEEDS_REVIEW'} label={invoice.paymentStatus?.replaceAll('_', ' ')} /></td>
                </tr>)}</tbody>
              </table>
            </div>
          ) : <EmptyPanel message="No utility invoices have been added yet." />}
          {currencyTotals.length > 1 && <div className="dashboard-currency-summary">{currencyTotals.map((item) => <span key={item.currency}>{item.currency}: {money(item.outstanding, item.currency)} outstanding</span>)}</div>}
        </article>
      </section>
    </div>
  );
}

function KpiCard({ label, value, detail, icon, tone, loading, to }) {
  return <Link to={to} className={`dashboard-kpi dashboard-kpi--${tone}`}>
    <span className="dashboard-kpi__top"><span>{label}</span><i>{icon}</i></span>
    <strong>{loading ? '…' : value}</strong>
    <small>{detail}</small>
  </Link>;
}
function PanelHeading({ title, subtitle, link, linkLabel }) {
  return <div className="dashboard-panel__heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{link && <Link to={link}>{linkLabel} →</Link>}</div>;
}
function EmptyPanel({ message }) { return <div className="dashboard-empty">{message}</div>; }
function StatLine({ label, value, tone = 'normal' }) {
  return <div className="dashboard-stat-line"><span>{label}</span><strong className={tone === 'warning' ? 'is-warning' : ''}>{value}</strong></div>;
}
function RankedList({ loading, error, rows, empty }) {
  const max = Math.max(...rows.map((row) => Number(row.consumption)), 1);
  if (loading) return <LoadingBlock />;
  if (error) return <p className="dashboard-muted">Could not load this comparison.</p>;
  if (!rows.length) return <EmptyPanel message={empty} />;
  return <div className="dashboard-ranked-list">{rows.slice(0, 5).map((row) => <div className="dashboard-ranked-row" key={`${row.id}-${row.unit}`}>
    <div className="dashboard-ranked-row__label"><strong>{row.name}</strong><span>{number(row.consumption)} {row.unit}</span></div>
    <div className="dashboard-ranked-track"><i style={{ width: `${Math.max(2, Number(row.consumption) / max * 100)}%` }} /></div>
  </div>)}</div>;
}
