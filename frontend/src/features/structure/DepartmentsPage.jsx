import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { structureApi } from '../../api/structure.api';
import { Button } from './../../components/Button.jsx';
import { DataTable } from './../../components/DataTable.jsx';
import { Badge, ErrorState, LoadingBlock } from './../../components/Feedback.jsx';
import { Field, FormError, FormGrid, SelectInput, TextArea, TextInput } from './../../components/Form.jsx';
import { ConfirmDialog, Modal } from './../../components/Modal.jsx';
import { PageHeader } from './../../components/PageHeader.jsx';
import { useToast } from './../../components/Toast.jsx';
import { useAction, useAsync, useFormState } from './../../lib/hooks.js';
import { can } from './../../lib/permissions.js';
import { validateDepartmentForm } from './../../lib/module2-validation.js';
import { useAuth } from './../auth/AuthContext.jsx';
export function DepartmentsPage() {
    const auth = useAuth();
    const toast = useToast();
    const canEdit = can(auth.user?.role, 'structure.edit');
    const list = useAsync((s) => structureApi.listDepartments(s), []);
    const buildings = useAsync((s) => structureApi.listBuildings(s), []);
    const [editing, setEditing] = useState(null);
    const [toggling, setToggling] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const toggle = useAction(structureApi.setDepartmentActive);
    const remove = useAction(structureApi.deleteDepartment);
    async function confirmDelete() {
        if (!deleting)
            return;
        const result = await remove.run(deleting.id);
        if (result.ok) {
            toast.success('Department permanently deleted.');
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
            toast.success(activate ? 'Department activated.' : 'Department deactivated.');
            setToggling(null);
            list.reload();
        }
    }
    return (_jsxs(_Fragment, { children: [_jsx(PageHeader, { title: "Departments", description: "Organizational units that use energy. Optionally tied to a building.", actions: canEdit && _jsx(Button, { onClick: () => setEditing('new'), children: "Add department" }) }), list.loading && !list.data ? _jsx(LoadingBlock, {}) : list.error && !list.data ? _jsx(ErrorState, { error: list.error, onRetry: list.reload }) : (_jsx(DataTable, { caption: "Departments", rows: list.data ?? [], rowKey: (d) => d.id, emptyTitle: "No departments yet", emptyHint: canEdit ? 'Add departments to attribute energy use and budgets to them.' : undefined, columns: [
                    { header: 'Department', cell: (d) => _jsxs(_Fragment, { children: [_jsx("strong", { children: d.name }), _jsx("div", { className: "muted small", children: d.code })] }) },
                    { header: 'Building', cell: (d) => d.building?.name ?? '—' },
                    { header: 'Meters', cell: (d) => d._count.meters, align: 'right' },
                    { header: 'Status', cell: (d) => _jsx(Badge, { value: d.status }) },
                    ...(canEdit ? [{
                            header: 'Actions',
                            cell: (d) => (_jsxs("div", { className: "row", children: [_jsx(Button, { size: "sm", variant: "secondary", onClick: () => setEditing(d), children: "Edit" }), _jsx(Button, { size: "sm", variant: "ghost", onClick: () => { toggle.reset(); setToggling(d); }, children: d.status === 'ACTIVE' ? 'Deactivate' : 'Activate' }), _jsx(Button, { size: "sm", variant: "danger", onClick: () => { remove.reset(); setDeleting(d); }, children: "Delete" })] })),
                        }] : []),
                ] })), editing && (_jsx(DepartmentFormModal, { department: editing === 'new' ? null : editing, buildings: (buildings.data ?? []).filter((b) => b.status === 'ACTIVE'), onClose: () => setEditing(null), onSaved: (message) => { toast.success(message); setEditing(null); list.reload(); } })), deleting && (_jsx(ConfirmDialog, { title: "Permanently delete department?", message: _jsxs(_Fragment, { children: ["\u201C", deleting.name, "\u201D will be permanently deleted only if it has no meters, utility invoices, energy budgets, alert rules or alert history. Linked records are never automatically deleted."] }), confirmLabel: "Delete permanently", danger: true, pending: remove.pending, error: remove.error?.message, onConfirm: confirmDelete, onCancel: () => setDeleting(null) })), toggling && (_jsx(ConfirmDialog, { title: toggling.status === 'ACTIVE' ? 'Deactivate department?' : 'Activate department?', message: toggling.status === 'ACTIVE' ? _jsxs(_Fragment, { children: ["\u201C", toggling.name, "\u201D will no longer be selectable for new meters."] }) : _jsxs(_Fragment, { children: ["\u201C", toggling.name, "\u201D will become available again."] }), confirmLabel: toggling.status === 'ACTIVE' ? 'Deactivate' : 'Activate', danger: toggling.status === 'ACTIVE', pending: toggle.pending, error: toggle.error?.message, onConfirm: confirmToggle, onCancel: () => setToggling(null) }))] }));
}
function DepartmentFormModal({ department, buildings, onClose, onSaved }) {
    const form = useFormState({
        name: department?.name ?? '',
        code: department?.code ?? '',
        description: department?.description ?? '',
        buildingId: department?.building?.id ?? '',
    });
    const [clientErrors, setClientErrors] = useState({});
    const save = useAction(async () => {
        const v = form.values;
        const payload = {
            name: v.name.trim(),
            code: v.code.trim(),
            ...(v.description.trim() && { description: v.description.trim() }),
            // On edit, an empty choice means "no building" (null); on create we simply omit it.
            ...(v.buildingId ? { buildingId: v.buildingId } : department ? { buildingId: null } : {}),
        };
        return department ? structureApi.updateDepartment(department.id, payload) : structureApi.createDepartment(payload);
    });
    async function submit(e) {
        e.preventDefault();
        const errors = validateDepartmentForm(form.values);
        setClientErrors(errors);
        if (Object.keys(errors).length)
            return;
        const result = await save.run();
        if (result.ok)
            onSaved(department ? 'Department updated.' : 'Department added.');
    }
    const fe = { ...save.fieldErrors, ...clientErrors };
    return (_jsx(Modal, { title: department ? 'Edit department' : 'Add department', onClose: onClose, footer: _jsxs(_Fragment, { children: [_jsx(Button, { variant: "secondary", onClick: onClose, disabled: save.pending, children: "Cancel" }), _jsx(Button, { type: "submit", form: "department-form", loading: save.pending, children: department ? 'Save changes' : 'Add department' })] }), children: _jsxs("form", { id: "department-form", onSubmit: submit, className: "stack", noValidate: true, children: [_jsxs(FormGrid, { children: [_jsx(Field, { label: "Name", required: true, error: fe.name, children: _jsx(TextInput, { autoFocus: true, required: true, placeholder: "Electrical Engineering", ...form.bind('name') }) }), _jsx(Field, { label: "Code", required: true, error: fe.code, hint: "Unique within your organization.", children: _jsx(TextInput, { required: true, placeholder: "ELEC", ...form.bind('code') }) })] }), _jsx(Field, { label: "Building", error: fe.buildingId, hint: "Optional. Meters assigned to this department must be in this building.", children: _jsxs(SelectInput, { ...form.bind('buildingId'), children: [_jsx("option", { value: "", children: "Not tied to a building" }), buildings.map((b) => _jsxs("option", { value: b.id, children: [b.name, " (", b.code, ")"] }, b.id))] }) }), _jsx(Field, { label: "Description", error: fe.description, children: _jsx(TextArea, { ...form.bind('description') }) }), _jsx(FormError, { error: save.error })] }) }));
}
