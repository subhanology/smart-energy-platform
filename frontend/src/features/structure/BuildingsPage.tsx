import { type FormEvent, useState } from 'react';
import { type BuildingInput, structureApi } from '../../api/structure.api';
import { Button } from '../../components/Button';
import { DataTable } from '../../components/DataTable';
import { Badge, ErrorState, LoadingBlock } from '../../components/Feedback';
import { Field, FormError, FormGrid, TextInput } from '../../components/Form';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { useAction, useAsync, useFormState } from '../../lib/hooks';
import { can } from '../../lib/permissions';
import type { Building } from '../../types/api';
import { useAuth } from '../auth/AuthContext';
import { validateBuildingForm } from '../../lib/module2-validation';

export function BuildingsPage() {
  const auth = useAuth();
  const toast = useToast();
  const canEdit = can(auth.user?.role, 'structure.edit');
  const list = useAsync((s) => structureApi.listBuildings(s), []);
  const [editing, setEditing] = useState<Building | 'new' | null>(null);
  const [toggling, setToggling] = useState<Building | null>(null);
  const [deleting, setDeleting] = useState<Building | null>(null);
  const toggle = useAction(structureApi.setBuildingActive);
  const remove = useAction(structureApi.deleteBuilding);

  async function confirmDelete() {
    if (!deleting) return;
    const result = await remove.run(deleting.id);
    if (result.ok) {
      toast.success(result.data.message);
      setDeleting(null);
      list.reload();
    }
  }

  async function confirmToggle() {
    if (!toggling) return;
    const activate = toggling.status === 'INACTIVE';
    const result = await toggle.run(toggling.id, activate);
    if (result.ok) {
      toast.success(activate ? 'Building activated.' : 'Building deactivated.');
      setToggling(null);
      list.reload();
    }
  }

  return (
    <>
      <PageHeader
        title="Buildings"
        description="The physical sites your meters belong to."
        actions={canEdit && <Button onClick={() => setEditing('new')}>Add building</Button>}
      />
      {list.loading && !list.data ? <LoadingBlock /> : list.error && !list.data ? <ErrorState error={list.error} onRetry={list.reload} /> : (
        <DataTable
          caption="Buildings"
          rows={list.data ?? []}
          rowKey={(b) => b.id}
          emptyTitle="No buildings yet"
          emptyHint={canEdit ? 'Add your first building to start registering meters.' : undefined}
          columns={[
            { header: 'Building', cell: (b) => <><strong>{b.name}</strong><div className="muted small">{b.code}</div></> },
            { header: 'Type', cell: (b) => b.buildingType ?? '—' },
            { header: 'Location', cell: (b) => [b.city, b.country].filter(Boolean).join(', ') || '—' },
            { header: 'Floors', cell: (b) => b.floors ?? '—', align: 'right' },
            { header: 'Departments', cell: (b) => b._count.departments, align: 'right' },
            { header: 'Meters', cell: (b) => b._count.meters, align: 'right' },
            { header: 'Status', cell: (b) => <Badge value={b.status} /> },
            ...(canEdit ? [{
              header: 'Actions',
              cell: (b: Building) => (
                <div className="row">
                  <Button size="sm" variant="secondary" onClick={() => setEditing(b)}>Edit</Button>
                  <Button size="sm" variant="ghost" onClick={() => { toggle.reset(); setToggling(b); }}>{b.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</Button>
                  <Button size="sm" variant="danger" onClick={() => { remove.reset(); setDeleting(b); }}>Delete</Button>
                </div>
              ),
            }] : []),
          ]}
        />
      )}

      {editing && (
        <BuildingFormModal
          building={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(message) => { toast.success(message); setEditing(null); list.reload(); }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Permanently delete building?"
          message={<>“{deleting.name}” will be permanently removed only if it has no departments, meters, invoices, alert rules or historical alerts. No dependent or historical records will be deleted automatically.</>}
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
          title={toggling.status === 'ACTIVE' ? 'Deactivate building?' : 'Activate building?'}
          message={toggling.status === 'ACTIVE'
            ? <>“{toggling.name}” will no longer be available when adding meters or departments. Its history is kept.</>
            : <>“{toggling.name}” will become available again.</>}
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

function BuildingFormModal({ building, onClose, onSaved }: { building: Building | null; onClose: () => void; onSaved: (message: string) => void }) {
  const form = useFormState({
    name: building?.name ?? '',
    code: building?.code ?? '',
    buildingType: building?.buildingType ?? '',
    address: building?.address ?? '',
    city: building?.city ?? '',
    country: building?.country ?? '',
    floors: building?.floors?.toString() ?? '',
  });
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const save = useAction(async () => {
    const v = form.values;
    const payload: BuildingInput = {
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

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errors = validateBuildingForm(form.values);
    setClientErrors(errors);
    if (Object.keys(errors).length) return;
    const result = await save.run();
    if (result.ok) onSaved(building ? 'Building updated.' : 'Building added.');
  }

  const fe = { ...save.fieldErrors, ...clientErrors };
  return (
    <Modal
      title={building ? 'Edit building' : 'Add building'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.pending}>Cancel</Button>
          <Button type="submit" form="building-form" loading={save.pending}>{building ? 'Save changes' : 'Add building'}</Button>
        </>
      }
    >
      <form id="building-form" onSubmit={submit} className="stack" noValidate>
        <FormGrid>
          <Field label="Name" required error={fe.name}><TextInput autoFocus required placeholder="Engineering Block" {...form.bind('name')} /></Field>
          <Field label="Code" required error={fe.code} hint="Unique within your organization."><TextInput required placeholder="ENG-01" {...form.bind('code')} /></Field>
          <Field label="Type" error={fe.buildingType}><TextInput placeholder="Academic" {...form.bind('buildingType')} /></Field>
          <Field label="Floors" error={fe.floors}><TextInput type="number" min={0} max={300} {...form.bind('floors')} /></Field>
          <Field label="Address" error={fe.address}><TextInput {...form.bind('address')} /></Field>
          <Field label="City" error={fe.city}><TextInput {...form.bind('city')} /></Field>
          <Field label="Country" error={fe.country}><TextInput {...form.bind('country')} /></Field>
        </FormGrid>
        <FormError error={save.error} />
      </form>
    </Modal>
  );
}
