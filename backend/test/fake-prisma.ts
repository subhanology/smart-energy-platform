import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';

/** Minimal in-memory stand-in for the Prisma calls the readings service makes (no database needed). */
type Row = Record<string, any>;

const time = (v: any) => (v instanceof Date ? v.getTime() : v);

function matchValue(v: any, cond: any): boolean {
  if (cond && typeof cond === 'object' && !(cond instanceof Date) && !Prisma.Decimal.isDecimal(cond)) {
    if ('in' in cond && !cond.in.map(time).includes(time(v))) return false;
    if ('not' in cond && time(v) === time(cond.not)) return false;
    if ('lt' in cond && !(time(v) < time(cond.lt))) return false;
    if ('gt' in cond && !(time(v) > time(cond.gt))) return false;
    if ('gte' in cond && !(time(v) >= time(cond.gte))) return false;
    if ('lte' in cond && !(time(v) <= time(cond.lte))) return false;
    return true;
  }
  return time(v) === time(cond);
}
const matches = (row: Row, where: Row = {}) =>
  Object.entries(where).every(([k, c]) => (k === 'meter' || k === 'OR' ? true : matchValue(row[k], c)));

function sorted(rows: Row[], orderBy?: any) {
  if (!orderBy) return rows;
  const [k, dir] = Object.entries(Array.isArray(orderBy) ? orderBy[0] : orderBy)[0] as [string, string];
  return [...rows].sort((a, b) => (time(a[k]) - time(b[k])) * (dir === 'desc' ? -1 : 1));
}

export function makePrisma(meters: Row[]) {
  const readings: Row[] = [];
  const corrections: Row[] = [];
  const stats = { updates: 0 };

  const dec = (v: any) => (v === null || v === undefined ? v : new Prisma.Decimal(v));

  const prisma: any = {
    _readings: readings,
    _corrections: corrections,
    _stats: stats,
    electricityMeter: {
      findFirst: async ({ where }: any) => meters.find((m) => matches(m, where)) ?? null,
      findFirstOrThrow: async ({ where }: any) => { const meter = meters.find((m) => matches(m, where)); if (!meter) throw new Error('Meter not found'); return { ...meter, multiplier: dec(meter.multiplier ?? 1) }; },
      findMany: async ({ where }: any) => meters.filter((m) => matches(m, where)),
    },
    meterReading: {
      findFirst: async ({ where, orderBy }: any) => sorted(readings.filter((r) => matches(r, where)), orderBy)[0] ?? null,
      findMany: async ({ where, orderBy }: any) => sorted(readings.filter((r) => matches(r, where)), orderBy),
      findUniqueOrThrow: async ({ where }: any) => readings.find((r) => r.id === where.id)!,
      count: async ({ where }: any) => readings.filter((r) => matches(r, where)).length,
      create: async ({ data }: any) => {
        const row = { id: randomUUID(), previousReadingId: null, consumption: null, isBaseline: false, ...data, readingValue: dec(data.readingValue) };
        readings.push(row);
        return row;
      },
      createMany: async ({ data, skipDuplicates }: any) => {
        let count = 0;
        for (const d of data) {
          const dup = readings.some((r) => r.meterId === d.meterId && time(r.readingAt) === time(d.readingAt));
          if (dup && skipDuplicates) continue;
          readings.push({ previousReadingId: null, consumption: null, isBaseline: false, ...d, readingValue: dec(d.readingValue) });
          count++;
        }
        return { count };
      },
      update: async ({ where, data }: any) => {
        stats.updates++;
        const row = readings.find((r) => r.id === where.id)!;
        for (const [k, v] of Object.entries(data)) row[k] = k === 'readingValue' || k === 'consumption' ? dec(v) : v;
        return row;
      },
    },
    meterReadingCorrection: {
      create: async ({ data }: any) => { corrections.push(data); return data; },
    },
    $executeRaw: async () => 1,
    $transaction: async (arg: any) => (typeof arg === 'function' ? arg(prisma) : Promise.all(arg)),
  };
  return prisma;
}
