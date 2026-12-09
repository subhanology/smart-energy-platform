import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from 'react';
import { metersApi } from '../../api/meters.api';
import { structureApi } from '../../api/structure.api';
import { Button } from './../../components/Button.jsx';
import { DataTable } from './../../components/DataTable.jsx';
import { Badge, ErrorState, LoadingBlock } from './../../components/Feedback.jsx';
import { Field, FormError, FormGrid, SelectInput, TextArea, TextInput } from './../../components/Form.jsx';
import { ConfirmDialog, Modal } from './../../components/Modal.jsx';
import { PageHeader } from './../../components/PageHeader.jsx';
import { useToast } from './../../components/Toast.jsx';
import { useAction, useAsync, useDebounced, useFormState } from './../../lib/hooks.js';
import { humanize } from './../../lib/format.js';
import { can } from './../../lib/permissions.js';
import { useAuth } from './../auth/AuthContext.jsx';
const STATUS_ACTIONS = {
    ACTIVE: [{ to: 'UNDER_MAINTENANCE', label: 'Maintenance' }, { to: 'INACTIVE', label: 'Deactivate', danger: true }],
    UNDER_MAINTENANCE: [{ to: 'ACTIVE', label: 'Activate' }, { to: 'INACTIVE', label: 'Deactivate', danger: true }],
    INACTIVE: [{ to: 'ACTIVE', label: 'Activate' }],
};
export function MetersPage() {
    const auth = useAuth();
    const toast = useToast();
    const canEdit = can(auth.user?.role, 'meters.edit');
    const [buildingId, setBuildingId] = useState('');
    const [status, setStatus] = useState('');
    const [search, setSearch] = useState('');
    const debouncedSearch = useDebounced(search.trim());
    const meters = useAsync((s) => metersApi.list({ buildingId: buildingId || undefined, status: (status || undefined), search: debouncedSearch || undefined }, s), [buildingId, status, debouncedSearch]);
    const buildings = useAsync((s) => structureApi.listBuildings(s), []);
    const departments = useAsync((s) => structureApi.listDepartments(s), []);
    const mainMeters = useAsync((s) => metersApi.list({ type: 'MAIN', status: 'ACTIVE' }, s), []);
    const [editing, setEditing] = useState(null);
    const [changing, setChanging] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const changeStatus = useAction(metersApi.setStatus);
    const remove = useAction(metersApi.delete);
    const refresh = () => { meters.reload(); mainMeters.reload(); };
    async function confirmDelete() {
        if (!deleting)
            return;
        const result = await remove.run(deleting.id);
        if (result.ok) {
            toast.success('Meter permanently deleted.');
            setDeleting(null);
            refresh();
        }
    }
    async function confirmStatus() {
        if (!changing)
            return;
        const result = await changeStatus.run(changing.meter.id, changing.to);
        if (result.ok) {
            toast.success(`Meter is now ${humanize(changing.to).toLowerCase()}.`);
            setChanging(null);
            refresh();
        }
    }
    return (_jsxs(_Fragment, { children: [_jsx(PageHeader, { title: "Meters", description: "Main meters and the submeters beneath them.", actions: canEdit && _jsx(Button, { onClick: () => setEditing('new'), children: "Add meter" }) }), _jsxs("div", { className: "filters", children: [_jsx(Field, { label: "Search", children: _jsx(TextInput, { type: "search", placeholder: "Name or meter ID", value: search, onChange: (e) => setSearch(e.target.value) }) }), _jsx(Field, { label: "Building", children: _jsxs(SelectInput, { value: buildingId, onChange: (e) => setBuildingId(e.target.value), children: [_jsx("option", { value: "", children: "All buildings" }), (buildings.data ?? []).map((b) => _jsx("option", { value: b.id, children: b.name }, b.id))] }) }), _jsx(Field, { label: "Status", children: _jsxs(SelectInput, { value: status, onChange: (e) => setStatus(e.target.value), children: [_jsx("option", { value: "", children: "All statuses" }), _jsx("option", { value: "ACTIVE", children: "Active" }), _jsx("option", { value: "UNDER_MAINTENANCE", children: "Under maintenance" }), _jsx("option", { value: "INACTIVE", children: "Inactive" })] }) })] }), meters.loading && !meters.data ? _jsx(LoadingBlock, {}) : meters.error && !meters.data ? _jsx(ErrorState, { error: meters.error, onRetry: meters.reload }) : (_jsx(DataTable, { caption: "Meters", rows: meters.data ?? [], rowKey: (m) => m.id, emptyTitle: buildingId || status || debouncedSearch ? 'No meters match your filters' : 'No meters registered yet', emptyHint: canEdit && !buildingId && !status && !debouncedSearch ? 'Register a meter to start recording readings.' : undefined, columns: [
                    { header: 'Meter', cell: (m) => _jsxs(_Fragment, { children: [_jsx("strong", { children: m.name }), _jsx("div", { className: "muted small", children: m.meterIdentifier })] }) },
                    { header: 'Location', cell: (m) => _jsxs(_Fragment, { children: [m.building.name, _jsx("div", { className: "muted small", children: m.department?.name ?? 'No department' })] }) },
                    {
                        header: 'Type',
                        cell: (m) => _jsxs(_Fragment, { children: [m.meterType === 'MAIN' ? 'Main meter' : 'Submeter', m.parentMeter && _jsxs("div", { className: "muted small", children: ["Parent: ", m.parentMeter.meterIdentifier] }), m.subMeters.length > 0 && _jsxs("div", { className: "muted small", children: [m.subMeters.length, " submeter", m.subMeters.length === 1 ? '' : 's'] })] }),
                    },
                    { header: 'Unit', cell: (m) => m.unit },
                    { header: 'Status', cell: (m) => _jsx(Badge, { value: m.status }) },
                    ...(canEdit ? [{
                            header: 'Actions',
                            cell: (m) => (_jsxs("div", { className: "row", children: [_jsx(Button, { size: "sm", variant: "secondary", onClick: () => setEditing(m), children: "Edit" }), _jsx(Button, { size: "sm", variant: "danger", onClick: () => { remove.reset(); setDeleting(m); }, children: "Delete" }), STATUS_ACTIONS[m.status].map((a) => (_jsx(Button, { size: "sm", variant: "ghost", onClick: () => { changeStatus.reset(); setChanging({ meter: m, to: a.to, danger: a.danger }); }, children: a.label }, a.to)))] })),
                        }] : []),
                ] })), editing && (_jsx(MeterFormModal, { meter: editing === 'new' ? null : editing, buildings: (buildings.data ?? []).filter((b) => b.status === 'ACTIVE'), departments: (departments.data ?? []).filter((d) => d.status === 'ACTIVE'), mainMeters: mainMeters.data ?? [], onClose: () => setEditing(null), onSaved: (message) => { toast.success(message); setEditing(null); refresh(); } })), deleting && (_jsx(ConfirmDialog, { title: "Permanently delete meter?", message: _jsxs(_Fragment, { children: ["\u201C", deleting.name, "\u201D (", deleting.meterIdentifier, ") will be permanently deleted only if it has no readings, alert rules, submeters, utility invoices or alert history. Historical readings and related records are never automatically deleted."] }), confirmLabel: "Delete permanently", danger: true, pending: remove.pending, error: remove.error?.message, onConfirm: confirmDelete, onCancel: () => setDeleting(null) })), changing && (_jsx(ConfirmDialog, { title: `${humanize(changing.to) === 'Inactive' ? 'Deactivate' : changing.to === 'ACTIVE' ? 'Activate' : 'Set to maintenance'}?`, message: _jsxs(_Fragment, { children: ["\u201C", changing.meter.name, "\u201D (", changing.meter.meterIdentifier, ") will be marked ", _jsx("strong", { children: humanize(changing.to).toLowerCase() }), ".", changing.to !== 'ACTIVE' && ' Readings cannot be entered for it while it is not active.'] }), confirmLabel: "Confirm", danger: changing.danger, pending: changeStatus.pending, error: changeStatus.error?.message, onConfirm: confirmStatus, onCancel: () => setChanging(null) }))] }));
}
function MeterFormModal({ meter, buildings, departments, mainMeters, onClose, onSaved }) {
    const form = useFormState({
        meterIdentifier: meter?.meterIdentifier ?? '',
        name: meter?.name ?? '',
        meterType: (meter?.meterType ?? 'MAIN'),
        buildingId: meter?.buildingId ?? '',
        departmentId: meter?.department?.id ?? '',
        parentMeterId: meter?.parentMeter?.id ?? '',
        installationDate: meter?.installationDate?.slice(0, 10) ?? '',
        unit: meter?.unit ?? 'kWh',
        multiplier: meter?.multiplier ?? '1',
        notes: meter?.notes ?? '',
    });
    const v = form.values;
    const isSub = v.meterType === 'SUBMETER';
    // Only departments compatible with the chosen building, and parents inside that same building.
    const deptOptions = departments.filter((d) => !d.building || d.building.id === v.buildingId);
    const parentOptions = mainMeters.filter((m) => m.id !== meter?.id && (!v.buildingId || m.buildingId === v.buildingId));
    const save = useAction(async () => {
        const base = { meterIdentifier: v.meterIdentifier.trim(), name: v.name.trim(), meterType: v.meterType, buildingId: v.buildingId };
        if (!meter) {
            const input = {
                ...base,
                ...(v.departmentId && { departmentId: v.departmentId }),
                ...(isSub && v.parentMeterId && { parentMeterId: v.parentMeterId }),
                ...(v.installationDate && { installationDate: v.installationDate }),
                ...(v.unit.trim() && { unit: v.unit.trim() }),
                multiplier: Number(v.multiplier || 1),
                ...(v.notes.trim() && { notes: v.notes.trim() }),
            };
            return metersApi.create(input);
        }
        return metersApi.update(meter.id, {
            ...base,
            departmentId: v.departmentId || null,
            parentMeterId: isSub ? v.parentMeterId || null : null,
            installationDate: v.installationDate || null,
            unit: v.unit.trim() || 'kWh',
            multiplier: Number(v.multiplier || 1),
            notes: v.notes.trim() || null,
        });
    });
    async function submit(e) {
        e.preventDefault();
        const result = await save.run();
        if (result.ok)
            onSaved(meter ? 'Meter updated.' : 'Meter registered.');
    }
    const fe = save.fieldErrors;
    return (_jsx(Modal, { wide: true, title: meter ? 'Edit meter' : 'Register meter', onClose: onClose, footer: _jsxs(_Fragment, { children: [_jsx(Button, { variant: "secondary", onClick: onClose, disabled: save.pending, children: "Cancel" }), _jsx(Button, { type: "submit", form: "meter-form", loading: save.pending, children: meter ? 'Save changes' : 'Register meter' })] }), children: _jsxs("form", { id: "meter-form", onSubmit: submit, className: "stack", noValidate: true, children: [_jsxs(FormGrid, { children: [_jsx(Field, { label: "Meter ID", required: true, error: fe.meterIdentifier, hint: "Unique within your organization.", children: _jsx(TextInput, { autoFocus: true, required: true, placeholder: "MTR-ENG-001", ...form.bind('meterIdentifier') }) }), _jsx(Field, { label: "Meter name", required: true, error: fe.name, children: _jsx(TextInput, { required: true, placeholder: "Engineering main meter", ...form.bind('name') }) }), _jsx(Field, { label: "Type", error: fe.meterType, children: _jsxs(SelectInput, { ...form.bind('meterType'), children: [_jsx("option", { value: "MAIN", children: "Main meter" }), _jsx("option", { value: "SUBMETER", children: "Submeter" })] }) }), _jsx(Field, { label: "Building", required: true, error: fe.buildingId, children: _jsxs(SelectInput, { required: true, ...form.bind('buildingId'), children: [_jsx("option", { value: "", children: "Select a building" }), buildings.map((b) => _jsxs("option", { value: b.id, children: [b.name, " (", b.code, ")"] }, b.id))] }) }), _jsx(Field, { label: "Department", error: fe.departmentId, children: _jsxs(SelectInput, { ...form.bind('departmentId'), children: [_jsx("option", { value: "", children: "None" }), deptOptions.map((d) => _jsx("option", { value: d.id, children: d.name }, d.id))] }) }), isSub && (_jsx(Field, { label: "Parent main meter", required: true, error: fe.parentMeterId, hint: parentOptions.length === 0 ? 'No active main meter in this building yet.' : undefined, children: _jsxs(SelectInput, { required: true, ...form.bind('parentMeterId'), children: [_jsx("option", { value: "", children: "Select a parent" }), parentOptions.map((m) => _jsxs("option", { value: m.id, children: [m.name, " \u00B7 ", m.meterIdentifier] }, m.id))] }) })), _jsx(Field, { label: "Installation date", error: fe.installationDate, children: _jsx(TextInput, { type: "date", ...form.bind('installationDate') }) }), _jsx(Field, { label: "Unit", error: fe.unit, hint: meter ? 'Cannot change once readings exist.' : 'Example: kWh', children: _jsx(TextInput, { maxLength: 12, ...form.bind('unit') }) }), _jsx(Field, { label: "Meter multiplier", error: fe.multiplier, hint: meter ? 'Locked after the first reading to preserve historical calculations.' : 'Applied to every calculated consumption interval.', children: _jsx(TextInput, { type: "number", min: "0.000001", max: "1000000", step: "0.000001", required: true, ...form.bind('multiplier'), disabled: !!meter }) })] }), _jsx(Field, { label: "Notes", error: fe.notes, children: _jsx(TextArea, { ...form.bind('notes') }) }), _jsx(FormError, { error: save.error })] }) }));
}
