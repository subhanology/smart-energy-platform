import { type FormEvent, useEffect } from 'react';
import { Button } from '../../components/Button';
import { Field, FormError, SelectInput, TextInput } from '../../components/Form';
import { useAction, useFormState } from '../../lib/hooks';
import { Link, navigate } from '../../lib/router';
import { AuthLayout } from './AuthLayout';
import { useAuth } from './AuthContext';

const ORGANIZATION_TYPES = ['University', 'Hospital', 'Industrial Facility', 'Corporate Campus', 'Other'];

export function RegisterPage() {
  const auth = useAuth();
  const form = useFormState({ organizationName: '', organizationType: 'University', country: '', fullName: '', email: '', password: '' });
  const register = useAction(auth.register);

  useEffect(() => {
    if (auth.status === 'authenticated') navigate('/', { replace: true });
  }, [auth.status]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const v = form.values;
    await register.run({
      organizationName: v.organizationName.trim(),
      organizationType: v.organizationType,
      ...(v.country.trim() && { country: v.country.trim() }),
      fullName: v.fullName.trim(),
      email: v.email.trim(),
      password: v.password,
    });
  }

  const fe = register.fieldErrors;
  return (
    <AuthLayout
      title="Create your workspace"
      subtitle="Your organization workspace will be created with your account as its first user."
      footer={<>Already registered? <Link to="/login">Sign in</Link></>}
    >
      <form onSubmit={submit} className="stack" noValidate>
        <Field label="Organization name" required error={fe.organizationName}>
          <TextInput autoFocus required placeholder="Green Valley University" {...form.bind('organizationName')} />
        </Field>
        <div className="form-grid">
          <Field label="Organization type" error={fe.organizationType}>
            <SelectInput {...form.bind('organizationType')}>
              {ORGANIZATION_TYPES.map((t) => <option key={t}>{t}</option>)}
            </SelectInput>
          </Field>
          <Field label="Country" error={fe.country}>
            <TextInput autoComplete="country-name" {...form.bind('country')} />
          </Field>
        </div>
        <Field label="Your full name" required error={fe.fullName}>
          <TextInput autoComplete="name" required {...form.bind('fullName')} />
        </Field>
        <Field label="E-mail" required error={fe.email}>
          <TextInput type="email" autoComplete="username" required {...form.bind('email')} />
        </Field>
        <Field label="Password" required error={fe.password} hint="At least 12 characters with upper-case, lower-case, a number and a symbol.">
          <TextInput type="password" autoComplete="new-password" required {...form.bind('password')} />
        </Field>
        <FormError error={register.error} />
        <Button type="submit" loading={register.pending}>Create workspace</Button>
      </form>
    </AuthLayout>
  );
}
