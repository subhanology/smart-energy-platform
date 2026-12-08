import { type FormEvent, useState } from 'react';
import { type MeterInput, metersApi } from '../../api/meters.api';
import { structureApi } from '../../api/structure.api';
import { Button } from '../../components/Button';
import { DataTable } from '../../components/DataTable';
import { Badge, ErrorState, LoadingBlock } from '../../components/Feedback';
import { Field, FormError, FormGrid, SelectInput, TextArea, TextInput } from '../../components/Form';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { useAction, useAsync, useDebounced, useFormState } from '../../lib/hooks';
import { humanize } from '../../lib/format';
import { can } from '../../lib/permissions';
import type { Building, Department, Meter, MeterStatus } from '../../types/api';
import { useAuth } from '../auth/AuthContext';

const STATUS_ACTIONS: Record<MeterStatus, { to: MeterStatus; label: string; danger?: boolean }[]> = {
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

  const meters = useAsync(
    (s) => metersApi.list({ buildingId: buildingId || undefined, status: (status || undefined) as MeterStatus | undefined, search: debouncedSearch || undefined }, s),
    [buildingId, status, debouncedSearch],
  );
  const buildings = useAsync((s) => structureApi.listBuildings(s), []);
  const departments = useAsync((s) => structureApi.listDepartments(s), []);
  const mainMeters = useAsync((s) => metersApi.list({ type: 'MAIN', status: 'ACTIVE' }, s), []);

  const [editing, setEditing] = useState<Meter | 'new' | null>(null);
  const [changing, setChanging] = useState<{ meter: Meter; to: MeterStatus; danger?: boolean } | null>(null);
  const [deleting, setDeleting] = useState<Meter | null>(null);
  const changeStatus = useAction(metersApi.setStatus);
  const remove = useAction(metersApi.delete);

  const refresh = () => { meters.reload(); mainMeters.reload(); };

  async function confirmDelete() {
    if (!deleting) return;
    const result = await remove.run(deleting.id);
    if (result.ok) {
      toast.success('Meter permanently deleted.');
      setDeleting(null);
      refresh();
    }
  }

  async function confirmStatus() {
    if (!changing) return;
    const result = await changeStatus.run(changing.meter.id, changing.to);
    if (result.ok) {
      toast.success(`Meter is now ${humanize(changing.to).toLowerCase()}.`);
      setChanging(null);
      refresh();
    }
  }

  return (
    <>
      <PageHeader
        title="Meters"
        description="Main meters and the submeters beneath them."
        actions={canEdit && <Button onClick={() => setEditing('new')}>Add meter</Button>}
      />

      <div className="filters">
        <Field label="Search"><TextInput type="search" placeholder="Name or meter ID" value={search} onChange={(e) => setSearch(e.target.value)} /></Field>
        <Field label="Building">
          <SelectInput value={buildingId} onChange={(e) => setBuildingId(e.target.value)}>
            <option value="">All buildings</option>
            {(buildings.data ?? []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </SelectInput>
        </Field>
        <Field label="Status">
          <SelectInput value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="UNDER_MAINTENANCE">Under maintenance</option>
            <option value="INACTIVE">Inactive</option>
          </SelectInput>
        </Field>
      </div>

      {meters.loading && !meters.data ? <LoadingBlock /> : meters.error && !meters.data ? <ErrorState error={meters.error} onRetry={meters.reload} /> : (
        <DataTable
          caption="Meters"
          rows={meters.data ?? []}
          rowKey={(m) => m.id}
          emptyTitle={buildingId || status || debouncedSearch ? 'No meters match your filters' : 'No meters registered yet'}
          emptyHint={canEdit && !buildingId && !status && !debouncedSearch ? 'Register a meter to start recording readings.' : undefined}
          columns={[
            { header: 'Meter', cell: (m) => <><strong>{m.name}</strong><div className="muted small">{m.meterIdentifier}</div></> },
            { header: 'Location', cell: (m) => <>{m.building.name}<div className="muted small">{m.department?.name ?? 'No department'}</div></> },
            {
              header: 'Type',
              cell: (m) => <>{m.meterType === 'MAIN' ? 'Main meter' : 'Submeter'}{m.parentMeter && <div className="muted small">Parent: {m.parentMeter.meterIdentifier}</div>}{m.subMeters.length > 0 && <div className="muted small">{m.subMeters.length} submeter{m.subMeters.length === 1 ? '' : 's'}</div>}</>,
            },
            { header: 'Unit', cell: (m) => m.unit },
            { header: 'Status', cell: (m) => <Badge value={m.status} /> },
            ...(canEdit ? [{
              header: 'Actions',
              cell: (m: Meter) => (
                <div className="row">
                  <Button size="sm" variant="secondary" onClick={() => setEditing(m)}>Edit</Button>
                  <Button size="sm" variant="danger" onClick={() => { remove.reset(); setDeleting(m); }}>Delete</Button>
                  {STATUS_ACTIONS[m.status].map((a) => (
                    <Button key={a.to} size="sm" variant="ghost" onClick={() => { changeStatus.reset(); setChanging({ meter: m, to: a.to, danger: a.danger }); }}>{a.label}</Button>
                  ))}
                </div>
              ),
            }] : []),
          ]}
        />
      )}

      {editing && (
        <MeterFormModal
          meter={editing === 'new' ? null : editing}
          buildings={(buildings.data ?? []).filter((b) => b.status === 'ACTIVE')}
          departments={(departments.data ?? []).filter((d) => d.status === 'ACTIVE')}
          mainMeters={mainMeters.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={(message) => { toast.success(message); setEditing(null); refresh(); }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Permanently delete meter?"
          message={<>“{deleting.name}” ({deleting.meterIdentifier}) will be permanently deleted only if it has no readings, alert rules, submeters, utility invoices or alert history. Historical readings and related records are never automatically deleted.</>}
          confirmLabel="Delete permanently"
          danger
          pending={remove.pending}
          error={remove.error?.message}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
      {changing && (
        <ConfirmDialog
          title={`${humanize(changing.to) === 'Inactive' ? 'Deactivate' : changing.to === 'ACTIVE' ? 'Activate' : 'Set to maintenance'}?`}
          message={<>“{changing.meter.name}” ({changing.meter.meterIdentifier}) will be marked <strong>{humanize(changing.to).toLowerCase()}</strong>.{changing.to !== 'ACTIVE' && ' Readings cannot be entered for it while it is not active.'}</>}
          confirmLabel="Confirm"
          danger={changing.danger}
          pending={changeStatus.pending}
          error={changeStatus.error?.message}
          onConfirm={confirmStatus}
          onCancel={() => setChanging(null)}
        />
      )}
    </>
  );
}

function MeterFormModal({ meter, buildings, departments, mainMeters, onClose, onSaved }: {
  meter: Meter | null; buildings: Building[]; departments: Department[]; mainMeters: Meter[]; onClose: () => void; onSaved: (message: string) => void;
}) {
  const form = useFormState({
    meterIdentifier: meter?.meterIdentifier ?? '',
    name: meter?.name ?? '',
    meterType: (meter?.meterType ?? 'MAIN') as string,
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
    const base = { meterIdentifier: v.meterIdentifier.trim(), name: v.name.trim(), meterType: v.meterType as 'MAIN' | 'SUBMETER', buildingId: v.buildingId };
    if (!meter) {
      const input: MeterInput = {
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

  async function submit(e: FormEvent) {
    e.preventDefault();
    const result = await save.run();
    if (result.ok) onSaved(meter ? 'Meter updated.' : 'Meter registered.');
  }

  const fe = save.fieldErrors;
  return (
    <Modal
      wide
      title={meter ? 'Edit meter' : 'Register meter'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.pending}>Cancel</Button>
          <Button type="submit" form="meter-form" loading={save.pending}>{meter ? 'Save changes' : 'Register meter'}</Button>
        </>
      }
    >
      <form id="meter-form" onSubmit={submit} className="stack" noValidate>
        <FormGrid>
          <Field label="Meter ID" required error={fe.meterIdentifier} hint="Unique within your organization."><TextInput autoFocus required placeholder="MTR-ENG-001" {...form.bind('meterIdentifier')} /></Field>
          <Field label="Meter name" required error={fe.name}><TextInput required placeholder="Engineering main meter" {...form.bind('name')} /></Field>
          <Field label="Type" error={fe.meterType}>
            <SelectInput {...form.bind('meterType')}>
              <option value="MAIN">Main meter</option>
              <option value="SUBMETER">Submeter</option>
            </SelectInput>
          </Field>
          <Field label="Building" required error={fe.buildingId}>
            <SelectInput required {...form.bind('buildingId')}>
              <option value="">Select a building</option>
              {buildings.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.code})</option>)}
            </SelectInput>
          </Field>
          <Field label="Department" error={fe.departmentId}>
            <SelectInput {...form.bind('departmentId')}>
              <option value="">None</option>
              {deptOptions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </SelectInput>
          </Field>
          {isSub && (
            <Field label="Parent main meter" required error={fe.parentMeterId} hint={parentOptions.length === 0 ? 'No active main meter in this building yet.' : undefined}>
              <SelectInput required {...form.bind('parentMeterId')}>
                <option value="">Select a parent</option>
                {parentOptions.map((m) => <option key={m.id} value={m.id}>{m.name} · {m.meterIdentifier}</option>)}
              </SelectInput>
            </Field>
          )}
          <Field label="Installation date" error={fe.installationDate}><TextInput type="date" {...form.bind('installationDate')} /></Field>
          <Field label="Unit" error={fe.unit} hint={meter ? 'Cannot change once readings exist.' : 'Example: kWh'}><TextInput maxLength={12} {...form.bind('unit')} /></Field>
          <Field label="Meter multiplier" error={fe.multiplier} hint={meter ? 'Locked after the first reading to preserve historical calculations.' : 'Applied to every calculated consumption interval.'}><TextInput type="number" min="0.000001" max="1000000" step="0.000001" required {...form.bind('multiplier')} disabled={!!meter} /></Field>
        </FormGrid>
        <Field label="Notes" error={fe.notes}><TextArea {...form.bind('notes')} /></Field>
        <FormError error={save.error} />
      </form>
    </Modal>
  );
}
