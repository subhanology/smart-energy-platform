import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as XLSX from 'xlsx';
import { parseTimestamp, parseUpload, parseValue } from '../src/readings/import-parser';

test('parseValue: numbers, thousands separators, blanks and junk', () => {
  assert.equal(parseValue('1,234.5'), 1234.5);
  assert.equal(parseValue(' 12 '), 12);
  assert.equal(parseValue(''), null);
  assert.equal(parseValue('abc'), null);
  assert.equal(parseValue('-5'), null);
  assert.equal(parseValue(42), 42);
});

test('parseTimestamp: ISO with zone is absolute; without zone uses the uploader offset', () => {
  assert.equal(parseTimestamp('2026-01-15T08:00:00Z', 300).value!.toISOString(), '2026-01-15T08:00:00.000Z');
  assert.equal(parseTimestamp('2026-01-15 08:00', 300).value!.toISOString(), '2026-01-15T03:00:00.000Z'); // 08:00 in UTC+5
  assert.equal(parseTimestamp('2026-01-15', 300).value!.toISOString(), '2026-01-14T19:00:00.000Z');
  assert.equal(parseTimestamp('2026-01-15T08:00:00+05:00', 0).value!.toISOString(), '2026-01-15T03:00:00.000Z');
});

test('parseTimestamp: ambiguous and impossible dates are rejected', () => {
  assert.equal(parseTimestamp('03/04/2026', 0).value, null);
  assert.equal(parseTimestamp('2026-02-31', 0).value, null);
  assert.equal(parseTimestamp('', 0).value, null);
});

test('parseUpload gives the same result regardless of the server time zone', () => {
  const csv = 'Meter ID,Reading date,Reading value\nMTR-1,2026-01-15 08:00,10\n';
  const original = process.env.TZ;
  const results = ['UTC', 'Asia/Karachi', 'America/Los_Angeles'].map((tz) => {
    process.env.TZ = tz;
    return parseUpload({ originalname: 'a.csv', buffer: Buffer.from(csv), size: csv.length }, 300)[0].readingAt!.toISOString();
  });
  process.env.TZ = original;
  assert.deepEqual(new Set(results).size, 1);
  assert.equal(results[0], '2026-01-15T03:00:00.000Z');
});

test('parseUpload reads real XLSX files, including Excel date cells', () => {
  const ws = XLSX.utils.aoa_to_sheet([['Meter ID', 'Reading date', 'Reading value (kWh)'], ['MTR-1', new Date(Date.UTC(2026, 0, 15, 8, 0)), 12345.5]], { cellDates: true });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'S');
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  const [r] = parseUpload({ originalname: 'a.xlsx', buffer, size: buffer.length }, 0);
  assert.equal(r.meterIdentifier, 'MTR-1');
  assert.equal(r.readingValue, 12345.5);
  assert.equal(r.readingAt!.toISOString(), '2026-01-15T08:00:00.000Z');
});

test('parseUpload rejects wrong types, fake files, missing columns, empty and oversized files', () => {
  const f = (name: string, content: string | Buffer) => ({ originalname: name, buffer: Buffer.from(content), size: 1 });
  assert.throws(() => parseUpload(f('a.txt', 'x')), /Only CSV/);
  assert.throws(() => parseUpload(f('a.xlsx', 'not really a zip')), /does not match/);
  assert.throws(() => parseUpload(f('a.csv', Buffer.from([0x50, 0x00, 0x01]))), /does not match/);
  assert.throws(() => parseUpload(f('a.csv', 'foo,bar\n1,2')), /required columns/);
  assert.throws(() => parseUpload(f('a.csv', 'Meter ID,Reading date,Reading value\n')), /no data rows/);
  const many = ['Meter ID,Reading date,Reading value', ...Array.from({ length: 5001 }, () => 'M,2026-01-01,1')].join('\n');
  assert.throws(() => parseUpload(f('a.csv', many)), /limited to/);
});
