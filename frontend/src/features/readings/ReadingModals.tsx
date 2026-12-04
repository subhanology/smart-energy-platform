import { type FormEvent, useState } from 'react';
import { readingsApi } from '../../api/readings.api';
import { Button } from '../../components/Button';
import { DataTable } from '../../components/DataTable';
import { Alert, Badge, ErrorState, LoadingBlock } from '../../components/Feedback';
import { Field, FormError, FormGrid, SelectInput, TextArea, TextInput } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { useAction, useAsync, useFormState } from '../../lib/hooks';
import { formatDateTime, formatNumber, toLocalInputValue } from '../../lib/format';
import type { ImportPreview, ImportResult, ImportRow, Meter, Reading } from '../../types/api';

/* --------------------------------------------------------------- add */

export function AddReadingModal({ meters, onClose, onSaved }: { meters: Meter[]; onClose: () => void; onSaved: (message: string) => void }) {
  const form = useFormState({ meterId: '', readingValue: '', readingAt: toLocalInputValue(), notes: '' });
  const save = useAction(readingsApi.create);
  const unit = meters.find((m) => m.id === form.values.meterId)?.unit;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const v = form.values;
    const result = await save.run({
      meterId: v.meterId,
      readingValue: Number(v.readingValue),
      readingAt: new Date(v.readingAt).toISOString(), // datetime-local is in the user's zone; send an absolute instant
      ...(v.notes.trim() && { notes: v.notes.trim() }),
    });
    if (!result.ok) return;
    onSaved(result.data.status === 'NEEDS_REVIEW'
      ? 'Reading saved, but it is lower than expected and needs review.'
      : 'Reading saved.');
  }

  const fe = save.fieldErrors;
  return (
    <Modal
      title="Add reading"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.pending}>Cancel</Button>
          <Button type="submit" form="reading-form" loading={save.pending}>Save reading</Button>
        </>
      }
    >
      <form id="reading-form" onSubmit={submit} className="stack" noValidate>
        <Field label="Meter" required error={fe.meterId}>
          <SelectInput autoFocus required {...form.bind('meterId')}>
            <option value="">Select a meter</option>
            {meters.map((m) => <option key={m.id} value={m.id}>{m.meterIdentifier} · {m.name}</option>)}
          </SelectInput>
        </Field>
        <FormGrid>
          <Field label={`Cumulative reading${unit ? ` (${unit})` : ''}`} required error={fe.readingValue}>
            <TextInput type="number" inputMode="decimal" min={0} step="0.0001" required {...form.bind('readingValue')} />
          </Field>
          <Field label="Reading date & time" required error={fe.readingAt}>
            <TextInput type="datetime-local" required max={toLocalInputValue()} {...form.bind('readingAt')} />
          </Field>
        </FormGrid>
        <Field label="Notes" error={fe.notes}><TextArea maxLength={500} {...form.bind('notes')} /></Field>
        <FormError error={save.error} />
      </form>
    </Modal>
  );
}

/* ----------------------------------------------------------- correct */

export function CorrectReadingModal({ reading, onClose, onSaved }: { reading: Reading; onClose: () => void; onSaved: (message: string) => void }) {
  const form = useFormState({ readingValue: '', reason: '' });
  const save = useAction(readingsApi.correct);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const result = await save.run(reading.id, { readingValue: Number(form.values.readingValue), reason: form.values.reason.trim() });
    if (result.ok) onSaved('Reading corrected. The original value and your reason are kept in its history.');
  }

  const fe = save.fieldErrors;
  return (
    <Modal
      title="Correct reading"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.pending}>Cancel</Button>
          <Button type="submit" form="correct-form" loading={save.pending}>Save correction</Button>
        </>
      }
    >
      <form id="correct-form" onSubmit={submit} className="stack" noValidate>
        <p className="muted">
          {reading.meter.meterIdentifier} · {formatDateTime(reading.readingAt)} · currently <strong>{formatNumber(reading.readingValue)} {reading.meter.unit}</strong>
        </p>
        <Field label={`Corrected reading (${reading.meter.unit})`} required error={fe.readingValue}>
          <TextInput type="number" inputMode="decimal" min={0} step="0.0001" autoFocus required {...form.bind('readingValue')} />
        </Field>
        <Field label="Reason for correction" required error={fe.reason} hint="Kept permanently in the correction history.">
          <TextArea maxLength={500} required {...form.bind('reason')} />
        </Field>
        <FormError error={save.error} />
      </form>
    </Modal>
  );
}

/* ----------------------------------------------------------- history */

