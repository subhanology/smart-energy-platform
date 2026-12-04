import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import type { ApiError } from '../lib/errors';

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}

/** Wraps a control with its label, hint and inline error. The label element makes the association implicit. */
export function Field({ label, error, hint, required, children, className = '' }: FieldProps) {
  return (
    <label className={`field ${error ? 'field--invalid' : ''} ${className}`.trim()}>
      <span className="field__label">
        {label}
        {required && <span aria-hidden="true" className="field__required"> *</span>}
      </span>
      {children}
      {hint && !error && <span className="field__hint">{hint}</span>}
      {error && <span className="field__error" role="alert">{error}</span>}
    </label>
  );
}

export const TextInput = (props: InputHTMLAttributes<HTMLInputElement>) => <input className="input" {...props} />;
export const SelectInput = ({ children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) => (
  <select className="input" {...props}>{children}</select>
);
export const TextArea = (props: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea className="input" rows={3} {...props} />;

/** Form-level error that is not tied to one field (e.g. a rule violation or server problem). */
export function FormError({ error }: { error: ApiError | null }) {
  if (!error) return null;
  // When every problem was attached to a field, the summary line is enough.
  return <div className="alert alert--error" role="alert">{error.message}</div>;
}

export function FormGrid({ children }: { children: ReactNode }) {
  return <div className="form-grid">{children}</div>;
}
