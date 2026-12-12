import { useState } from 'react';
import { authApi } from '../../api/auth.api';
import { Button } from './../../components/Button.jsx';
import { Alert } from './../../components/Feedback.jsx';
import { Field, FormError, TextInput } from './../../components/Form.jsx';
import { useAction, useFormState } from './../../lib/hooks.js';
import { Link, useLocation } from './../../lib/router.jsx';
import { AuthLayout } from './AuthLayout.jsx';

export function ResetPasswordPage() {
  const token = useLocation().query.get('token');
  const form = useFormState({ password: '', confirm: '' });
  const [mismatch, setMismatch] = useState(false);
  const [done, setDone] = useState(false);
  const reset = useAction(authApi.resetPassword);

  async function submit(e) {
    e.preventDefault();
    if (!token) return;
    if (form.values.password !== form.values.confirm) return setMismatch(true);
    setMismatch(false);
    const result = await reset.run(token, form.values.password);
    if (result.ok) setDone(true);
  }

  return (
    <AuthLayout title="Choose a new password" footer={<Link to="/login">Back to sign in</Link>}>
      {!token ? (
        <Alert tone="error">This reset link is not valid. Please request a new one.</Alert>
      ) : done ? (
        <Alert tone="success">Your password has been reset. You can now <Link to="/login">sign in</Link>.</Alert>
      ) : (
        <form onSubmit={submit} className="stack" noValidate>
          <Field label="New password" error={reset.fieldErrors.newPassword} hint="At least 12 characters with upper-case, lower-case, a number and a symbol.">
            <TextInput type="password" autoComplete="new-password" autoFocus required {...form.bind('password')} />
          </Field>
          <Field label="Confirm new password" error={mismatch ? 'The passwords do not match.' : undefined}>
            <TextInput type="password" autoComplete="new-password" required {...form.bind('confirm')} />
          </Field>
          <FormError error={reset.error} />
          <Button type="submit" loading={reset.pending}>Reset password</Button>
        </form>
      )}
    </AuthLayout>
  );
}
