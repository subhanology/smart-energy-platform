import { randomUUID } from 'crypto';
import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Page } from '../common/validation/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';
import { classifyReading, computeSeries } from './consumption';
import { CorrectReadingDto } from './dto/correct-reading.dto';
import { CreateReadingDto, MAX_READING_VALUE } from './dto/create-reading.dto';
import { ListReadingsQueryDto } from './dto/list-readings-query.dto';
import { ParsedRow, parseUpload, UploadedFileLike } from './import-parser';
import { AiInsightsService } from '../ai-insights/ai-insights.service';

type Tx = Prisma.TransactionClient;

const LIST_INCLUDE = {
  meter: {
    select: {
      id: true, name: true, meterIdentifier: true, unit: true,
      building: { select: { name: true } },
      department: { select: { name: true } },
    },
  },
  submittedBy: { select: { id: true, fullName: true } },
  _count: { select: { corrections: true } },
} satisfies Prisma.MeterReadingInclude;

/** Readings may be at most this far in the future (clock drift between devices). */
const FUTURE_TOLERANCE_MS = 5 * 60_000;
const IMPORT_TX = { maxWait: 10_000, timeout: 60_000 };
const MAX_ROWS_RETURNED = 200;

export interface ImportRow {
  row: number;
  meterIdentifier: string;
  readingAt: string | null;
  readingValue: number | null;
  notes: string;
  status: 'READY' | 'REJECTED';
  error?: string;
}

@Injectable()
export class ReadingsService {
  private readonly logger = new Logger(ReadingsService.name);

  constructor(private readonly prisma: PrismaService, private readonly aiInsights: AiInsightsService) {}

  /* ------------------------------------------------------------- internals */

