import type { ReactNode } from 'react';
import { type ApiError, getErrorMessage } from '../lib/errors';
import { humanize } from '../lib/format';
import { Button } from './Button';

export function Alert({ tone = 'info', children }: { tone?: 'info' | 'success' | 'warning' | 'error'; children: ReactNode }) {
  return <div className={`alert alert--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>{children}</div>;
}

export const Spinner = () => <span className="spinner" role="status" aria-label="Loading" />;

export function LoadingBlock({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="state" role="status">
      <Spinner />
      <p className="muted">{label}</p>
    </div>
  );
}

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="state">
      <p className="state__title">{title}</p>
      {hint && <p className="muted">{hint}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: ApiError | unknown; onRetry?: () => void }) {
  return (
    <div className="state" role="alert">
      <p className="state__title">We couldn’t load this</p>
      <p className="muted">{getErrorMessage(error)}</p>
      {onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

const TONES: Record<string, string> = {
  ACTIVE: 'green', VALID: 'green',
  UNDER_MAINTENANCE: 'amber', NEEDS_REVIEW: 'amber',
  INACTIVE: 'gray', MAIN: 'gray', SUBMETER: 'gray',
  REJECTED: 'red',
};

export function Badge({ value, label }: { value: string; label?: string }) {
  return <span className={`badge badge--${TONES[value] ?? 'gray'}`}>{label ?? humanize(value)}</span>;
}
