import { useEffect, useState } from 'react';
import { Button } from './../../components/Button.jsx';
import { Field, FormError, SelectInput, TextInput } from './../../components/Form.jsx';
import { useAction, useFormState } from './../../lib/hooks.js';
import { Link, navigate } from './../../lib/router.jsx';
import { AuthLayout } from './AuthLayout.jsx';
import { useAuth } from './AuthContext.jsx';

const ORGANIZATION_TYPES = ['University', 'Hospital', 'Industrial Facility', 'Corporate Campus', 'Other'];
const NAME_CHARACTERS = /^[\p{L}\p{M} .'-]+$/u;
const HAS_LETTER = /\p{L}/u;

export function RegisterPage() {
  const auth = useAuth();
  const form = useFormState({ organizationName: '', organizationType: 'University', country: '', fullName: '', email: '', password: '' });
  const register = useAction(auth.register);
  const [validationErrors, setValidationErrors] = useState({});

  useEffect(() => {
    if (auth.status === 'authenticated') navigate('/', { replace: true });
  }, [auth.status]);

  async function submit(e) {
    e.preventDefault();
    const v = form.values;
    const errors = {};

    if (!HAS_LETTER.test(v.organizationName.trim())) {
      errors.organizationName = 'Organization name must contain at least one letter.';
    }
    if (!NAME_CHARACTERS.test(v.fullName.trim()) || !HAS_LETTER.test(v.fullName.trim())) {
      errors.fullName = 'Enter a valid name using letters, spaces, apostrophes, periods or hyphens.';
    }
    if (v.country.trim() && (!NAME_CHARACTERS.test(v.country.trim()) || !HAS_LETTER.test(v.country.trim()))) {
      errors.country = 'Enter a valid country name using letters only.';
    }

    setValidationErrors(errors);
    if (Object.keys(errors).length) return;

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
        <Field label="Organization name" required error={validationErrors.organizationName || fe.organizationName}>
          <TextInput autoFocus required placeholder="Green Valley University" {...form.bind('organizationName')} />
        </Field>
        <div className="form-grid">
          <Field label="Organization type" error={fe.organizationType}>
            <SelectInput {...form.bind('organizationType')}>
              {ORGANIZATION_TYPES.map((t) => <option key={t}>{t}</option>)}
            </SelectInput>
          </Field>
          <Field label="Country" error={validationErrors.country || fe.country}>
            <TextInput autoComplete="country-name" placeholder="Pakistan" {...form.bind('country')} />
          </Field>
        </div>
        <Field label="Your full name" required error={validationErrors.fullName || fe.fullName}>
          <TextInput autoComplete="name" required placeholder="Your name" {...form.bind('fullName')} />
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
