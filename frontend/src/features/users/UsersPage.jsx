import { useState } from 'react';
import { usersApi } from '../../api/users.api';
import { Button } from './../../components/Button.jsx';
import { DataTable } from './../../components/DataTable.jsx';
import { Badge, ErrorState, LoadingBlock } from './../../components/Feedback.jsx';
import { Field, FormError, FormGrid, TextInput } from './../../components/Form.jsx';
import { ConfirmDialog, Modal } from './../../components/Modal.jsx';
import { PageHeader } from './../../components/PageHeader.jsx';
import { useToast } from './../../components/Toast.jsx';
import { useAction, useAsync, useFormState } from './../../lib/hooks.js';
import { formatDate } from './../../lib/format.js';
import { useAuth } from './../auth/AuthContext.jsx';

export function UsersPage() {
  const { user: me } = useAuth();
  const toast = useToast();
  const list = useAsync((s) => usersApi.list(s), []);
  const [editing, setEditing] = useState(null);
  const [toggling, setToggling] = useState(null);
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
      <PageHeader title="Users" description="Your organization workspace account." />
      {list.loading && !list.data ? <LoadingBlock /> : list.error && !list.data ? <ErrorState error={list.error} onRetry={list.reload} /> : (
        <DataTable
          caption="Users"
          rows={list.data ?? []}
          rowKey={(u) => u.id}
          emptyTitle="No users"
          columns={[
            { header: 'Name', cell: (u) => <><strong>{u.fullName}</strong>{u.id === me?.id && <span className="muted small"> (you)</span>}<div className="muted small">{u.email}</div></> },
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
          user={editing}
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

function UserFormModal({ user, onClose, onSaved }) {
  const form = useFormState({
    fullName: user.fullName ?? '',
    email: user.email ?? '',
    contactDetails: user.contactDetails ?? '',
  });

  const save = useAction(() => usersApi.update(user.id, {
    fullName: form.values.fullName.trim(),
    email: form.values.email.trim(),
    ...(form.values.contactDetails.trim() && { contactDetails: form.values.contactDetails.trim() }),
  }));

  async function submit(e) {
    e.preventDefault();
    const result = await save.run();
    if (result.ok) onSaved('User updated.');
  }

  const fe = save.fieldErrors;
  return (
    <Modal
      title="Edit user"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.pending}>Cancel</Button>
          <Button type="submit" form="user-form" loading={save.pending}>Save changes</Button>
        </>
      }
    >
      <form id="user-form" onSubmit={submit} className="stack" noValidate>
        <FormGrid>
          <Field label="Full name" required error={fe.fullName}><TextInput autoFocus required {...form.bind('fullName')} /></Field>
          <Field label="E-mail" required error={fe.email}><TextInput type="email" required {...form.bind('email')} /></Field>
          <Field label="Contact details" error={fe.contactDetails}><TextInput {...form.bind('contactDetails')} /></Field>
        </FormGrid>
        <FormError error={save.error} />
      </form>
    </Modal>
  );
}
