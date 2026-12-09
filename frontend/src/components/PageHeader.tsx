import type { ReactNode } from 'react';

export function PageHeader({ title, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
      </div>
      {actions && <div className="row">{actions}</div>}
    </header>
  );
}
