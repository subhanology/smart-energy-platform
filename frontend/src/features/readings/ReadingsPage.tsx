import { useState } from 'react';
import { metersApi } from '../../api/meters.api';
import { readingsApi } from '../../api/readings.api';
import { Button } from '../../components/Button';
import { DataTable } from '../../components/DataTable';
import { Badge, ErrorState, LoadingBlock } from '../../components/Feedback';
import { Field, SelectInput, TextInput } from '../../components/Form';
import { ConfirmDialog } from '../../components/Modal';
import { PageHeader } from '../../components/PageHeader';
import { Pagination } from '../../components/Pagination';
import { useToast } from '../../components/Toast';
import { useAction, useAsync } from '../../lib/hooks';
import { formatDateTime, formatNumber } from '../../lib/format';
import { can } from '../../lib/permissions';
import { useLocation } from '../../lib/router';
import type { Reading, ReadingStatus } from '../../types/api';
import { useAuth } from '../auth/AuthContext';
import { AddReadingModal, CorrectReadingModal, HistoryModal, ImportModal } from './ReadingModals';

const PAGE_SIZE = 25;
const STATUSES: ReadingStatus[] = ['VALID', 'NEEDS_REVIEW', 'REJECTED'];

/** Start/end of a local calendar day as ISO strings, so the date filters mean the user's own day. */
const dayStart = (d: string) => new Date(`${d}T00:00:00`).toISOString();
const dayEnd = (d: string) => new Date(`${d}T23:59:59.999`).toISOString();

