import { useEffect } from 'react';
import { Button } from './../../components/Button.jsx';
import { Alert } from './../../components/Feedback.jsx';
import { Field, FormError, TextInput } from './../../components/Form.jsx';
import { useAction, useFormState } from './../../lib/hooks.js';
import { Link, navigate, useLocation } from './../../lib/router.jsx';
import { AuthLayout } from './AuthLayout.jsx';
import { safeRedirectTarget, useAuth } from './AuthContext.jsx';

export function LoginPage() {
  const auth = useAuth();
  const { query } = useLocation();
  const form = useFormState({ email: '', password: '' });
  const login = useAction(auth.login);
  const next = safeRedirectTarget(query.get('next'));

  useEffect(() => {
    if (auth.status === 'authenticated') navigate(next, { replace: true });
  }, [auth.status, next]);

  async function submit(e) {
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
