import type { ReactNode } from 'react';

export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="auth">
      <section className="auth__hero" aria-hidden="true">
        <div className="brand">Smart Energy</div>
        <h2>Know where every kilowatt-hour goes.</h2>
        <p>Buildings, meters and consumption for your whole organization in one place.</p>
      </section>
      <section className="auth__panel">
        <div className="auth__card">
          <div className="brand brand--small">Smart Energy</div>
          <h1>{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
          {children}
          {footer && <p className="auth__footer">{footer}</p>}
        </div>
      </section>
    </main>
  );
}
