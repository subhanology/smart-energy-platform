import { BadRequestException } from '@nestjs/common';
import * as XLSX from 'xlsx';

export const MAX_IMPORT_ROWS = 5000;
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export interface UploadedFileLike {
  originalname: string;
  buffer: Buffer;
  size: number;
}

export interface ParsedRow {
  /** 1-based spreadsheet row number (header = row 1) so users can find it in their file. */
  row: number;
  meterIdentifier: string;
  readingAt: Date | null;
  /** null = missing or not a valid number. */
  readingValue: number | null;
  notes: string;
  dateError?: string;
}

const normalize = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, '');
const ID_HEADERS = ['meteridentifier', 'meterid', 'meter', 'metercode'];
const DATE_HEADERS = ['readingat', 'readingdate', 'date', 'timestamp', 'datetime'];
const NOTE_HEADERS = ['notes', 'note', 'remarks'];
const isValueHeader = (h: string) => ['readingvalue', 'reading', 'value', 'cumulativereading'].includes(h) || h.startsWith('readingvalue');

export const EXPECTED_COLUMNS_HELP =
  'Expected columns: "Meter ID", "Reading date" and "Reading value" (optional "Notes").';

/** Verifies the bytes really look like the claimed file type; the extension alone proves nothing. */
function assertFileSignature(ext: string, buf: Buffer): void {
  const bad = () => new BadRequestException('The file content does not match its type. Upload a genuine CSV or Excel file.');
  if (buf.length === 0) throw new BadRequestException('The file is empty.');
  if (ext === 'xlsx' && !(buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04)) throw bad();
  if (ext === 'xls' && !(buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0)) throw bad();
  if (ext === 'csv' && buf.subarray(0, 4096).includes(0)) throw bad();
}

export function parseValue(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  let s = v.trim().replace(/\s+/g, '');
  if (s === '') return null;
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}

const ISO = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i;

function utcFromParts(y: number, mo: number, d: number, h = 0, mi = 0, s = 0): Date | null {
  const date = new Date(Date.UTC(y, mo - 1, d, h, mi, s));
  const ok =
    date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d &&
    date.getUTCHours() === h && date.getUTCMinutes() === mi;
  return ok ? date : null;
}

/**
 * Accepts Excel date cells (serial numbers) and ISO-style text (YYYY-MM-DD[ HH:mm[:ss]][Z|+hh:mm]).
 * Anything without an explicit zone is read in the uploader's local zone (`utcOffsetMinutes`,
 * supplied by the browser) so "08:00" in the sheet means 08:00 where the meter is.
 * Day-first/month-first dates like 03/04/2026 are rejected on purpose: they are ambiguous.
 */
export function parseTimestamp(v: unknown, utcOffsetMinutes: number): { value: Date | null; error?: string } {
  const invalid = { value: null, error: 'Use a date like 2026-01-31 or 2026-01-31 08:00.' };

  if (typeof v === 'number') {
    const p = XLSX.SSF.parse_date_code(v);
    if (!p) return invalid;
    const wall = utcFromParts(p.y, p.m, p.d, p.H, p.M, Math.round(p.S));
    return wall ? { value: new Date(wall.getTime() - utcOffsetMinutes * 60_000) } : invalid;
  }
  if (typeof v !== 'string') return invalid;

  const m = ISO.exec(v.trim());
  if (!m) return invalid;
  const [, y, mo, d, h = '0', mi = '0', s = '0', zone] = m;
  const wall = utcFromParts(+y, +mo, +d, +h, +mi, +s);
  if (!wall) return invalid;

  if (!zone) return { value: new Date(wall.getTime() - utcOffsetMinutes * 60_000) };
  if (zone.toUpperCase() === 'Z') return { value: wall };
  const sign = zone[0] === '-' ? -1 : 1;
  const digits = zone.slice(1).replace(':', '');
  const offset = sign * (Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2)));
  return { value: new Date(wall.getTime() - offset * 60_000) };
}

export function parseUpload(file: UploadedFileLike, utcOffsetMinutes = 0): ParsedRow[] {
  const ext = file.originalname.toLowerCase().split('.').pop() ?? '';
  if (!['csv', 'xlsx', 'xls'].includes(ext)) throw new BadRequestException('Only CSV, XLSX and XLS files are supported.');
  assertFileSignature(ext, file.buffer);

  let records: Record<string, unknown>[];
  try {
    // raw + no date conversion: we interpret dates ourselves so results never depend on the server's time zone.
    const book = XLSX.read(file.buffer, { type: 'buffer', cellDates: false, raw: true });
    const sheet = book.Sheets[book.SheetNames[0]];
    if (!sheet) throw new Error('no sheet');
    records = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: true });
  } catch {
    throw new BadRequestException('We could not read that file. Check that it is a valid CSV or Excel file.');
  }
  if (records.length === 0) throw new BadRequestException(`The file has no data rows. ${EXPECTED_COLUMNS_HELP}`);
  if (records.length > MAX_IMPORT_ROWS) {
    throw new BadRequestException(`Files are limited to ${MAX_IMPORT_ROWS.toLocaleString('en-US')} rows. Split the file and import it in parts.`);
  }

  const headers = Object.keys(records[0]);
  const find = (match: (h: string) => boolean) => headers.find((h) => match(normalize(h)));
  const idKey = find((h) => ID_HEADERS.includes(h));
  const dateKey = find((h) => DATE_HEADERS.includes(h));
  const valueKey = find(isValueHeader);
  const noteKey = find((h) => NOTE_HEADERS.includes(h));
  if (!idKey || !dateKey || !valueKey) {
    throw new BadRequestException(`We could not find all required columns. ${EXPECTED_COLUMNS_HELP}`);
  }

  return records.map((r, i) => {
    const ts = parseTimestamp(r[dateKey], utcOffsetMinutes);
    return {
      row: i + 2,
      meterIdentifier: String(r[idKey] ?? '').trim(),
      readingAt: ts.value,
      dateError: ts.error,
      readingValue: parseValue(r[valueKey]),
      notes: noteKey ? String(r[noteKey] ?? '').trim().slice(0, 500) : '',
    };
  });
}
