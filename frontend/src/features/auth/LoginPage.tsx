import { type FormEvent, useEffect } from 'react';
import { Button } from '../../components/Button';
import { Alert } from '../../components/Feedback';
import { Field, FormError, TextInput } from '../../components/Form';
import { useAction, useFormState } from '../../lib/hooks';
import { Link, navigate, useLocation } from '../../lib/router';
import { AuthLayout } from './AuthLayout';
import { safeRedirectTarget, useAuth } from './AuthContext';

export function LoginPage() {
  const auth = useAuth();
  const { query } = useLocation();
  const form = useFormState({ email: '', password: '' });
  const login = useAction(auth.login);
  const next = safeRedirectTarget(query.get('next'));

  useEffect(() => {
    if (auth.status === 'authenticated') navigate(next, { replace: true });
  }, [auth.status, next]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    await login.run(form.values.email.trim(), form.values.password);
  }

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Access your organization’s workspace."
      footer={<>New organization? <Link to="/register">Create a workspace</Link></>}
    >
      {query.get('reason') === 'expired' && <Alert tone="info">Your session has ended. Please sign in again.</Alert>}
      <form onSubmit={submit} className="stack" noValidate>
        <Field label="E-mail" error={login.fieldErrors.email}>
          <TextInput type="email" autoComplete="username" autoFocus required {...form.bind('email')} />
        </Field>
        <Field label="Password" error={login.fieldErrors.password}>
          <TextInput type="password" autoComplete="current-password" required {...form.bind('password')} />
        </Field>
        <FormError error={login.error} />
        <Button type="submit" loading={login.pending}>Sign in</Button>
        <p className="muted center"><Link to="/forgot-password">Forgot your password?</Link></p>
      </form>
    </AuthLayout>
  );
}
