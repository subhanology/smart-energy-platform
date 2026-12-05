import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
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
import { useAuth } from '../auth/AuthContext';
import { AddReadingModal, CorrectReadingModal, HistoryModal, ImportModal } from './ReadingModals';
const PAGE_SIZE = 25;
const STATUSES = ['VALID', 'NEEDS_REVIEW', 'REJECTED'];
/** Start/end of a local calendar day as ISO strings, so the date filters mean the user's own day. */
const dayStart = (d) => new Date(`${d}T00:00:00`).toISOString();
const dayEnd = (d) => new Date(`${d}T23:59:59.999`).toISOString();
export function ReadingsPage() {
    const auth = useAuth();
    const toast = useToast();
    const initialStatus = useLocation().query.get('status');
    const canWrite = can(auth.user?.role, 'readings.write');
    const [meterId, setMeterId] = useState('');
    const [status, setStatus] = useState(STATUSES.includes(initialStatus) ? initialStatus : '');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [page, setPage] = useState(1);
    const meters = useAsync((s) => metersApi.list({}, s), []);
    const readings = useAsync((s) => readingsApi.list({
        meterId: meterId || undefined,
        status: status || undefined,
        from: from ? dayStart(from) : undefined,
        to: to ? dayEnd(to) : undefined,
        page,
        pageSize: PAGE_SIZE,
    }, s), [meterId, status, from, to, page]);
    const [adding, setAdding] = useState(false);
    const [importing, setImporting] = useState(false);
    const [correcting, setCorrecting] = useState(null);
    const [history, setHistory] = useState(null);
    const [reviewing, setReviewing] = useState(null);
    const review = useAction(readingsApi.review);
    const filter = (setter) => (v) => { setter(v); setPage(1); };
    const refresh = () => readings.reload();
    async function confirmReview() {
        if (!reviewing)
            return;
        const result = await review.run(reviewing.reading.id, reviewing.decision);
        if (result.ok) {
            toast.success(reviewing.decision === 'APPROVE' ? 'Reading approved.' : 'Reading rejected.');
            setReviewing(null);
            refresh();
        }
    }
    const activeMeters = (meters.data ?? []).filter((m) => m.status === 'ACTIVE');
    return (_jsxs(_Fragment, { children: [_jsx(PageHeader, { title: "Meter readings", description: "Cumulative readings, consumption and data quality review.", actions: canWrite && (_jsxs(_Fragment, { children: [_jsx(Button, { variant: "secondary", onClick: () => setImporting(true), children: "Import file" }), _jsx(Button, { onClick: () => setAdding(true), disabled: activeMeters.length === 0, children: "Add reading" })] })) }), _jsxs("div", { className: "filters", children: [_jsx(Field, { label: "Meter", children: _jsxs(SelectInput, { value: meterId, onChange: (e) => filter(setMeterId)(e.target.value), children: [_jsx("option", { value: "", children: "All meters" }), (meters.data ?? []).map((m) => _jsxs("option", { value: m.id, children: [m.meterIdentifier, " \u00B7 ", m.name] }, m.id))] }) }), _jsx(Field, { label: "Status", children: _jsxs(SelectInput, { value: status, onChange: (e) => filter(setStatus)(e.target.value), children: [_jsx("option", { value: "", children: "All statuses" }), _jsx("option", { value: "VALID", children: "Valid" }), _jsx("option", { value: "NEEDS_REVIEW", children: "Needs review" }), _jsx("option", { value: "REJECTED", children: "Rejected" })] }) }), _jsx(Field, { label: "From", children: _jsx(TextInput, { type: "date", value: from, max: to || undefined, onChange: (e) => filter(setFrom)(e.target.value) }) }), _jsx(Field, { label: "To", children: _jsx(TextInput, { type: "date", value: to, min: from || undefined, onChange: (e) => filter(setTo)(e.target.value) }) })] }), readings.loading && !readings.data ? _jsx(LoadingBlock, {}) : readings.error && !readings.data ? _jsx(ErrorState, { error: readings.error, onRetry: readings.reload }) : (_jsxs(_Fragment, { children: [_jsx(DataTable, { caption: "Meter readings", rows: readings.data?.items ?? [], rowKey: (r) => r.id, emptyTitle: meterId || status || from || to ? 'No readings match your filters' : 'No readings recorded yet', emptyHint: canWrite && !meterId && !status && !from && !to ? 'Add a reading or import a CSV/Excel file.' : undefined, columns: [
                            { header: 'Meter', cell: (r) => _jsxs(_Fragment, { children: [_jsx("strong", { children: r.meter.meterIdentifier }), _jsx("div", { className: "muted small", children: r.meter.building.name })] }) },
                            { header: 'Reading time', cell: (r) => formatDateTime(r.readingAt) },
                            { header: 'Reading', cell: (r) => `${formatNumber(r.readingValue)} ${r.meter.unit}`, align: 'right' },
                            { header: 'Consumption', cell: (r) => (r.consumption === null ? '—' : `${formatNumber(r.consumption)} ${r.meter.unit}`), align: 'right' },
                            {
                                header: 'Status',
                                cell: (r) => (_jsxs("div", { className: "row row--tight", children: [_jsx(Badge, { value: r.status }), r.isBaseline && _jsx(Badge, { value: "MAIN", label: "New baseline" })] })),
                            },
                            { header: 'Entered by', cell: (r) => _jsxs(_Fragment, { children: [r.submittedBy.fullName, _jsx("div", { className: "muted small", children: r.source === 'IMPORT' ? 'Imported' : 'Manual' })] }) },
                            {
                                header: 'Actions',
                                cell: (r) => (_jsxs("div", { className: "row", children: [canWrite && r.status === 'NEEDS_REVIEW' && (_jsxs(_Fragment, { children: [_jsx(Button, { size: "sm", onClick: () => { review.reset(); setReviewing({ reading: r, decision: 'APPROVE' }); }, children: "Approve" }), _jsx(Button, { size: "sm", variant: "danger", onClick: () => { review.reset(); setReviewing({ reading: r, decision: 'REJECT' }); }, children: "Reject" })] })), canWrite && r.status !== 'REJECTED' && _jsx(Button, { size: "sm", variant: "secondary", onClick: () => setCorrecting(r), children: "Correct" }), r._count.corrections > 0 && _jsxs(Button, { size: "sm", variant: "ghost", onClick: () => setHistory(r), children: ["History (", r._count.corrections, ")"] })] })),
                            },
                        ] }), readings.data && _jsx(Pagination, { page: readings.data.page, pageSize: readings.data.pageSize, total: readings.data.total, onChange: setPage })] })), _jsx("p", { className: "muted small", children: "Readings are cumulative: consumption is the difference from the previous valid reading. A reading lower than its predecessor is held for review." }), adding && _jsx(AddReadingModal, { meters: activeMeters, onClose: () => setAdding(false), onSaved: (m) => { toast.success(m); setAdding(false); refresh(); } }), importing && _jsx(ImportModal, { onClose: () => setImporting(false), onImported: refresh }), correcting && _jsx(CorrectReadingModal, { reading: correcting, onClose: () => setCorrecting(null), onSaved: (m) => { toast.success(m); setCorrecting(null); refresh(); } }), history && _jsx(HistoryModal, { reading: history, onClose: () => setHistory(null) }), reviewing && (_jsx(ConfirmDialog, { title: reviewing.decision === 'APPROVE' ? 'Approve this reading?' : 'Reject this reading?', message: reviewing.decision === 'APPROVE'
                    ? _jsxs(_Fragment, { children: ["Reading ", _jsxs("strong", { children: [formatNumber(reviewing.reading.readingValue), " ", reviewing.reading.meter.unit] }), " on ", reviewing.reading.meter.meterIdentifier, " will be accepted. If it is lower than the previous reading, it is treated as a meter reset or replacement and becomes a new baseline."] })
                    : _jsxs(_Fragment, { children: ["Reading ", _jsxs("strong", { children: [formatNumber(reviewing.reading.readingValue), " ", reviewing.reading.meter.unit] }), " will be excluded from consumption calculations."] }), confirmLabel: reviewing.decision === 'APPROVE' ? 'Approve' : 'Reject', danger: reviewing.decision === 'REJECT', pending: review.pending, error: review.error?.message, onConfirm: confirmReview, onCancel: () => setReviewing(null) }))] }));
}