export function HistoryModal({ reading, onClose }: { reading: Reading; onClose: () => void }) {
  const history = useAsync((s) => readingsApi.corrections(reading.id, s), [reading.id]);
  return (
    <Modal wide title="Correction history" onClose={onClose} footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      <p className="muted">{reading.meter.meterIdentifier} · {formatDateTime(reading.readingAt)}</p>
      {history.loading && !history.data ? <LoadingBlock /> : history.error ? <ErrorState error={history.error} onRetry={history.reload} /> : (
        <DataTable
          caption="Corrections"
          rows={history.data ?? []}
          rowKey={(c) => c.id}
          emptyTitle="No corrections"
          columns={[
            { header: 'When', cell: (c) => formatDateTime(c.createdAt) },
            { header: 'By', cell: (c) => c.correctedBy.fullName },
            { header: 'Change', cell: (c) => `${formatNumber(c.oldValue)} → ${formatNumber(c.newValue)} ${reading.meter.unit}` },
            { header: 'Reason', cell: (c) => c.reason },
          ]}
        />
      )}
    </Modal>
  );
}

/* ------------------------------------------------------------ import */

const TEMPLATE = 'Meter ID,Reading date,Reading value,Notes\nMTR-ENG-001,2026-01-31 08:00,12345.5,Monthly reading\n';

function downloadTemplate() {
  const url = URL.createObjectURL(new Blob([TEMPLATE], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'meter-readings-template.csv';
  a.click();
  URL.revokeObjectURL(url);
}

const rowColumns = (): { header: string; cell: (r: ImportRow) => React.ReactNode }[] => [
  { header: 'Row', cell: (r) => r.row },
  { header: 'Meter', cell: (r) => r.meterIdentifier || '—' },
  { header: 'Date', cell: (r) => (r.readingAt ? formatDateTime(r.readingAt) : '—') },
  { header: 'Value', cell: (r) => (r.readingValue === null ? '—' : formatNumber(r.readingValue)) },
  { header: 'Result', cell: (r) => (r.status === 'READY' ? <Badge value="VALID" label="Ready" /> : <span className="text-error">{r.error}</span>) },
];

export function ImportModal({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const previewAction = useAction(readingsApi.previewImport);
  const importAction = useAction(readingsApi.importFile);

  function choose(f: File | null) {
    setFile(f);
    setPreview(null);
    previewAction.reset();
    importAction.reset();
  }
  async function runPreview() {
    if (!file) return;
    const r = await previewAction.run(file);
    if (r.ok) setPreview(r.data);
  }
  async function runImport() {
    if (!file) return;
    const r = await importAction.run(file);
    if (r.ok) { setResult(r.data); setPreview(null); onImported(); }
  }

  const error = previewAction.error ?? importAction.error;

  return (
    <Modal
      wide
      title="Import readings"
      onClose={onClose}
      footer={result ? (
        <Button onClick={onClose}>Done</Button>
      ) : (
        <>
          <Button variant="secondary" onClick={onClose} disabled={importAction.pending}>Cancel</Button>
          <Button variant="secondary" onClick={runPreview} disabled={!file} loading={previewAction.pending}>Check file</Button>
          <Button onClick={runImport} disabled={!preview || preview.ready === 0} loading={importAction.pending}>
            {preview ? `Import ${preview.ready} valid ${preview.ready === 1 ? 'row' : 'rows'}` : 'Import'}
          </Button>
        </>
      )}
    >
      {result ? (
        <div className="stack">
          <Alert tone={result.imported > 0 ? 'success' : 'warning'}>
            {result.imported} imported · {result.rejected} skipped{result.flagged > 0 && ` · ${result.flagged} held for review`}.
          </Alert>
          {result.rejectedRows.length > 0 && (
            <>
              <p className="muted">These rows were not imported:</p>
              <DataTable caption="Skipped rows" rows={result.rejectedRows} rowKey={(r) => String(r.row)} emptyTitle="" columns={rowColumns()} />
            </>
          )}
        </div>
      ) : (
        <div className="stack">
          <p className="muted">
            Upload a CSV or Excel file (up to 5 MB / 5,000 rows) with the columns <strong>Meter ID</strong>, <strong>Reading date</strong>, <strong>Reading value</strong> and optionally <strong>Notes</strong>.
            Dates should look like <code>2026-01-31</code> or <code>2026-01-31 08:00</code>; times are read in your local time zone.
          </p>
          <div className="row">
            <Field label="File" className="grow">
              <TextInput type="file" accept=".csv,.xlsx,.xls" onChange={(e) => choose(e.target.files?.[0] ?? null)} />
            </Field>
            <Button variant="ghost" size="sm" onClick={downloadTemplate}>Download template</Button>
          </div>
          <FormError error={error} />
          {preview && (
            <div className="stack">
              <Alert tone={preview.rejected > 0 ? 'warning' : 'success'}>
                {preview.total} rows checked: <strong>{preview.ready} ready</strong>, {preview.rejected} with problems.
                {preview.rejected > 0 && ' Rows with problems will be skipped.'}
              </Alert>
              <DataTable caption="Preview" rows={preview.rows} rowKey={(r) => String(r.row)} emptyTitle="" columns={rowColumns()} />
              {preview.truncated && <p className="muted small">Showing the first problems only. Fix the file and check again to see the rest.</p>}
            </div>
          )}
          {!preview && !error && previewAction.pending && <LoadingBlock label="Checking file…" />}
        </div>
      )}
    </Modal>
  );
}
