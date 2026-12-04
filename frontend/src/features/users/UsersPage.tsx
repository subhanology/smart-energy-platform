import { type FormEvent, useState } from 'react';
import { structureApi } from '../../api/structure.api';
import { usersApi } from '../../api/users.api';
import { Button } from '../../components/Button';
import { DataTable } from '../../components/DataTable';
import { Badge, ErrorState, LoadingBlock } from '../../components/Feedback';
import { Field, FormError, FormGrid, SelectInput, TextInput } from '../../components/Form';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { useAction, useAsync, useFormState } from '../../lib/hooks';
import { formatDate } from '../../lib/format';
import type { AppUser, Department } from '../../types/api';
import { useAuth } from '../auth/AuthContext';

export function UsersPage() {
  const { user: me } = useAuth();
  const toast = useToast();
  const list = useAsync((s) => usersApi.list(s), []);
  const departments = useAsync((s) => structureApi.listDepartments(s), []);
  const [editing, setEditing] = useState<AppUser | 'new' | null>(null);
  const [toggling, setToggling] = useState<AppUser | null>(null);
  const toggle = useAction(usersApi.setActive);

  async function confirmToggle() {
    if (!toggling) return;
    const activate = toggling.status === 'INACTIVE';
    const result = await toggle.run(toggling.id, activate);
    if (result.ok) {
      toast.success(activate ? 'User reactivated.' : 'User deactivated and signed out.');
      setToggling(null);
      list.reload();
    }
  }

  return (
    <>
      <PageHeader title="Users" description="People who can sign in to your organization’s workspace." actions={<Button onClick={() => setEditing('new')}>Add user</Button>} />
      {list.loading && !list.data ? <LoadingBlock /> : list.error && !list.data ? <ErrorState error={list.error} onRetry={list.reload} /> : (
        <DataTable
          caption="Users"
          rows={list.data ?? []}
          rowKey={(u) => u.id}
          emptyTitle="No users"
          columns={[
            { header: 'Name', cell: (u) => <><strong>{u.fullName}</strong>{u.id === me?.id && <span className="muted small"> (you)</span>}<div className="muted small">{u.email}</div></> },
            { header: 'Department', cell: (u) => u.department?.name ?? '—' },
            { header: 'Added', cell: (u) => formatDate(u.createdAt) },
            { header: 'Status', cell: (u) => <Badge value={u.status} /> },
            {
              header: 'Actions',
              cell: (u) => (
                <div className="row">
                  <Button size="sm" variant="secondary" onClick={() => setEditing(u)}>Edit</Button>
                  {u.id !== me?.id && (
                    <Button size="sm" variant="ghost" onClick={() => { toggle.reset(); setToggling(u); }}>{u.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}</Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      )}

      {editing && (
        <UserFormModal
          user={editing === 'new' ? null : editing}
          departments={(departments.data ?? []).filter((d) => d.status === 'ACTIVE')}
          onClose={() => setEditing(null)}
          onSaved={(message) => { toast.success(message); setEditing(null); list.reload(); }}
        />
      )}
      {toggling && (
        <ConfirmDialog
          title={toggling.status === 'ACTIVE' ? 'Deactivate user?' : 'Reactivate user?'}
          message={toggling.status === 'ACTIVE' ? <>{toggling.fullName} will be signed out and unable to sign in until reactivated.</> : <>{toggling.fullName} will be able to sign in again.</>}
          confirmLabel={toggling.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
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

function UserFormModal({ user, departments, onClose, onSaved }: {
  user: AppUser | null; departments: Department[]; onClose: () => void; onSaved: (message: string) => void;
}) {
  const form = useFormState({
    fullName: user?.fullName ?? '',
    email: user?.email ?? '',
    contactDetails: user?.contactDetails ?? '',
    departmentId: user?.department?.id ?? '',
    temporaryPassword: '',
  });

  const save = useAction(async () => {
    const v = form.values;
    if (!user) {
      return usersApi.create({
        fullName: v.fullName.trim(),
        email: v.email.trim(),
        temporaryPassword: v.temporaryPassword,
        ...(v.contactDetails.trim() && { contactDetails: v.contactDetails.trim() }),
      });
    }
    const updated = await usersApi.update(user.id, {
      fullName: v.fullName.trim(),
      email: v.email.trim(),
      ...(v.contactDetails.trim() && { contactDetails: v.contactDetails.trim() }),
    });
    if (v.departmentId !== (user.department?.id ?? '')) await usersApi.assignDepartment(user.id, v.departmentId || null);
    return updated;
  });

  async function submit(e: FormEvent) {
    e.preventDefault();
    const result = await save.run();
    if (result.ok) onSaved(user ? 'User updated.' : 'User added. Share the temporary password with them securely.');
  }

  const fe = save.fieldErrors;
  return (
    <Modal
      title={user ? 'Edit user' : 'Add user'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.pending}>Cancel</Button>
          <Button type="submit" form="user-form" loading={save.pending}>{user ? 'Save changes' : 'Add user'}</Button>
        </>
      }
    >
      <form id="user-form" onSubmit={submit} className="stack" noValidate>
        <FormGrid>
          <Field label="Full name" required error={fe.fullName}><TextInput autoFocus required {...form.bind('fullName')} /></Field>
          <Field label="E-mail" required error={fe.email}><TextInput type="email" required {...form.bind('email')} /></Field>
          {user && (
            <Field label="Department" error={fe.departmentId}>
              <SelectInput {...form.bind('departmentId')}>
                <option value="">None</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </SelectInput>
            </Field>
          )}
          <Field label="Contact details" error={fe.contactDetails}><TextInput {...form.bind('contactDetails')} /></Field>
          {!user && (
            <Field label="Temporary password" required error={fe.temporaryPassword} hint="At least 12 characters with upper-case, lower-case, a number and a symbol.">
              <TextInput type="password" autoComplete="new-password" required {...form.bind('temporaryPassword')} />
            </Field>
          )}
        </FormGrid>
        <FormError error={save.error} />
      </form>
    </Modal>
  );
}
