import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { alertsApi } from '../api/alerts.api.js';
import { Icon } from '../components/Icon.jsx';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { useAsync } from '../lib/hooks.js';
import { humanize } from '../lib/format.js';
import { can } from '../lib/permissions.js';
import { Link, useLocation } from '../lib/router.jsx';
import { privateRoutes } from './routes.jsx';

const GROUPS = ['Overview', 'Organization', 'Energy', 'Insights', 'Finance'];

/** One icon per existing route; purely presentational. */
const ROUTE_ICONS = {
  '/': 'dashboard',
  '/organization': 'organization',
  '/buildings': 'building',
  '/departments': 'departments',
  '/users': 'users',
  '/meters': 'meter',
  '/readings': 'readings',
  '/consumption': 'monitoring',
  '/ai-insights': 'ai',
  '/alerts': 'alerts',
  '/analytics': 'analytics',
  '/efficiency-reports': 'efficiency',
  '/billing': 'billing',
  '/budgets': 'budget',
};

/**
 * Below this width the sidebar is an off-canvas drawer opened from the top bar.
 * Keep in sync with the `max-width: 900px` breakpoint in styles/layout.css.
 */
const DRAWER_QUERY = '(max-width: 900px)';
function useMediaQuery(query) {
  return useSyncExternalStore(
    (notify) => {
      const mq = window.matchMedia(query);
      mq.addEventListener('change', notify);
      return () => mq.removeEventListener('change', notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

const COLLAPSE_KEY = 'se.sidebar.collapsed';
const readCollapsed = () => {
  try { return window.localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; }
};
const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';

export function AppShell({ children }) {
  const { user, organization, logout } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef(null);
  const menuBtnRef = useRef(null);
  const closeBtnRef = useRef(null);
  const isDrawer = useMediaQuery(DRAWER_QUERY);
  // The icon-only rail is a desktop preference; the drawer always shows full labels.
  const railCollapsed = collapsed && !isDrawer;

  // Existing /notifications endpoint (same one the dashboard uses); refreshed when the page changes.
  const notifications = useAsync((signal) => alertsApi.notifications(signal), [pathname]);
  const unread = (notifications.data ?? []).filter((n) => !n.readAt).length;

  useEffect(() => { setOpen(false); setMenuOpen(false); }, [pathname]);
  useEffect(() => { if (!isDrawer) setOpen(false); }, [isDrawer]);

  // Drawer behaviour: Escape closes, page behind does not scroll, focus moves in and returns to the trigger.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (!(open && isDrawer)) {
      if (wasOpen.current) menuBtnRef.current?.focus();
      wasOpen.current = false;
      return undefined;
    }
    wasOpen.current = true;
    closeBtnRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, isDrawer]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDown = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [menuOpen]);

  function toggleCollapsed() {
    setCollapsed((c) => {
      const next = !c;
      try { window.localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0'); } catch { /* preference is optional */ }
      return next;
    });
  }

  const visible = privateRoutes.filter((r) => r.group && (!r.permission || can(user?.role, r.permission)));
  const current = privateRoutes.find((r) => r.path === pathname);
  const crumbs = current
    ? (current.path === '/' ? [{ label: 'Dashboard' }] : [{ label: current.group }, { label: current.title }])
    : [{ label: 'Page not found' }];

  return (
    <div className={`shell ${railCollapsed ? 'is-collapsed' : ''}`}>
      <aside className={`sidebar ${open ? 'is-open' : ''}`} id="app-sidebar" aria-label="Main navigation" inert={isDrawer && !open}>
        <div className="brand">
          <span className="brand__mark"><Icon name="bolt" size={18} /></span>
          <span className="brand__name">Smart Energy</span>
          <button ref={closeBtnRef} type="button" className="icon-btn sidebar__close" aria-label="Close navigation" onClick={() => setOpen(false)}>
            <Icon name="close" size={20} />
          </button>
        </div>
        <nav className="sidebar__nav">
          {GROUPS.map((group) => {
            const items = visible.filter((r) => r.group === group);
            if (items.length === 0) return null;
            return (
              <div className="nav-group" key={group}>
                <p className="nav-group__title">{group}</p>
                {items.map((r) => {
                  const active = pathname === r.path;
                  return (
                    <Link key={r.path} to={r.path} title={railCollapsed ? r.title : undefined} className={`nav-link ${active ? 'is-active' : ''}`} aria-current={active ? 'page' : undefined}>
                      <Icon name={ROUTE_ICONS[r.path] ?? 'bolt'} />
                      <span className="nav-link__label">{r.title}</span>
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>
        <button type="button" className="sidebar__collapse" onClick={toggleCollapsed} aria-pressed={collapsed} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          <Icon name="panel" />
          <span className="nav-link__label">{collapsed ? 'Expand' : 'Collapse'}</span>
        </button>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} aria-hidden="true" />}

      <div className="shell__main">
        <header className="topbar">
          <button ref={menuBtnRef} type="button" className="icon-btn menu-btn" aria-label="Open navigation" aria-expanded={open} aria-controls="app-sidebar" onClick={() => setOpen((o) => !o)}>
            <Icon name="menu" size={20} />
          </button>
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            {crumbs.map((c, i) => (
              <span key={`${i}-${c.label}`} className="breadcrumbs__item">
                {i > 0 && <Icon name="chevronRight" size={14} className="breadcrumbs__sep" />}
                {i === crumbs.length - 1 ? <strong aria-current="page">{c.label}</strong> : <span>{c.label}</span>}
              </span>
            ))}
          </nav>
          <span className="topbar__org">{organization?.name}</span>
          <Link to="/alerts" className="icon-btn bell" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} title="Notifications">
            <Icon name="alerts" size={19} />
            {unread > 0 && <span className="bell__badge">{unread > 99 ? '99+' : unread}</span>}
          </Link>
          <div className="user-menu" ref={menuRef}>
            <button type="button" className="user-menu__trigger" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
              <span className="avatar" aria-hidden="true">{initials(user?.fullName)}</span>
              <span className="topbar__who">
                <strong>{user?.fullName}</strong>
                <span className="muted small">{user ? humanize(user.role) : ''}</span>
              </span>
              <Icon name="chevronDown" size={16} className="user-menu__caret" />
            </button>
            {menuOpen && (
              <div className="user-menu__panel" role="menu">
                <div className="user-menu__head">
                  <strong>{user?.fullName}</strong>
                  <span className="muted small">{user?.email}</span>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  className="user-menu__item"
                  disabled={signingOut}
                  onClick={async () => { setSigningOut(true); await logout(); }}
                >
                  <Icon name="logout" size={16} />
                  {signingOut ? 'Signing out…' : 'Sign out'}
                </button>
              </div>
            )}
          </div>
        </header>
        <main className="content" id="content">{children}</main>
      </div>
    </div>
  );
}
