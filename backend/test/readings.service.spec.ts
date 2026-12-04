import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConflictException } from '@nestjs/common';
import { ReadingsService } from '../src/readings/readings.service';
import { makePrisma } from './fake-prisma';

const ORG = 'org-1';
const USER = 'user-1';
const meters = [{ id: 'm1', organizationId: ORG, meterIdentifier: 'MTR-1', status: 'ACTIVE', unit: 'kWh' }];
const setup = () => {
  const prisma = makePrisma(meters);
  return { prisma, svc: new ReadingsService(prisma) };
};
const add = (svc: ReadingsService, value: number, at: string) =>
  svc.create(ORG, USER, { meterId: 'm1', readingValue: value, readingAt: at });
const byValue = (prisma: any, v: number) => prisma._readings.find((r: any) => r.readingValue.equals(v));

test('REGRESSION: approving a meter-replacement reading becomes a baseline, not -1050 kWh', async () => {
  const { prisma, svc } = setup();
  await add(svc, 1000, '2026-01-01T00:00:00Z');
  await add(svc, 1100, '2026-02-01T00:00:00Z');
  const low = await add(svc, 50, '2026-03-01T00:00:00Z');
  assert.equal(low.status, 'NEEDS_REVIEW');

  await svc.review(ORG, low.id, 'APPROVE');
  const approved = byValue(prisma, 50);
  assert.equal(approved.status, 'VALID');
  assert.equal(approved.isBaseline, true);
  assert.equal(approved.consumption, null);

  await add(svc, 90, '2026-04-01T00:00:00Z');
  assert.equal(byValue(prisma, 90).consumption.toString(), '40');
});

test('REGRESSION: correcting a reading re-links the following reading (no stale consumption)', async () => {
  const { prisma, svc } = setup();
  await add(svc, 1000, '2026-01-01T00:00:00Z');
  const mid = await add(svc, 1100, '2026-02-01T00:00:00Z');
  await add(svc, 1200, '2026-03-01T00:00:00Z');

  await svc.correct(ORG, USER, mid.id, { readingValue: 900, reason: 'typo fix' });
  assert.equal(byValue(prisma, 900).status, 'NEEDS_REVIEW');
  const last = byValue(prisma, 1200);
  assert.equal(last.consumption.toString(), '200');
  assert.equal(last.previousReadingId, prisma._readings.find((r: any) => r.readingValue.equals(1000)).id);
  assert.equal(prisma._corrections.length, 1);
});

test('rejecting a flagged reading removes it from the series', async () => {
  const { prisma, svc } = setup();
  await add(svc, 1000, '2026-01-01T00:00:00Z');
  const bad = await add(svc, 10, '2026-02-01T00:00:00Z');
  await svc.review(ORG, bad.id, 'REJECT');
  assert.equal(byValue(prisma, 10).status, 'REJECTED');
  await add(svc, 1100, '2026-03-01T00:00:00Z');
  assert.equal(byValue(prisma, 1100).consumption.toString(), '100');
});

test('duplicate timestamp for the same meter is a friendly conflict', async () => {
  const { svc } = setup();
  await add(svc, 10, '2026-01-01T00:00:00Z');
  await assert.rejects(add(svc, 20, '2026-01-01T00:00:00Z'), (e: any) => e instanceof ConflictException);
});

test('future-dated readings are rejected', async () => {
  const { svc } = setup();
  const future = new Date(Date.now() + 3600_000).toISOString();
  await assert.rejects(add(svc, 10, future), /future/);
});

test('inactive meter and unknown meter are refused', async () => {
  const prisma = makePrisma([{ ...meters[0], status: 'INACTIVE' }]);
  const svc = new ReadingsService(prisma);
  await assert.rejects(add(svc, 1, '2026-01-01T00:00:00Z'), /active meters/);
  await assert.rejects(svc.create(ORG, USER, { meterId: 'nope', readingValue: 1, readingAt: '2026-01-01T00:00:00Z' }), /not found/);
});

test('REGRESSION: a blank value cell is rejected, not imported as 0', async () => {
  const { svc } = setup();
  const csv = 'Meter ID,Reading date,Reading value\nMTR-1,2026-01-01,\nMTR-1,2026-01-02,abc\nMTR-1,2026-01-03,150\n';
  const r = await svc.previewImport(ORG, { originalname: 'x.csv', buffer: Buffer.from(csv), size: csv.length }, 0);
  assert.equal(r.ready, 1);
  assert.equal(r.rejected, 2);
  assert.match(r.rows[0].error!, /missing or not a number/);
});

test('REGRESSION: import is linear - 300 rows cost ~300 updates, not 45,150', async () => {
  const { prisma, svc } = setup();
  const lines = ['Meter ID,Reading date,Reading value'];
  for (let i = 0; i < 300; i++) lines.push(`MTR-1,2026-01-01 00:${String(i % 60).padStart(2, '0')},${1000 + i}`.replace('2026-01-01', `2026-01-${String(1 + Math.floor(i / 60)).padStart(2, '0')}`));
  const csv = lines.join('\n');
  const r = await svc.importFile(ORG, USER, { originalname: 'big.csv', buffer: Buffer.from(csv), size: csv.length }, 0);
  assert.equal(r.imported, 300);
  assert.ok(prisma._stats.updates <= 300, `expected <= 300 updates, got ${prisma._stats.updates}`);
  assert.equal(prisma._readings.filter((x: any) => x.consumption !== null).length, 299);
});

test('import flags out-of-order values and reports rejected rows with reasons', async () => {
  const { svc } = setup();
  const csv = [
    'Meter ID,Reading date,Reading value',
    'MTR-1,2026-01-01,100',
    'MTR-1,2026-01-02,90',        // lower -> flagged
    'MTR-1,2026-01-03,130',
    'NOPE,2026-01-03,5',          // unknown meter
    'MTR-1,2026-01-03,131',       // duplicate time within file
  ].join('\n');
  const r = await svc.importFile(ORG, USER, { originalname: 'a.csv', buffer: Buffer.from(csv), size: csv.length }, 0);
  assert.equal(r.imported, 3);
  assert.equal(r.flagged, 1);
  assert.equal(r.rejected, 2);
  assert.deepEqual(r.rejectedRows.map((x) => x.row), [5, 6]);
});