  /** Serialises all writes for one meter, so concurrent requests cannot interleave and corrupt its series. */
  private async lockMeter(tx: Tx, meterId: string): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${meterId}))`;
  }

  private async neighbours(tx: Tx, meterId: string, at: Date, excludeId?: string) {
    const base = { meterId, status: 'VALID' as const, ...(excludeId && { id: { not: excludeId } }) };
    const [previous, next] = await Promise.all([
      tx.meterReading.findFirst({ where: { ...base, readingAt: { lt: at } }, orderBy: { readingAt: 'desc' } }),
      tx.meterReading.findFirst({ where: { ...base, readingAt: { gt: at } }, orderBy: { readingAt: 'asc' } }),
    ]);
    return { previous, next };
  }

  /** Re-derives status + consumption for a meter in one pass; writes only the rows that changed. */
  private async recalculate(tx: Tx, organizationId: string, meterId: string): Promise<void> {
    const [meter, rows] = await Promise.all([
      tx.electricityMeter.findFirstOrThrow({ where: { id: meterId, organizationId }, select: { multiplier: true } }),
      tx.meterReading.findMany({
      where: { organizationId, meterId, status: { in: ['VALID', 'NEEDS_REVIEW'] } },
      orderBy: { readingAt: 'asc' },
      select: { id: true, readingValue: true, status: true, isBaseline: true, consumption: true, previousReadingId: true },
      }),
    ]);
    for (const patch of computeSeries(rows, meter.multiplier)) {
      await tx.meterReading.update({
        where: { id: patch.id },
        data: { status: patch.status, consumption: patch.consumption, previousReadingId: patch.previousReadingId },
      });
    }
  }

  private async findReading(organizationId: string, id: string) {
    const reading = await this.prisma.meterReading.findFirst({ where: { id, organizationId } });
    if (!reading) throw new NotFoundException('Reading not found.');
    return reading;
  }

  private duplicateTime() {
    return new ConflictException({
      code: 'CONFLICT',
      message: 'A reading already exists for this meter at that date and time.',
      details: [{ field: 'readingAt', message: 'A reading already exists at this time.' }],
    });
  }

  /* --------------------------------------------------------------- queries */

  async list(organizationId: string, q: ListReadingsQueryDto): Promise<Page<unknown>> {
    const where: Prisma.MeterReadingWhereInput = {
      organizationId,
      ...(q.meterId && { meterId: q.meterId }),
      ...(q.status && { status: q.status }),
      ...((q.from || q.to) && {
        readingAt: { ...(q.from && { gte: new Date(q.from) }), ...(q.to && { lte: new Date(q.to) }) },
      }),
      ...((q.buildingId || q.departmentId) && {
        meter: { organizationId, ...(q.buildingId && { buildingId: q.buildingId }), ...(q.departmentId && { departmentId: q.departmentId }) },
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.meterReading.findMany({
        where,
        include: LIST_INCLUDE,
        orderBy: [{ readingAt: 'desc' }, { id: 'desc' }],
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.prisma.meterReading.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  async corrections(organizationId: string, id: string) {
    await this.findReading(organizationId, id);
    return this.prisma.meterReadingCorrection.findMany({
      where: { readingId: id },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, oldValue: true, newValue: true, reason: true, createdAt: true,
        correctedBy: { select: { id: true, fullName: true } },
      },
    });
  }

  /* ------------------------------------------------------------- commands */

  async create(organizationId: string, userId: string, dto: CreateReadingDto) {
    const meter = await this.prisma.electricityMeter.findFirst({ where: { id: dto.meterId, organizationId } });
    if (!meter) throw new NotFoundException('Meter not found in your organization.');
    if (meter.status !== 'ACTIVE') throw new BadRequestException('Readings can only be entered for active meters.');

    const readingAt = new Date(dto.readingAt);
    if (readingAt.getTime() > Date.now() + FUTURE_TOLERANCE_MS) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'A reading cannot be dated in the future.',
        details: [{ field: 'readingAt', message: 'Choose a date and time that is not in the future.' }],
      });
    }
    const value = new Prisma.Decimal(dto.readingValue);

    const result = await this.prisma.$transaction(async (tx) => {
      await this.lockMeter(tx, meter.id);
      if (await tx.meterReading.findFirst({ where: { meterId: meter.id, readingAt } })) throw this.duplicateTime();

      const { previous, next } = await this.neighbours(tx, meter.id, readingAt);
      const created = await tx.meterReading.create({
        data: {
          organizationId, meterId: meter.id, submittedById: userId, readingValue: value, readingAt,
          notes: dto.notes ?? null, source: 'MANUAL', status: classifyReading(value, previous, next),
        },
      });
      await this.recalculate(tx, organizationId, meter.id);
      return tx.meterReading.findUniqueOrThrow({ where: { id: created.id }, include: LIST_INCLUDE });
    });
    void Promise.all([this.aiInsights.detectAnomalies(organizationId, [meter.id]), this.aiInsights.evaluateForecasts(organizationId)]).catch((error) => this.logger.warn('Automatic AI analysis failed', error instanceof Error ? error.message : String(error)));
    return result;
  }

  async correct(organizationId: string, userId: string, id: string, dto: CorrectReadingDto) {
    const reading = await this.findReading(organizationId, id);
    if (reading.status === 'REJECTED') throw new BadRequestException('Rejected readings cannot be corrected.');
    const value = new Prisma.Decimal(dto.readingValue);
    if (value.equals(reading.readingValue)) throw new BadRequestException('The corrected value is the same as the current value.');

    const result = await this.prisma.$transaction(async (tx) => {
      await this.lockMeter(tx, reading.meterId);
      const { previous, next } = await this.neighbours(tx, reading.meterId, reading.readingAt, reading.id);

      await tx.meterReadingCorrection.create({
        data: { readingId: reading.id, oldValue: reading.readingValue, newValue: value, reason: dto.reason, correctedById: userId },
      });
      await tx.meterReading.update({
        where: { id: reading.id },
        data: {
          readingValue: value,
          status: classifyReading(value, previous, next),
          isBaseline: false, // any earlier baseline approval applied to the old value
          consumption: null,
          previousReadingId: null,
        },
      });
      await this.recalculate(tx, organizationId, reading.meterId);
      return tx.meterReading.findUniqueOrThrow({ where: { id: reading.id }, include: LIST_INCLUDE });
    });
    void Promise.all([this.aiInsights.detectAnomalies(organizationId, [reading.meterId]), this.aiInsights.evaluateForecasts(organizationId)]).catch((error) => this.logger.warn('Automatic AI analysis failed', error instanceof Error ? error.message : String(error)));
    return result;
  }

  async review(organizationId: string, id: string, decision: 'APPROVE' | 'REJECT') {
    const reading = await this.findReading(organizationId, id);
    if (reading.status !== 'NEEDS_REVIEW') throw new BadRequestException('Only readings that need review can be approved or rejected.');

    const result = await this.prisma.$transaction(async (tx) => {
      await this.lockMeter(tx, reading.meterId);

      if (decision === 'REJECT') {
        await tx.meterReading.update({
          where: { id }, data: { status: 'REJECTED', consumption: null, previousReadingId: null, isBaseline: false },
        });
      } else {
        // Approving a reading that is LOWER than its predecessor means the meter was reset or
        // replaced: it becomes a new baseline instead of producing negative consumption.
        const { previous } = await this.neighbours(tx, reading.meterId, reading.readingAt, id);
        await tx.meterReading.update({
          where: { id },
          data: {
            status: 'VALID',
            isBaseline: !!previous && reading.readingValue.lt(previous.readingValue),
            consumption: null,
            previousReadingId: null,
          },
        });
      }
      await this.recalculate(tx, organizationId, reading.meterId);
      return tx.meterReading.findUniqueOrThrow({ where: { id }, include: LIST_INCLUDE });
    });
    void this.aiInsights.detectAnomalies(organizationId, [reading.meterId]).catch((error) => this.logger.warn('Automatic AI anomaly scan failed', error instanceof Error ? error.message : String(error)));
    return result;
  }

  /* --------------------------------------------------------------- import */

  /** Validates every row against the database without writing anything. */
  private async analyze(organizationId: string, parsed: ParsedRow[]) {
    const identifiers = [...new Set(parsed.map((r) => r.meterIdentifier).filter(Boolean))];
    const meters = await this.prisma.electricityMeter.findMany({
      where: { organizationId, meterIdentifier: { in: identifiers } },
      select: { id: true, meterIdentifier: true, status: true },
    });
    const byIdentifier = new Map(meters.map((m) => [m.meterIdentifier, m]));

    const dates = parsed.flatMap((r) => (r.readingAt ? [r.readingAt] : []));
    const existing = meters.length && dates.length
      ? await this.prisma.meterReading.findMany({
          where: { organizationId, meterId: { in: meters.map((m) => m.id) }, readingAt: { in: dates } },
          select: { meterId: true, readingAt: true },
        })
      : [];
    const existingKeys = new Set(existing.map((e) => `${e.meterId}|${e.readingAt.getTime()}`));

    const seen = new Set<string>();
    const now = Date.now();
    const rows = parsed.map((r): ImportRow & { meterId?: string } => {
      const meter = byIdentifier.get(r.meterIdentifier);
      let error: string | undefined;

      if (!r.meterIdentifier) error = 'Meter ID is missing.';
      else if (!meter) error = 'No meter with this ID exists in your organization.';
      else if (meter.status !== 'ACTIVE') error = 'This meter is not active.';
      else if (!r.readingAt) error = r.dateError ?? 'Reading date is missing or invalid.';
      else if (r.readingAt.getTime() > now + FUTURE_TOLERANCE_MS) error = 'Reading date is in the future.';
      else if (r.readingValue === null) error = 'Reading value is missing or not a number.';
      else if (r.readingValue < 0) error = 'Reading value cannot be negative.';
      else if (r.readingValue > MAX_READING_VALUE) error = 'Reading value is too large.';
      else if (new Prisma.Decimal(r.readingValue).decimalPlaces() > 4) error = 'Reading value has more than 4 decimal places.';
      else {
        const key = `${meter.id}|${r.readingAt.getTime()}`;
        if (seen.has(key)) error = 'Another row in this file has the same meter and time.';
        else if (existingKeys.has(key)) error = 'A reading already exists for this meter at that time.';
        seen.add(key);
      }

      return {
        row: r.row, meterIdentifier: r.meterIdentifier, readingAt: r.readingAt?.toISOString() ?? null,
        readingValue: r.readingValue, notes: r.notes, status: error ? 'REJECTED' : 'READY', error, meterId: meter?.id,
      };
    });
    return rows;
  }

  private summarise(rows: ImportRow[]) {
    const rejected = rows.filter((r) => r.status === 'REJECTED');
    const ready = rows.filter((r) => r.status === 'READY');
    const shown = [...rejected.slice(0, MAX_ROWS_RETURNED), ...ready.slice(0, 20)].sort((a, b) => a.row - b.row);
    return {
      total: rows.length, ready: ready.length, rejected: rejected.length,
      rows: shown.map(({ ...r }) => stripInternal(r)),
      truncated: rejected.length > MAX_ROWS_RETURNED,
    };
  }

  async previewImport(organizationId: string, file: UploadedFileLike, utcOffsetMinutes: number) {
    const rows = await this.analyze(organizationId, parseUpload(file, utcOffsetMinutes));
    return this.summarise(rows);
  }

  async importFile(organizationId: string, userId: string, file: UploadedFileLike, utcOffsetMinutes: number) {
    const rows = await this.analyze(organizationId, parseUpload(file, utcOffsetMinutes));

    const failed = new Map<number, string>(); // row -> reason (transaction-level failures)
    const insertedIds: string[] = [];
    const byMeter = new Map<string, (ImportRow & { meterId?: string })[]>();
    for (const r of rows) if (r.status === 'READY' && r.meterId) byMeter.set(r.meterId, [...(byMeter.get(r.meterId) ?? []), r]);

    // One transaction per meter: a meter's rows import together or not at all.
    for (const [meterId, meterRows] of byMeter) {
      const data = meterRows.map((r) => ({
        id: randomUUID(), organizationId, meterId, submittedById: userId,
        readingValue: new Prisma.Decimal(r.readingValue as number), readingAt: new Date(r.readingAt as string),
        notes: r.notes || null, source: 'IMPORT' as const, status: 'VALID' as const,
      }));
      try {
        await this.prisma.$transaction(async (tx) => {
          await this.lockMeter(tx, meterId);
          const { count } = await tx.meterReading.createMany({ data, skipDuplicates: true });
          if (count !== data.length) {
            // Another request inserted one of these timestamps after validation: abort this meter cleanly.
            throw new ConflictException('Some readings were added by someone else while importing.');
          }
          await this.recalculate(tx, organizationId, meterId);
        }, IMPORT_TX);
        insertedIds.push(...data.map((d) => d.id));
      } catch (e) {
        if (!(e instanceof ConflictException)) this.logger.error(`Import failed for meter ${meterId}`, e instanceof Error ? e.stack : String(e));
        const reason = e instanceof ConflictException ? e.message : 'These rows could not be saved. Please try again.';
        meterRows.forEach((r) => failed.set(r.row, reason));
      }
    }

    if (insertedIds.length) {
      void Promise.all([this.aiInsights.detectAnomalies(organizationId, [...byMeter.keys()]), this.aiInsights.evaluateForecasts(organizationId)]).catch((error) => this.logger.warn('Automatic AI analysis failed after import', error instanceof Error ? error.message : String(error)));
    }

    const flagged = insertedIds.length
      ? await this.prisma.meterReading.count({ where: { id: { in: insertedIds }, status: 'NEEDS_REVIEW' } })
      : 0;

    const rejectedRows = rows
      .filter((r) => r.status === 'REJECTED' || failed.has(r.row))
      .map((r) => stripInternal({ ...r, status: 'REJECTED' as const, error: r.error ?? failed.get(r.row) }));

    return {
      total: rows.length,
      imported: insertedIds.length,
      rejected: rejectedRows.length,
      flagged,
      rejectedRows: rejectedRows.slice(0, MAX_ROWS_RETURNED),
    };
  }
}

function stripInternal<T extends ImportRow & { meterId?: string }>(row: T): ImportRow {
  const { meterId: _meterId, ...rest } = row;
  return rest;
}
