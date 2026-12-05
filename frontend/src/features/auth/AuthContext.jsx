import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../../api/auth.api';
import { refreshSession, setAccessToken, setSessionLostHandler } from '../../lib/http';
import { navigate } from '../../lib/router';

const AuthContext = createContext(null);
const SIGNED_OUT = { status: 'unauthenticated', user: null, organization: null };

export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null, organization: null });

  const adopt = useCallback((session) => {
    setAccessToken(session.accessToken);
    setState({ status: 'authenticated', user: session.user, organization: session.organization });
  }, []);

  useEffect(() => {
    let cancelled = false;
    void refreshSession().then((session) => {
      if (cancelled) return;
      if (session) adopt(session);
      else setState(SIGNED_OUT);
    });
    return () => { cancelled = true; };
  }, [adopt]);

  useEffect(() => {
    setSessionLostHandler(() => {
      setState(SIGNED_OUT);
      navigate('/login?reason=expired', { replace: true });
    });
    return () => setSessionLostHandler(null);
  }, []);

  const value = useMemo(() => ({
    ...state,
    login: async (email, password) => adopt(await authApi.login(email, password)),
    register: async (input) => adopt(await authApi.register(input)),
    logout: async () => {
      try { await authApi.logout(); } catch { /* signing out locally is what matters */ }
      setAccessToken(null);
      setState(SIGNED_OUT);
      navigate('/login', { replace: true });
    },
    setOrganizationName: (name) => setState((current) => (
      current.organization
        ? { ...current, organization: { ...current.organization, name } }
        : current
    )),
  }), [state, adopt]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}

/** Only same-site paths are honoured, so a crafted ?next= link cannot bounce users to another site. */
export function safeRedirectTarget(next) {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : '/';
}
