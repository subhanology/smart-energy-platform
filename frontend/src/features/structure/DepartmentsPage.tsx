import { type FormEvent, useState } from 'react';
import { type DepartmentInput, structureApi } from '../../api/structure.api';
import { Button } from '../../components/Button';
import { DataTable } from '../../components/DataTable';
import { Badge, ErrorState, LoadingBlock } from '../../components/Feedback';
import { Field, FormError, FormGrid, SelectInput, TextArea, TextInput } from '../../components/Form';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { useAction, useAsync, useFormState } from '../../lib/hooks';
import { can } from '../../lib/permissions';
import type { Building, Department } from '../../types/api';
import { validateDepartmentForm } from '../../lib/module2-validation';
import { useAuth } from '../auth/AuthContext';

export function DepartmentsPage() {
  const auth = useAuth();
  const toast = useToast();
  const canEdit = can(auth.user?.role, 'structure.edit');
  const list = useAsync((s) => structureApi.listDepartments(s), []);
  const buildings = useAsync((s) => structureApi.listBuildings(s), []);
  const [editing, setEditing] = useState<Department | 'new' | null>(null);
  const [toggling, setToggling] = useState<Department | null>(null);
  const [deleting, setDeleting] = useState<Department | null>(null);
  const toggle = useAction(structureApi.setDepartmentActive);
  const remove = useAction(structureApi.deleteDepartment);

  async function confirmDelete() {
    if (!deleting) return;
    const result = await remove.run(deleting.id);
    if (result.ok) {
      toast.success('Department permanently deleted.');
      setDeleting(null);
      list.reload();
    }
  }

  async function confirmToggle() {
    if (!toggling) return;
    const activate = toggling.status === 'INACTIVE';
    const result = await toggle.run(toggling.id, activate);
    if (result.ok) {
      toast.success(activate ? 'Department activated.' : 'Department deactivated.');
      setToggling(null);
      list.reload();
    }
  }

  return (
    <>
      <PageHeader
        title="Departments"
        description="Organizational units that use energy. Optionally tied to a building."
        actions={canEdit && <Button onClick={() => setEditing('new')}>Add department</Button>}
      />
      {list.loading && !list.data ? <LoadingBlock /> : list.error && !list.data ? <ErrorState error={list.error} onRetry={list.reload} /> : (
        <DataTable
          caption="Departments"
          rows={list.data ?? []}
          rowKey={(d) => d.id}
          emptyTitle="No departments yet"
          emptyHint={canEdit ? 'Add departments to attribute energy use and budgets to them.' : undefined}
          columns={[
            { header: 'Department', cell: (d) => <><strong>{d.name}</strong><div className="muted small">{d.code}</div></> },
            { header: 'Building', cell: (d) => d.building?.name ?? '—' },
            { header: 'Meters', cell: (d) => d._count.meters, align: 'right' },
            { header: 'Status', cell: (d) => <Badge value={d.status} /> },
            ...(canEdit ? [{
              header: 'Actions',
              cell: (d: Department) => (
                <div className="row">
                  <Button size="sm" variant="secondary" onClick={() => setEditing(d)}>Edit</Button>
                  <Button size="sm" variant="ghost" onClick={() => { toggle.reset(); setToggling(d); }}>{d.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</Button>
                  <Button size="sm" variant="danger" onClick={() => { remove.reset(); setDeleting(d); }}>Delete</Button>
                </div>
              ),
            }] : []),
          ]}
        />
      )}

      {editing && (
        <DepartmentFormModal
          department={editing === 'new' ? null : editing}
          buildings={(buildings.data ?? []).filter((b) => b.status === 'ACTIVE')}
          onClose={() => setEditing(null)}
          onSaved={(message) => { toast.success(message); setEditing(null); list.reload(); }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Permanently delete department?"
          message={<>“{deleting.name}” will be permanently deleted only if it has no meters, utility invoices, energy budgets, alert rules or alert history. Linked records are never automatically deleted.</>}
          confirmLabel="Delete permanently"
          danger
          pending={remove.pending}
          error={remove.error?.message}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
      {toggling && (
        <ConfirmDialog
          title={toggling.status === 'ACTIVE' ? 'Deactivate department?' : 'Activate department?'}
          message={toggling.status === 'ACTIVE' ? <>“{toggling.name}” will no longer be selectable for new meters.</> : <>“{toggling.name}” will become available again.</>}
          confirmLabel={toggling.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
          danger={toggling.status === 'ACTIVE'}
          pending={toggle.pending}
          error={toggle.error?.message}
          onConfirm={confirmToggle}
          onCancel={() => setToggling(null)}
        />
      )}
    </>
  );
}

function DepartmentFormModal({ department, buildings, onClose, onSaved }: {
  department: Department | null; buildings: Building[]; onClose: () => void; onSaved: (message: string) => void;
}) {
  const form = useFormState({
    name: department?.name ?? '',
    code: department?.code ?? '',
    description: department?.description ?? '',
    buildingId: department?.building?.id ?? '',
  });
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const save = useAction(async () => {
    const v = form.values;
    const payload: DepartmentInput = {
      name: v.name.trim(),
      code: v.code.trim(),
      ...(v.description.trim() && { description: v.description.trim() }),
      // On edit, an empty choice means "no building" (null); on create we simply omit it.
      ...(v.buildingId ? { buildingId: v.buildingId } : department ? { buildingId: null } : {}),
    };
    return department ? structureApi.updateDepartment(department.id, payload) : structureApi.createDepartment(payload);
  });

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errors = validateDepartmentForm(form.values);
    setClientErrors(errors);
    if (Object.keys(errors).length) return;
    const result = await save.run();
    if (result.ok) onSaved(department ? 'Department updated.' : 'Department added.');
  }

  const fe = { ...save.fieldErrors, ...clientErrors };
  return (
    <Modal
      title={department ? 'Edit department' : 'Add department'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.pending}>Cancel</Button>
          <Button type="submit" form="department-form" loading={save.pending}>{department ? 'Save changes' : 'Add department'}</Button>
        </>
      }
    >
      <form id="department-form" onSubmit={submit} className="stack" noValidate>
        <FormGrid>
          <Field label="Name" required error={fe.name}><TextInput autoFocus required placeholder="Electrical Engineering" {...form.bind('name')} /></Field>
          <Field label="Code" required error={fe.code} hint="Unique within your organization."><TextInput required placeholder="ELEC" {...form.bind('code')} /></Field>
        </FormGrid>
        <Field label="Building" error={fe.buildingId} hint="Optional. Meters assigned to this department must be in this building.">
          <SelectInput {...form.bind('buildingId')}>
            <option value="">Not tied to a building</option>
            {buildings.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.code})</option>)}
          </SelectInput>
        </Field>
        <Field label="Description" error={fe.description}><TextArea {...form.bind('description')} /></Field>
        <FormError error={save.error} />
      </form>
    </Modal>
  );
}
