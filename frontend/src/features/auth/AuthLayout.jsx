import { Icon } from '../../components/Icon.jsx';

export function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <main className="auth">
      <section className="auth__hero" aria-hidden="true">
        <div className="brand">
          <span className="brand__mark"><Icon name="bolt" size={18} /></span>
          <span className="brand__name">Smart Energy</span>
        </div>
        <h2>Know where every kilowatt-hour goes.</h2>
        <p>Buildings, meters and consumption for your whole organization in one place.</p>
        <ul className="auth__points">
          <li><Icon name="monitoring" size={18} /> Consumption monitoring and benchmarks</li>
          <li><Icon name="billing" size={18} /> Utility billing and department budgets</li>
          <li><Icon name="alerts" size={18} /> Thresholds, alerts and efficiency reports</li>
        </ul>
      </section>
      <section className="auth__panel">
        <div className="auth__card">
          <div className="brand brand--small">
            <span className="brand__mark"><Icon name="bolt" size={18} /></span>
            <span className="brand__name">Smart Energy</span>
          </div>
          <h1>{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
          {children}
          {footer && <p className="auth__footer">{footer}</p>}
        </div>
      </section>
    </main>
  );
}
