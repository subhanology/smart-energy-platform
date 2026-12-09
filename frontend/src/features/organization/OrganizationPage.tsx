import { type FormEvent, useState } from 'react';
import { organizationApi } from '../../api/organization.api';
import { Button } from '../../components/Button';
import { ErrorState, LoadingBlock } from '../../components/Feedback';
import { Field, FormError, FormGrid, SelectInput, TextInput } from '../../components/Form';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { useAction, useAsync, useFormState } from '../../lib/hooks';
import { can } from '../../lib/permissions';
import type { Organization } from '../../types/api';
import { useAuth } from '../auth/AuthContext';
import { validateOrganizationForm } from '../../lib/module2-validation';

const TYPES = ['University', 'Hospital', 'Industrial Facility', 'Corporate Campus', 'Other'];

export function OrganizationPage() {
  const org = useAsync((s) => organizationApi.get(s), []);
  if (org.loading && !org.data) return <LoadingBlock />;
  if (!org.data) return <ErrorState error={org.error} onRetry={org.reload} />;
  return <OrganizationForm organization={org.data} onSaved={org.reload} />;
}

function OrganizationForm({ organization, onSaved }: { organization: Organization; onSaved: () => void }) {
  const auth = useAuth();
  const toast = useToast();
  const editable = can(auth.user?.role, 'organization.edit');
  const form = useFormState({
    name: organization.name,
    organizationType: organization.organizationType ?? 'Other',
    address: organization.address ?? '',
    city: organization.city ?? '',
    country: organization.country ?? '',
    contactEmail: organization.contactEmail ?? '',
    phone: organization.phone ?? '',
  });
  const save = useAction(organizationApi.update);
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errors = validateOrganizationForm(form.values);
    setClientErrors(errors);
    if (Object.keys(errors).length) return;
    const v = form.values;
    const result = await save.run({
      name: v.name.trim(),
      organizationType: v.organizationType,
      ...(v.address.trim() && { address: v.address.trim() }),
      ...(v.city.trim() && { city: v.city.trim() }),
      ...(v.country.trim() && { country: v.country.trim() }),
      ...(v.contactEmail.trim() && { contactEmail: v.contactEmail.trim() }),
      ...(v.phone.trim() && { phone: v.phone.trim() }),
    });
    if (result.ok) {
      auth.setOrganizationName(result.data.name);
      toast.success('Organization details saved.');
      onSaved();
    }
  }

  const fe = { ...save.fieldErrors, ...clientErrors };
  return (
    <>
      <PageHeader title="Organization" description={editable ? 'Your organization’s profile.' : 'Manage your organization’s profile.'} />
      <form onSubmit={submit} className="card stack" noValidate>
        <FormGrid>
          <Field label="Organization name" required error={fe.name}><TextInput required disabled={!editable} {...form.bind('name')} /></Field>
          <Field label="Type" error={fe.organizationType}>
            <SelectInput disabled={!editable} {...form.bind('organizationType')}>{TYPES.map((t) => <option key={t}>{t}</option>)}</SelectInput>
          </Field>
          <Field label="Address" error={fe.address}><TextInput disabled={!editable} {...form.bind('address')} /></Field>
          <Field label="City" error={fe.city}><TextInput disabled={!editable} {...form.bind('city')} /></Field>
          <Field label="Country" error={fe.country}><TextInput disabled={!editable} {...form.bind('country')} /></Field>
          <Field label="Contact e-mail" error={fe.contactEmail}><TextInput type="email" disabled={!editable} {...form.bind('contactEmail')} /></Field>
          <Field label="Phone" error={fe.phone}><TextInput type="tel" disabled={!editable} {...form.bind('phone')} /></Field>
        </FormGrid>
        <FormError error={save.error} />
        {editable && <div className="row"><Button type="submit" loading={save.pending}>Save changes</Button></div>}
      </form>
    </>
  );
}
