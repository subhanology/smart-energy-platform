import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { structureApi } from '../../api/structure.api';
import { Button } from './../../components/Button.jsx';
import { DataTable } from './../../components/DataTable.jsx';
import { Badge, ErrorState, LoadingBlock } from './../../components/Feedback.jsx';
import { Field, FormError, FormGrid, TextInput } from './../../components/Form.jsx';
import { ConfirmDialog, Modal } from './../../components/Modal.jsx';
import { PageHeader } from './../../components/PageHeader.jsx';
import { useToast } from './../../components/Toast.jsx';
import { useAction, useAsync, useFormState } from './../../lib/hooks.js';
import { can } from './../../lib/permissions.js';
import { validateBuildingForm } from './../../lib/module2-validation.js';
import { useAuth } from './../auth/AuthContext.jsx';
export function BuildingsPage() {
    const auth = useAuth();
    const toast = useToast();
    const canEdit = can(auth.user?.role, 'structure.edit');
    const list = useAsync((s) => structureApi.listBuildings(s), []);
    const [editing, setEditing] = useState(null);
    const [toggling, setToggling] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const toggle = useAction(structureApi.setBuildingActive);
    const remove = useAction(structureApi.deleteBuilding);
    async function confirmDelete() {
        if (!deleting)
            return;
        const result = await remove.run(deleting.id);
        if (result.ok) {
            toast.success('Building permanently deleted.');
            setDeleting(null);
            list.reload();
        }
    }
    async function confirmToggle() {
        if (!toggling)
            return;
        const activate = toggling.status === 'INACTIVE';
        const result = await toggle.run(toggling.id, activate);
        if (result.ok) {
            toast.success(activate ? 'Building activated.' : 'Building deactivated.');
            setToggling(null);
            list.reload();
        }
    }
    return (_jsxs(_Fragment, { children: [_jsx(PageHeader, { title: "Buildings", description: "The physical sites your meters belong to.", actions: canEdit && _jsx(Button, { onClick: () => setEditing('new'), children: "Add building" }) }), list.loading && !list.data ? _jsx(LoadingBlock, {}) : list.error && !list.data ? _jsx(ErrorState, { error: list.error, onRetry: list.reload }) : (_jsx(DataTable, { caption: "Buildings", rows: list.data ?? [], rowKey: (b) => b.id, emptyTitle: "No buildings yet", emptyHint: canEdit ? 'Add your first building to start registering meters.' : undefined, columns: [
                    { header: 'Building', cell: (b) => _jsxs(_Fragment, { children: [_jsx("strong", { children: b.name }), _jsx("div", { className: "muted small", children: b.code })] }) },
                    { header: 'Type', cell: (b) => b.buildingType ?? '—' },
                    { header: 'Location', cell: (b) => [b.city, b.country].filter(Boolean).join(', ') || '—' },
                    { header: 'Floors', cell: (b) => b.floors ?? '—', align: 'right' },
                    { header: 'Departments', cell: (b) => b._count.departments, align: 'right' },
                    { header: 'Meters', cell: (b) => b._count.meters, align: 'right' },
                    { header: 'Status', cell: (b) => _jsx(Badge, { value: b.status }) },
                    ...(canEdit ? [{
                            header: 'Actions',
                            cell: (b) => (_jsxs("div", { className: "row", children: [_jsx(Button, { size: "sm", variant: "secondary", onClick: () => setEditing(b), children: "Edit" }), _jsx(Button, { size: "sm", variant: "ghost", onClick: () => { toggle.reset(); setToggling(b); }, children: b.status === 'ACTIVE' ? 'Deactivate' : 'Activate' }), _jsx(Button, { size: "sm", variant: "danger", onClick: () => { remove.reset(); setDeleting(b); }, children: "Delete" })] })),
                        }] : []),
                ] })), editing && (_jsx(BuildingFormModal, { building: editing === 'new' ? null : editing, onClose: () => setEditing(null), onSaved: (message) => { toast.success(message); setEditing(null); list.reload(); } })), deleting && (_jsx(ConfirmDialog, { title: "Permanently delete building?", message: _jsxs(_Fragment, { children: ["\u201C", deleting.name, "\u201D will be permanently deleted only if it has no departments, meters, alert rules, utility invoices or alert history. Linked records are never automatically deleted."] }), confirmLabel: "Delete permanently", danger: true, pending: remove.pending, error: remove.error?.message, onConfirm: confirmDelete, onCancel: () => setDeleting(null) })), toggling && (_jsx(ConfirmDialog, { title: toggling.status === 'ACTIVE' ? 'Deactivate building?' : 'Activate building?', message: toggling.status === 'ACTIVE'
                    ? _jsxs(_Fragment, { children: ["\u201C", toggling.name, "\u201D will no longer be available when adding meters or departments. Its history is kept."] })
                    : _jsxs(_Fragment, { children: ["\u201C", toggling.name, "\u201D will become available again."] }), confirmLabel: toggling.status === 'ACTIVE' ? 'Deactivate' : 'Activate', danger: toggling.status === 'ACTIVE', pending: toggle.pending, error: toggle.error?.message, onConfirm: confirmToggle, onCancel: () => setToggling(null) }))] }));
}
function BuildingFormModal({ building, onClose, onSaved }) {
    const form = useFormState({
        name: building?.name ?? '',
        code: building?.code ?? '',
        buildingType: building?.buildingType ?? '',
        address: building?.address ?? '',
        city: building?.city ?? '',
        country: building?.country ?? '',
        floors: building?.floors?.toString() ?? '',
    });
    const [clientErrors, setClientErrors] = useState({});
    const save = useAction(async () => {
        const v = form.values;
        const payload = {
            name: v.name.trim(),
            code: v.code.trim(),
            ...(v.buildingType.trim() && { buildingType: v.buildingType.trim() }),
            ...(v.address.trim() && { address: v.address.trim() }),
            ...(v.city.trim() && { city: v.city.trim() }),
            ...(v.country.trim() && { country: v.country.trim() }),
            ...(v.floors !== '' && { floors: Number.parseInt(v.floors, 10) }),
        };
        return building ? structureApi.updateBuilding(building.id, payload) : structureApi.createBuilding(payload);
    });
    async function submit(e) {
        e.preventDefault();
        const errors = validateBuildingForm(form.values);
        setClientErrors(errors);
        if (Object.keys(errors).length)
            return;
        const result = await save.run();
        if (result.ok)
            onSaved(building ? 'Building updated.' : 'Building added.');
    }
    const fe = { ...save.fieldErrors, ...clientErrors };
    return (_jsx(Modal, { title: building ? 'Edit building' : 'Add building', onClose: onClose, footer: _jsxs(_Fragment, { children: [_jsx(Button, { variant: "secondary", onClick: onClose, disabled: save.pending, children: "Cancel" }), _jsx(Button, { type: "submit", form: "building-form", loading: save.pending, children: building ? 'Save changes' : 'Add building' })] }), children: _jsxs("form", { id: "building-form", onSubmit: submit, className: "stack", noValidate: true, children: [_jsxs(FormGrid, { children: [_jsx(Field, { label: "Name", required: true, error: fe.name, children: _jsx(TextInput, { autoFocus: true, required: true, placeholder: "Engineering Block", ...form.bind('name') }) }), _jsx(Field, { label: "Code", required: true, error: fe.code, hint: "Unique within your organization.", children: _jsx(TextInput, { required: true, placeholder: "ENG-01", ...form.bind('code') }) }), _jsx(Field, { label: "Type", error: fe.buildingType, children: _jsx(TextInput, { placeholder: "Academic", ...form.bind('buildingType') }) }), _jsx(Field, { label: "Floors", error: fe.floors, children: _jsx(TextInput, { type: "number", min: 0, max: 300, ...form.bind('floors') }) }), _jsx(Field, { label: "Address", error: fe.address, children: _jsx(TextInput, { ...form.bind('address') }) }), _jsx(Field, { label: "City", error: fe.city, children: _jsx(TextInput, { ...form.bind('city') }) }), _jsx(Field, { label: "Country", error: fe.country, children: _jsx(TextInput, { ...form.bind('country') }) })] }), _jsx(FormError, { error: save.error })] }) }));
}
