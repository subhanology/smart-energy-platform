import { type ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi, type RegisterInput } from '../../api/auth.api';
import { refreshSession, setAccessToken, setSessionLostHandler } from '../../lib/http';
import { navigate } from '../../lib/router';
import type { OrganizationRef, Session, SessionUser } from '../../types/api';

type Status = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  status: Status;
  user: SessionUser | null;
  organization: OrganizationRef | null;
  login: (email: string, password: string) => Promise<void>;
  register: (input: Partial<RegisterInput>) => Promise<void>;
  logout: () => Promise<void>;
  setOrganizationName: (name: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface State { status: Status; user: SessionUser | null; organization: OrganizationRef | null }
const SIGNED_OUT: State = { status: 'unauthenticated', user: null, organization: null };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading', user: null, organization: null });

  const adopt = useCallback((s: Session) => {
    setAccessToken(s.accessToken);
    setState({ status: 'authenticated', user: s.user, organization: s.organization });
  }, []);

  // Restore the session on page load from the httpOnly refresh cookie.
  useEffect(() => {
    let cancelled = false;
    void refreshSession().then((s) => {
      if (cancelled) return;
      if (s) adopt(s);
      else setState(SIGNED_OUT);
    });
    return () => { cancelled = true; };
  }, [adopt]);

  // If a request discovers the session is gone for good, send the user to sign in again.
  useEffect(() => {
    setSessionLostHandler(() => {
      setState(SIGNED_OUT);
      navigate('/login?reason=expired', { replace: true });
    });
    return () => setSessionLostHandler(null);
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    ...state,
    login: async (email, password) => adopt(await authApi.login(email, password)),
    register: async (input) => adopt(await authApi.register(input)),
    logout: async () => {
      try { await authApi.logout(); } catch { /* signing out locally is what matters */ }
      setAccessToken(null);
      setState(SIGNED_OUT);
      navigate('/login', { replace: true });
    },
    setOrganizationName: (name) => setState((s) => (s.organization ? { ...s, organization: { ...s.organization, name } } : s)),
  }), [state, adopt]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** Only same-site paths are honoured, so a crafted ?next= link cannot bounce users to another site. */
export function safeRedirectTarget(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : '/';
}
