import { useState } from 'react';
import { authApi } from '../../api/auth.api';
import { Button } from './../../components/Button.jsx';
import { Alert } from './../../components/Feedback.jsx';
import { Field, FormError, TextInput } from './../../components/Form.jsx';
import { useAction, useFormState } from './../../lib/hooks.js';
import { Link } from './../../lib/router.jsx';
import { AuthLayout } from './AuthLayout.jsx';

export function ForgotPasswordPage() {
  const form = useFormState({ email: '' });
  const [sent, setSent] = useState(false);
  const forgot = useAction(authApi.forgotPassword);

  async function submit(e) {
    e.preventDefault();
    const result = await forgot.run(form.values.email.trim());
    if (result.ok) setSent(true);
  }

  return (
    <AuthLayout title="Reset your password" subtitle="We’ll e-mail you a link if the address belongs to an account." footer={<Link to="/login">Back to sign in</Link>}>
      {sent ? (
        <Alert tone="success">If an account exists for that e-mail, a reset link is on its way. It expires shortly, so use it soon.</Alert>
      ) : (
        <form onSubmit={submit} className="stack" noValidate>
          <Field label="E-mail" error={forgot.fieldErrors.email}>
            <TextInput type="email" autoComplete="username" autoFocus required {...form.bind('email')} />
          </Field>
          <FormError error={forgot.error} />
          <Button type="submit" loading={forgot.pending}>Send reset link</Button>
        </form>
      )}
    </AuthLayout>
  );
}
