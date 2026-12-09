import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from 'react';
import { readingsApi } from '../../api/readings.api';
import { Button } from './../../components/Button.jsx';
import { DataTable } from './../../components/DataTable.jsx';
import { Alert, Badge, ErrorState, LoadingBlock } from './../../components/Feedback.jsx';
import { Field, FormError, FormGrid, SelectInput, TextArea, TextInput } from './../../components/Form.jsx';
import { Modal } from './../../components/Modal.jsx';
import { useAction, useAsync, useFormState } from './../../lib/hooks.js';
import { formatDateTime, formatNumber, toLocalInputValue } from './../../lib/format.js';
/* --------------------------------------------------------------- add */
export function AddReadingModal({ meters, onClose, onSaved }) {
    const form = useFormState({ meterId: '', readingValue: '', readingAt: toLocalInputValue(), notes: '' });
    const save = useAction(readingsApi.create);
    const unit = meters.find((m) => m.id === form.values.meterId)?.unit;
    async function submit(e) {
        e.preventDefault();
        const v = form.values;
        const result = await save.run({
            meterId: v.meterId,
            readingValue: Number(v.readingValue),
            readingAt: new Date(v.readingAt).toISOString(), // datetime-local is in the user's zone; send an absolute instant
            ...(v.notes.trim() && { notes: v.notes.trim() }),
        });
        if (!result.ok)
            return;
        onSaved(result.data.status === 'NEEDS_REVIEW'
            ? 'Reading saved, but it is lower than expected and needs review.'
            : 'Reading saved.');
    }
    const fe = save.fieldErrors;
    return (_jsx(Modal, { title: "Add reading", onClose: onClose, footer: _jsxs(_Fragment, { children: [_jsx(Button, { variant: "secondary", onClick: onClose, disabled: save.pending, children: "Cancel" }), _jsx(Button, { type: "submit", form: "reading-form", loading: save.pending, children: "Save reading" })] }), children: _jsxs("form", { id: "reading-form", onSubmit: submit, className: "stack", noValidate: true, children: [_jsx(Field, { label: "Meter", required: true, error: fe.meterId, children: _jsxs(SelectInput, { autoFocus: true, required: true, ...form.bind('meterId'), children: [_jsx("option", { value: "", children: "Select a meter" }), meters.map((m) => _jsxs("option", { value: m.id, children: [m.meterIdentifier, " \u00B7 ", m.name] }, m.id))] }) }), _jsxs(FormGrid, { children: [_jsx(Field, { label: `Cumulative reading${unit ? ` (${unit})` : ''}`, required: true, error: fe.readingValue, children: _jsx(TextInput, { type: "number", inputMode: "decimal", min: 0, step: "0.0001", required: true, ...form.bind('readingValue') }) }), _jsx(Field, { label: "Reading date & time", required: true, error: fe.readingAt, children: _jsx(TextInput, { type: "datetime-local", required: true, max: toLocalInputValue(), ...form.bind('readingAt') }) })] }), _jsx(Field, { label: "Notes", error: fe.notes, children: _jsx(TextArea, { maxLength: 500, ...form.bind('notes') }) }), _jsx(FormError, { error: save.error })] }) }));
}
/* ----------------------------------------------------------- correct */
export function CorrectReadingModal({ reading, onClose, onSaved }) {
    const form = useFormState({ readingValue: '', reason: '' });
    const save = useAction(readingsApi.correct);
    async function submit(e) {
        e.preventDefault();
        const result = await save.run(reading.id, { readingValue: Number(form.values.readingValue), reason: form.values.reason.trim() });
        if (result.ok)
            onSaved('Reading corrected. The original value and your reason are kept in its history.');
    }
    const fe = save.fieldErrors;
    return (_jsx(Modal, { title: "Correct reading", onClose: onClose, footer: _jsxs(_Fragment, { children: [_jsx(Button, { variant: "secondary", onClick: onClose, disabled: save.pending, children: "Cancel" }), _jsx(Button, { type: "submit", form: "correct-form", loading: save.pending, children: "Save correction" })] }), children: _jsxs("form", { id: "correct-form", onSubmit: submit, className: "stack", noValidate: true, children: [_jsxs("p", { className: "muted", children: [reading.meter.meterIdentifier, " \u00B7 ", formatDateTime(reading.readingAt), " \u00B7 currently ", _jsxs("strong", { children: [formatNumber(reading.readingValue), " ", reading.meter.unit] })] }), _jsx(Field, { label: `Corrected reading (${reading.meter.unit})`, required: true, error: fe.readingValue, children: _jsx(TextInput, { type: "number", inputMode: "decimal", min: 0, step: "0.0001", autoFocus: true, required: true, ...form.bind('readingValue') }) }), _jsx(Field, { label: "Reason for correction", required: true, error: fe.reason, hint: "Kept permanently in the correction history.", children: _jsx(TextArea, { maxLength: 500, required: true, ...form.bind('reason') }) }), _jsx(FormError, { error: save.error })] }) }));
}
/* ----------------------------------------------------------- history */
export function HistoryModal({ reading, onClose }) {
    const history = useAsync((s) => readingsApi.corrections(reading.id, s), [reading.id]);
    return (_jsxs(Modal, { wide: true, title: "Correction history", onClose: onClose, footer: _jsx(Button, { variant: "secondary", onClick: onClose, children: "Close" }), children: [_jsxs("p", { className: "muted", children: [reading.meter.meterIdentifier, " \u00B7 ", formatDateTime(reading.readingAt)] }), history.loading && !history.data ? _jsx(LoadingBlock, {}) : history.error ? _jsx(ErrorState, { error: history.error, onRetry: history.reload }) : (_jsx(DataTable, { caption: "Corrections", rows: history.data ?? [], rowKey: (c) => c.id, emptyTitle: "No corrections", columns: [
                    { header: 'When', cell: (c) => formatDateTime(c.createdAt) },
                    { header: 'By', cell: (c) => c.correctedBy.fullName },
                    { header: 'Change', cell: (c) => `${formatNumber(c.oldValue)} → ${formatNumber(c.newValue)} ${reading.meter.unit}` },
                    { header: 'Reason', cell: (c) => c.reason },
                ] }))] }));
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
const rowColumns = () => [
    { header: 'Row', cell: (r) => r.row },
    { header: 'Meter', cell: (r) => r.meterIdentifier || '—' },
    { header: 'Date', cell: (r) => (r.readingAt ? formatDateTime(r.readingAt) : '—') },
    { header: 'Value', cell: (r) => (r.readingValue === null ? '—' : formatNumber(r.readingValue)) },
    { header: 'Result', cell: (r) => (r.status === 'READY' ? _jsx(Badge, { value: "VALID", label: "Ready" }) : _jsx("span", { className: "text-error", children: r.error })) },
];
export function ImportModal({ onClose, onImported }) {
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState(null);
    const [result, setResult] = useState(null);
    const previewAction = useAction(readingsApi.previewImport);
    const importAction = useAction(readingsApi.importFile);
    function choose(f) {
        setFile(f);
        setPreview(null);
        previewAction.reset();
        importAction.reset();
    }
    async function runPreview() {
        if (!file)
            return;
        const r = await previewAction.run(file);
        if (r.ok)
            setPreview(r.data);
    }
    async function runImport() {
        if (!file)
            return;
        const r = await importAction.run(file);
        if (r.ok) {
            setResult(r.data);
            setPreview(null);
            onImported();
        }
    }
    const error = previewAction.error ?? importAction.error;
    return (_jsx(Modal, { wide: true, title: "Import readings", onClose: onClose, footer: result ? (_jsx(Button, { onClick: onClose, children: "Done" })) : (_jsxs(_Fragment, { children: [_jsx(Button, { variant: "secondary", onClick: onClose, disabled: importAction.pending, children: "Cancel" }), _jsx(Button, { variant: "secondary", onClick: runPreview, disabled: !file, loading: previewAction.pending, children: "Check file" }), _jsx(Button, { onClick: runImport, disabled: !preview || preview.ready === 0, loading: importAction.pending, children: preview ? `Import ${preview.ready} valid ${preview.ready === 1 ? 'row' : 'rows'}` : 'Import' })] })), children: result ? (_jsxs("div", { className: "stack", children: [_jsxs(Alert, { tone: result.imported > 0 ? 'success' : 'warning', children: [result.imported, " imported \u00B7 ", result.rejected, " skipped", result.flagged > 0 && ` · ${result.flagged} held for review`, "."] }), result.rejectedRows.length > 0 && (_jsxs(_Fragment, { children: [_jsx("p", { className: "muted", children: "These rows were not imported:" }), _jsx(DataTable, { caption: "Skipped rows", rows: result.rejectedRows, rowKey: (r) => String(r.row), emptyTitle: "", columns: rowColumns() })] }))] })) : (_jsxs("div", { className: "stack", children: [_jsxs("p", { className: "muted", children: ["Upload a CSV or Excel file (up to 5 MB / 5,000 rows) with the columns ", _jsx("strong", { children: "Meter ID" }), ", ", _jsx("strong", { children: "Reading date" }), ", ", _jsx("strong", { children: "Reading value" }), " and optionally ", _jsx("strong", { children: "Notes" }), ". Dates should look like ", _jsx("code", { children: "2026-01-31" }), " or ", _jsx("code", { children: "2026-01-31 08:00" }), "; times are read in your local time zone."] }), _jsxs("div", { className: "row", children: [_jsx(Field, { label: "File", className: "grow", children: _jsx(TextInput, { type: "file", accept: ".csv,.xlsx,.xls", onChange: (e) => choose(e.target.files?.[0] ?? null) }) }), _jsx(Button, { variant: "ghost", size: "sm", onClick: downloadTemplate, children: "Download template" })] }), _jsx(FormError, { error: error }), preview && (_jsxs("div", { className: "stack", children: [_jsxs(Alert, { tone: preview.rejected > 0 ? 'warning' : 'success', children: [preview.total, " rows checked: ", _jsxs("strong", { children: [preview.ready, " ready"] }), ", ", preview.rejected, " with problems.", preview.rejected > 0 && ' Rows with problems will be skipped.'] }), _jsx(DataTable, { caption: "Preview", rows: preview.rows, rowKey: (r) => String(r.row), emptyTitle: "", columns: rowColumns() }), preview.truncated && _jsx("p", { className: "muted small", children: "Showing the first problems only. Fix the file and check again to see the rest." })] })), !preview && !error && previewAction.pending && _jsx(LoadingBlock, { label: "Checking file\u2026" })] })) }));
}
