import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ConsumptionQueryDto } from './dto/consumption-query.dto';

const decimal = (value: Prisma.Decimal | null | undefined) => value ? Number(value.toString()) : 0;
const dateKey = (date: Date, granularity: string) => {
  const d = new Date(date);
  if (granularity === 'hour') d.setMinutes(0, 0, 0);
  else if (granularity === 'day') d.setHours(0, 0, 0, 0);
  else if (granularity === 'week') { d.setHours(0, 0, 0, 0); const day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day); }
  else { d.setDate(1); d.setHours(0, 0, 0, 0); }
  return d.toISOString();
};

@Injectable()
export class ConsumptionService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(organizationId: string, q: ConsumptionQueryDto) {
    const to = q.to ? new Date(q.to) : new Date();
    const from = q.from ? new Date(q.from) : new Date(to.getTime() - 29 * 86400000);
    if (from > to) throw new BadRequestException('Start date must be before end date.');
    const granularity = q.granularity ?? 'day';
    const where = {
      organizationId,
      status: 'VALID' as const,
      consumption: { not: null },
      readingAt: { gte: from, lte: to },
      meter: {
        organizationId,
        ...(q.meterId ? { id: q.meterId } : {}),
        ...(q.buildingId ? { buildingId: q.buildingId } : {}),
        ...(q.departmentId ? { departmentId: q.departmentId } : {}),
      },
    };
    const [records, latest, meterCount, reviewCount] = await Promise.all([
      this.prisma.meterReading.findMany({
        where,
        select: {
          id: true, readingAt: true, consumption: true,
          meter: { select: { id: true, name: true, meterIdentifier: true, unit: true,
            building: { select: { id: true, name: true } },
            department: { select: { id: true, name: true } } } },
        },
        orderBy: { readingAt: 'asc' },
      }),
      this.prisma.meterReading.findFirst({
        where: { organizationId, status: 'VALID', meter: { organizationId, ...(q.buildingId ? { buildingId: q.buildingId } : {}), ...(q.departmentId ? { departmentId: q.departmentId } : {}), ...(q.meterId ? { id: q.meterId } : {}) } },
        orderBy: { readingAt: 'desc' },
        select: { readingAt: true, readingValue: true, meter: { select: { name: true, meterIdentifier: true, unit: true } } },
      }),
      this.prisma.electricityMeter.count({ where: { organizationId, status: 'ACTIVE', ...(q.buildingId ? { buildingId: q.buildingId } : {}), ...(q.departmentId ? { departmentId: q.departmentId } : {}), ...(q.meterId ? { id: q.meterId } : {}) } }),
      this.prisma.meterReading.count({
        where: { organizationId, status: 'NEEDS_REVIEW', meter: { organizationId, ...(q.buildingId ? { buildingId: q.buildingId } : {}), ...(q.departmentId ? { departmentId: q.departmentId } : {}), ...(q.meterId ? { id: q.meterId } : {}) } },
      }),
    ]);

    const units = new Set(records.map(r => r.meter.unit));
    const unit = units.size === 1 ? [...units][0] : units.size === 0 ? 'kWh' : null;
    const sum = records.reduce((n, r) => n + decimal(r.consumption), 0);
    const buckets = new Map<string, number>();
    const byBuilding = new Map<string, { id: string; name: string; value: number; unit: string }>();
    const byDepartment = new Map<string, { id: string; name: string; value: number; unit: string }>();
    const byMeter = new Map<string, { id: string; name: string; identifier: string; value: number; unit: string }>();
    for (const r of records) {
      const value = decimal(r.consumption);
      const key = dateKey(r.readingAt, granularity);
      buckets.set(key, (buckets.get(key) ?? 0) + value);
      const buildingKey = `${r.meter.building.id}|${r.meter.unit}`;
      const b = byBuilding.get(buildingKey) ?? { id: r.meter.building.id, name: r.meter.building.name, value: 0, unit: r.meter.unit };
      b.value += value; byBuilding.set(buildingKey, b);
      if (r.meter.department) {
        const departmentKey = `${r.meter.department.id}|${r.meter.unit}`;
        const d = byDepartment.get(departmentKey) ?? { id: r.meter.department.id, name: r.meter.department.name, value: 0, unit: r.meter.unit };
        d.value += value; byDepartment.set(departmentKey, d);
      }
      const meterKey = `${r.meter.id}|${r.meter.unit}`;
      const m = byMeter.get(meterKey) ?? { id: r.meter.id, name: r.meter.name, identifier: r.meter.meterIdentifier, value: 0, unit: r.meter.unit };
      m.value += value; byMeter.set(meterKey, m);
    }
    const values = [...buckets.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([at, value]) => ({ at, value }));
    const byMeterTimes = new Map<string, number[]>();
    for (const r of records) byMeterTimes.set(r.meter.id, [...(byMeterTimes.get(r.meter.id) ?? []), r.readingAt.getTime()]);
    const gaps = [...byMeterTimes.values()].flatMap(times => times.sort((a, b) => a - b).slice(1).map((time, i) => (time - times[i]) / 60000));
    const sortedGaps = [...gaps].sort((a, b) => a - b);
    const medianGapMinutes = sortedGaps.length ? sortedGaps[Math.floor(sortedGaps.length / 2)] : null;
    const hourlyFrequencyInsufficient = granularity === 'hour' && (medianGapMinutes === null || medianGapMinutes > 90);
    const chartSuppressedReason = units.size > 1
      ? 'Selected meters use different measurement units. Filter to meters using the same unit to display one combined chart.'
      : hourlyFrequencyInsufficient
        ? medianGapMinutes === null
        ? 'There are not enough readings in this period to establish hourly sampling frequency. Add more frequent readings or choose daily, weekly or monthly.'
        : `The median interval between readings is ${Math.round(medianGapMinutes)} minutes. Hourly consumption cannot be inferred from readings this far apart; choose daily, weekly or monthly.`
        : null;
    const peak = values.reduce((best, p) => p.value > best.value ? p : best, { at: null as string | null, value: 0 });
    const totalsByUnit = [...records.reduce((map, r) => map.set(r.meter.unit, (map.get(r.meter.unit) ?? 0) + decimal(r.consumption)), new Map<string, number>())]
      .map(([unitName, value]) => ({ unit: unitName, value }));

    return {
      period: { from: from.toISOString(), to: to.toISOString(), granularity },
      summary: {
        totalConsumption: unit ? sum : null,
        unit,
        totalsByUnit,
        averagePerInterval: unit && values.length && !hourlyFrequencyInsufficient ? sum / values.length : null,
        peakInterval: unit && !hourlyFrequencyInsufficient ? peak : null,
        readingIntervals: records.length,
        activeMeters: meterCount,
        readingsNeedingReview: reviewCount,
      },
      series: chartSuppressedReason ? [] : values,
      buildings: [...byBuilding.values()].sort((a, b) => b.value - a.value),
      departments: [...byDepartment.values()].sort((a, b) => b.value - a.value),
      meters: [...byMeter.values()].sort((a, b) => b.value - a.value),
      latestReading: latest ? { ...latest, readingValue: latest.readingValue.toString() } : null,
      dataQuality: {
        intervalsWithConsumption: records.length,
        medianReadingIntervalMinutes: medianGapMinutes,
        chartSuppressedReason,
        note: 'Consumption is derived only from valid consecutive cumulative readings. The first reading and approved reset baselines do not create consumption intervals. Hourly views are meaningful only when readings are recorded frequently enough. Values in different units are kept separate; choose a consistent meter unit for comparable charts.',
      },
    };
  }
}
