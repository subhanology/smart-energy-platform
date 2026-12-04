import { useEffect } from 'react';
import { EmptyState, LoadingBlock } from '../components/Feedback';
import { useAuth } from '../features/auth/AuthContext';
import { can } from '../lib/permissions';
import { Link, navigate, useLocation } from '../lib/router';
import { AppShell } from './AppShell';
import { privateRoutes, publicRoutes } from './routes';

function RedirectToLogin({ from }: { from: string }) {
  useEffect(() => {
    navigate(from === '/' ? '/login' : `/login?next=${encodeURIComponent(from)}`, { replace: true });
  }, [from]);
  return null;
}

export function App() {
  const { status, user } = useAuth();
  const { pathname, query } = useLocation();
  const publicRoute = publicRoutes.find((r) => r.path === pathname);
  const privateRoute = privateRoutes.find((r) => r.path === pathname);

  useEffect(() => {
    const title = (publicRoute ?? privateRoute)?.title;
    document.title = title ? `${title} · Smart Energy` : 'Smart Energy';
  }, [publicRoute, privateRoute]);

  if (status === 'loading') return <div className="state state--page"><LoadingBlock label="Loading your workspace…" /></div>;

  if (publicRoute) return publicRoute.element;

  if (status === 'unauthenticated') return <RedirectToLogin from={pathname + (query.size ? `?${query.toString()}` : '')} />;

  if (!privateRoute) {
    return (
      <AppShell>
        <EmptyState title="Page not found" hint="The page you’re looking for doesn’t exist." action={<Link to="/" className="btn btn--primary btn--md">Go to dashboard</Link>} />
      </AppShell>
    );
  }
  if (privateRoute.permission && !can(user?.role, privateRoute.permission)) {
    return (
      <AppShell>
        <EmptyState title="You don’t have access to this page" hint="Contact your organization support if you need help." action={<Link to="/" className="btn btn--primary btn--md">Go to dashboard</Link>} />
      </AppShell>
    );
  }
  return <AppShell>{privateRoute.element}</AppShell>;
}