export function ReadingsPage() {
  const auth = useAuth();
  const toast = useToast();
  const initialStatus = useLocation().query.get('status');
  const canWrite = can(auth.user?.role, 'readings.write');

  const [meterId, setMeterId] = useState('');
  const [status, setStatus] = useState<ReadingStatus | ''>(STATUSES.includes(initialStatus as ReadingStatus) ? (initialStatus as ReadingStatus) : '');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  const meters = useAsync((s) => metersApi.list({}, s), []);
  const readings = useAsync(
    (s) => readingsApi.list({
      meterId: meterId || undefined,
      status: status || undefined,
      from: from ? dayStart(from) : undefined,
      to: to ? dayEnd(to) : undefined,
      page,
      pageSize: PAGE_SIZE,
    }, s),
    [meterId, status, from, to, page],
  );

  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [correcting, setCorrecting] = useState<Reading | null>(null);
  const [history, setHistory] = useState<Reading | null>(null);
  const [reviewing, setReviewing] = useState<{ reading: Reading; decision: 'APPROVE' | 'REJECT' } | null>(null);
  const review = useAction(readingsApi.review);

  const filter = <T,>(setter: (v: T) => void) => (v: T) => { setter(v); setPage(1); };
  const refresh = () => readings.reload();

  async function confirmReview() {
    if (!reviewing) return;
    const result = await review.run(reviewing.reading.id, reviewing.decision);
    if (result.ok) {
      toast.success(reviewing.decision === 'APPROVE' ? 'Reading approved.' : 'Reading rejected.');
      setReviewing(null);
      refresh();
    }
  }

  const activeMeters = (meters.data ?? []).filter((m) => m.status === 'ACTIVE');

  return (
    <>
      <PageHeader
        title="Meter readings"
        description="Cumulative readings, consumption and data quality review."
        actions={canWrite && (
          <>
            <Button variant="secondary" onClick={() => setImporting(true)}>Import file</Button>
            <Button onClick={() => setAdding(true)} disabled={activeMeters.length === 0}>Add reading</Button>
          </>
        )}
      />

      <div className="filters">
        <Field label="Meter">
          <SelectInput value={meterId} onChange={(e) => filter(setMeterId)(e.target.value)}>
            <option value="">All meters</option>
            {(meters.data ?? []).map((m) => <option key={m.id} value={m.id}>{m.meterIdentifier} · {m.name}</option>)}
          </SelectInput>
        </Field>
        <Field label="Status">
          <SelectInput value={status} onChange={(e) => filter(setStatus)(e.target.value as ReadingStatus | '')}>
            <option value="">All statuses</option>
            <option value="VALID">Valid</option>
            <option value="NEEDS_REVIEW">Needs review</option>
            <option value="REJECTED">Rejected</option>
          </SelectInput>
        </Field>
        <Field label="From"><TextInput type="date" value={from} max={to || undefined} onChange={(e) => filter(setFrom)(e.target.value)} /></Field>
        <Field label="To"><TextInput type="date" value={to} min={from || undefined} onChange={(e) => filter(setTo)(e.target.value)} /></Field>
      </div>

      {readings.loading && !readings.data ? <LoadingBlock /> : readings.error && !readings.data ? <ErrorState error={readings.error} onRetry={readings.reload} /> : (
        <>
          <DataTable
            caption="Meter readings"
            rows={readings.data?.items ?? []}
            rowKey={(r) => r.id}
            emptyTitle={meterId || status || from || to ? 'No readings match your filters' : 'No readings recorded yet'}
            emptyHint={canWrite && !meterId && !status && !from && !to ? 'Add a reading or import a CSV/Excel file.' : undefined}
            columns={[
              { header: 'Meter', cell: (r) => <><strong>{r.meter.meterIdentifier}</strong><div className="muted small">{r.meter.building.name}</div></> },
              { header: 'Reading time', cell: (r) => formatDateTime(r.readingAt) },
              { header: 'Reading', cell: (r) => `${formatNumber(r.readingValue)} ${r.meter.unit}`, align: 'right' },
              { header: 'Consumption', cell: (r) => (r.consumption === null ? '—' : `${formatNumber(r.consumption)} ${r.meter.unit}`), align: 'right' },
              {
                header: 'Status',
                cell: (r) => (
                  <div className="row row--tight">
                    <Badge value={r.status} />
                    {r.isBaseline && <Badge value="MAIN" label="New baseline" />}
                  </div>
                ),
              },
              { header: 'Entered by', cell: (r) => <>{r.submittedBy.fullName}<div className="muted small">{r.source === 'IMPORT' ? 'Imported' : 'Manual'}</div></> },
              {
                header: 'Actions',
                cell: (r) => (
                  <div className="row">
                    {canWrite && r.status === 'NEEDS_REVIEW' && (
                      <>
                        <Button size="sm" onClick={() => { review.reset(); setReviewing({ reading: r, decision: 'APPROVE' }); }}>Approve</Button>
                        <Button size="sm" variant="danger" onClick={() => { review.reset(); setReviewing({ reading: r, decision: 'REJECT' }); }}>Reject</Button>
                      </>
                    )}
                    {canWrite && r.status !== 'REJECTED' && <Button size="sm" variant="secondary" onClick={() => setCorrecting(r)}>Correct</Button>}
                    {r._count.corrections > 0 && <Button size="sm" variant="ghost" onClick={() => setHistory(r)}>History ({r._count.corrections})</Button>}
                  </div>
                ),
              },
            ]}
          />
          {readings.data && <Pagination page={readings.data.page} pageSize={readings.data.pageSize} total={readings.data.total} onChange={setPage} />}
        </>
      )}
      <p className="muted small">Readings are cumulative: consumption is the difference from the previous valid reading. A reading lower than its predecessor is held for review.</p>

      {adding && <AddReadingModal meters={activeMeters} onClose={() => setAdding(false)} onSaved={(m) => { toast.success(m); setAdding(false); refresh(); }} />}
      {importing && <ImportModal onClose={() => setImporting(false)} onImported={refresh} />}
      {correcting && <CorrectReadingModal reading={correcting} onClose={() => setCorrecting(null)} onSaved={(m) => { toast.success(m); setCorrecting(null); refresh(); }} />}
      {history && <HistoryModal reading={history} onClose={() => setHistory(null)} />}
      {reviewing && (
        <ConfirmDialog
          title={reviewing.decision === 'APPROVE' ? 'Approve this reading?' : 'Reject this reading?'}
          message={reviewing.decision === 'APPROVE'
            ? <>Reading <strong>{formatNumber(reviewing.reading.readingValue)} {reviewing.reading.meter.unit}</strong> on {reviewing.reading.meter.meterIdentifier} will be accepted. If it is lower than the previous reading, it is treated as a meter reset or replacement and becomes a new baseline.</>
            : <>Reading <strong>{formatNumber(reviewing.reading.readingValue)} {reviewing.reading.meter.unit}</strong> will be excluded from consumption calculations.</>}
          confirmLabel={reviewing.decision === 'APPROVE' ? 'Approve' : 'Reject'}
          danger={reviewing.decision === 'REJECT'}
          pending={review.pending}
          error={review.error?.message}
          onConfirm={confirmReview}
          onCancel={() => setReviewing(null)}
        />
      )}
    </>
  );
}
