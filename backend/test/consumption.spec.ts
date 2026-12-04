import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Prisma, ReadingStatus } from '@prisma/client';
import { classifyReading, computeSeries, SeriesRow } from '../src/readings/consumption';

const D = (n: number) => new Prisma.Decimal(n);
const row = (id: string, v: number, over: Partial<SeriesRow> = {}): SeriesRow => ({
  id, readingValue: D(v), status: 'VALID' as ReadingStatus, isBaseline: false, consumption: null, previousReadingId: null, ...over,
});
const apply = (rows: SeriesRow[]) => {
  for (const p of computeSeries(rows)) Object.assign(rows.find((r) => r.id === p.id)!, p);
  return rows;
};

test('first reading is a baseline; later readings get consumption from the previous valid one', () => {
  const rows = apply([row('a', 1000), row('b', 1100), row('c', 1250)]);
  assert.equal(rows[0].consumption, null);
  assert.equal(rows[1].consumption!.toString(), '100');
  assert.equal(rows[2].consumption!.toString(), '150');
  assert.equal(rows[2].previousReadingId, 'b');
});

test('a lower reading is demoted to NEEDS_REVIEW and never yields negative consumption', () => {
  const rows = apply([row('a', 1000), row('b', 900), row('c', 1200)]);
  assert.equal(rows[1].status, 'NEEDS_REVIEW');
  assert.equal(rows[2].consumption!.toString(), '200'); // measured against 1000, skipping the flagged one
  assert.equal(rows[2].previousReadingId, 'a');
});

test('an approved baseline (meter reset) starts a new segment with null consumption', () => {
  const rows = apply([row('a', 1000), row('b', 1100), row('c', 50, { isBaseline: true }), row('d', 80)]);
  assert.equal(rows[2].status, 'VALID');
  assert.equal(rows[2].consumption, null);
  assert.equal(rows[3].consumption!.toString(), '30');
});

test('NEEDS_REVIEW rows are left alone and excluded from the series', () => {
  const rows = apply([row('a', 100), row('b', 5, { status: 'NEEDS_REVIEW' }), row('c', 130)]);
  assert.equal(rows[1].status, 'NEEDS_REVIEW');
  assert.equal(rows[2].consumption!.toString(), '30');
});

test('only changed rows are returned (idempotent)', () => {
  const rows = apply([row('a', 1), row('b', 2), row('c', 3)]);
  assert.deepEqual(computeSeries(rows), []);
});

test('decimal arithmetic is exact (no float drift)', () => {
  const rows = apply([row('a', 0.1), row('b', 0.3)]);
  assert.equal(rows[1].consumption!.toString(), '0.2');
});

test('classifyReading flags values below the previous or above the next valid reading', () => {
  assert.equal(classifyReading(D(50), { readingValue: D(100) }, null), 'NEEDS_REVIEW');
  assert.equal(classifyReading(D(500), { readingValue: D(100) }, { readingValue: D(300) }), 'NEEDS_REVIEW');
  assert.equal(classifyReading(D(200), { readingValue: D(100) }, { readingValue: D(300) }), 'VALID');
  assert.equal(classifyReading(D(100), { readingValue: D(100) }, null), 'VALID'); // equal = no consumption, fine
});

test('meter multiplier is applied using exact decimal arithmetic', () => {
  const rows = apply([row('a', 100), row('b', 125)]);
  const patches = computeSeries(rows, D(2.5));
  assert.equal(patches.find(p => p.id === 'b')?.consumption?.toString(), '62.5');
});
