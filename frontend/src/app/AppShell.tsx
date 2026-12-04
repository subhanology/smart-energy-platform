import { type ReactNode, useEffect, useState } from 'react';
import { Button } from '../components/Button';
import { useAuth } from '../features/auth/AuthContext';
import { humanize } from '../lib/format';
import { can } from '../lib/permissions';
import { Link, useLocation } from '../lib/router';
import { privateRoutes } from './routes';

const GROUPS = ['Overview', 'Organization', 'Energy', 'Finance'] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { user, organization, logout } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const visible = privateRoutes.filter((r) => r.group && (!r.permission || can(user?.role, r.permission)));

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'is-open' : ''}`} aria-label="Main navigation">
        <div className="brand">Smart Energy</div>
        <nav>
          {GROUPS.map((group) => {
            const items = visible.filter((r) => r.group === group);
            if (items.length === 0) return null;
            return (
              <div key={group} className="nav-group">
                <p className="nav-group__title">{group}</p>
                {items.map((r) => (
                  <Link key={r.path} to={r.path} className={`nav-link ${pathname === r.path ? 'is-active' : ''}`} aria-current={pathname === r.path ? 'page' : undefined}>
                    {r.title}
                  </Link>
                ))}
              </div>
            );
          })}
        </nav>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} aria-hidden="true" />}

      <div className="shell__main">
        <header className="topbar">
          <button type="button" className="icon-btn menu-btn" aria-label="Open navigation" aria-expanded={open} onClick={() => setOpen((o) => !o)}>☰</button>
          <span className="topbar__org">{organization?.name}</span>
          <div className="topbar__user">
            <div className="topbar__who">
              <strong>{user?.fullName}</strong>
              <span className="muted small">{user ? humanize(user.role) : ''}</span>
            </div>
            <Button variant="secondary" size="sm" loading={signingOut} onClick={async () => { setSigningOut(true); await logout(); }}>Sign out</Button>
          </div>
        </header>
        <main className="content" id="content">{children}</main>
      </div>
    </div>
  );
}
