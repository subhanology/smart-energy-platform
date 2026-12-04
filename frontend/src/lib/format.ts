const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const dateOnly = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 });

export const formatDateTime = (iso: string | null | undefined): string => (iso ? dateTime.format(new Date(iso)) : '—');
export const formatDate = (iso: string | null | undefined): string => (iso ? dateOnly.format(new Date(iso)) : '—');
export const formatNumber = (v: string | number | null | undefined): string =>
  v === null || v === undefined || v === '' ? '—' : number.format(Number(v));

/** "UNDER_MAINTENANCE" -> "Under maintenance" */
export function humanize(value: string): string {
  const s = value.toLowerCase().replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Value for <input type="datetime-local"> in the user's own zone. */
export function toLocalInputValue(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Offset of the user's zone in minutes east of UTC (Pakistan = 300). */
export const localUtcOffsetMinutes = (): number => -new Date().getTimezoneOffset();
