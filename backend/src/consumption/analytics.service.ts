import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type Dimension = 'BUILDING' | 'DEPARTMENT';
const n = (v: Prisma.Decimal | null | undefined) => v == null ? 0 : Number(v.toString());

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) { }

  async benchmark(organizationId: string, fromInput?: string, toInput?: string, dimension: Dimension = 'BUILDING') {
    const to = toInput ? new Date(toInput) : new Date();
    const from = fromInput ? new Date(fromInput) : new Date(to.getTime() - 29 * 86400000);
    if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || from > to) {
      throw new BadRequestException('Provide a valid date range with start date before end date.');
    }
    const records = await this.prisma.meterReading.findMany({
      where: { organizationId, status: 'VALID', consumption: { not: null }, readingAt: { gte: from, lte: to }, meter: { organizationId } },
      select: {
        consumption: true, meter: {
          select: {
            id: true, meterType: true, unit: true,
            building: { select: { id: true, name: true } },
            department: { select: { id: true, name: true } },
          }
        }
      },
    });
    const groups = new Map<string, { id: string; name: string; unit: string; value: number; meterIds: Set<string>; submeterIds: Set<string> }>();
    for (const r of records) {
      const entity = dimension === 'BUILDING' ? r.meter.building : r.meter.department;
      if (!entity) continue;
      const key = `${entity.id}|${r.meter.unit}`;
      const row = groups.get(key) ?? { id: entity.id, name: entity.name, unit: r.meter.unit, value: 0, meterIds: new Set<string>(), submeterIds: new Set<string>() };
      row.value += n(r.consumption);
      row.meterIds.add(r.meter.id);
      if (r.meter.meterType === 'SUBMETER') row.submeterIds.add(r.meter.id);
      groups.set(key, row);
    }
    const raw = [...groups.values()];
    // When submeters exist for an entity, use their sum rather than parent-meter readings.
    // Re-aggregate only submeter records for that entity/unit to avoid double counting.
    const rows = raw.map(row => {
      if (!row.submeterIds.size) return row;
      const entityReadings = records.filter(r => {
        const entity = dimension === 'BUILDING' ? r.meter.building : r.meter.department;
        return entity?.id === row.id && r.meter.unit === row.unit && r.meter.meterType === 'SUBMETER';
      });
      return { ...row, value: entityReadings.reduce((sum, r) => sum + n(r.consumption), 0), meterIds: row.submeterIds };
    }).map(row => ({
      id: row.id, name: row.name, unit: row.unit, consumption: row.value,
      contributingMeters: row.meterIds.size,
      averagePerMeter: row.meterIds.size ? row.value / row.meterIds.size : 0,
    })).sort((a, b) => a.unit.localeCompare(b.unit) || b.consumption - a.consumption);

    const unitTotals = new Map<string, number>();
    for (const row of rows) unitTotals.set(row.unit, (unitTotals.get(row.unit) ?? 0) + row.consumption);
    const ranked = rows.map(row => {
      const peers = rows.filter(p => p.unit === row.unit);
      const total = unitTotals.get(row.unit) ?? 0;
      const average = peers.length ? total / peers.length : 0;
      return {
        ...row, rank: peers.filter(p => p.consumption > row.consumption).length + 1,
        peerAverage: average, differenceFromPeerAverage: row.consumption - average,
        differenceFromPeerAveragePercent: average ? ((row.consumption - average) / average) * 100 : null,
        shareOfUnitTotalPercent: total ? (row.consumption / total) * 100 : 0,
        peerCount: peers.length
      };
    });
    return {
      period: { from: from.toISOString(), to: to.toISOString(), dimension },
      summary: { entitiesCompared: rows.length, units: [...unitTotals].map(([unit, totalConsumption]) => ({ unit, totalConsumption })) },
      rankings: ranked,
      methodology: 'Only VALID readings with calculated consumption are included. Main-meter and submeter consumption are not added together: when an entity has submeter readings for a unit, only those submeter readings are used. Rankings and peer averages are calculated separately for each measurement unit; values in different units are never combined. Peer averages are descriptive comparisons, not regulatory or industry benchmarks.',
    };
  }

  async comparePeriods(organizationId: string, fromInput?: string, toInput?: string, buildingId?: string, departmentId?: string) {
    const to = toInput ? new Date(toInput) : new Date();
    const from = fromInput ? new Date(fromInput) : new Date(to.getTime() - 29 * 86400000);
    if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || from > to) {
      throw new BadRequestException('Provide a valid date range with start date before end date.');
    }
    const duration = to.getTime() - from.getTime() + 1;
    const previousFrom = new Date(from.getTime() - duration);
    const previousTo = new Date(from.getTime() - 1);
    const base = {
      organizationId, status: 'VALID' as const, consumption: { not: null },
      meter: { organizationId, ...(buildingId ? { buildingId } : {}), ...(departmentId ? { departmentId } : {}) }
    };
    const select = { consumption: true, meter: { select: { unit: true, meterType: true, buildingId: true, departmentId: true } } };
    const [current, previous] = await Promise.all([
      this.prisma.meterReading.findMany({ where: { ...base, readingAt: { gte: from, lte: to } }, select }),
      this.prisma.meterReading.findMany({ where: { ...base, readingAt: { gte: previousFrom, lte: previousTo } }, select }),
    ]);
    const sum = (records: typeof current) => {
      const submeterBuildings = new Set(records.filter(r => r.meter.meterType === 'SUBMETER').map(r => `${r.meter.buildingId}|${departmentId ? r.meter.departmentId ?? 'none' : 'all'}|${r.meter.unit}`));
      const totals = new Map<string, number>();
      for (const r of records) {
        if (r.meter.meterType === 'MAIN' && submeterBuildings.has(`${r.meter.buildingId}|${departmentId ? r.meter.departmentId ?? 'none' : 'all'}|${r.meter.unit}`)) continue;
        totals.set(r.meter.unit, (totals.get(r.meter.unit) ?? 0) + n(r.consumption));
      }
      return [...totals].map(([unit, value]) => ({ unit, value }));
    };
    const currentTotals = sum(current), previousTotals = sum(previous);
    const units = [...new Set(
      [...currentTotals, ...previousTotals].map(item => item.unit)
    )].sort();
    return {
      currentPeriod: { from: from.toISOString(), to: to.toISOString() },
      previousPeriod: { from: previousFrom.toISOString(), to: previousTo.toISOString() },
      comparisons: units.map(unit => {
        const currentValue = currentTotals.find(x => x.unit === unit)?.value ?? 0;
        const previousValue = previousTotals.find(x => x.unit === unit)?.value ?? 0;
        return {
          unit, current: currentValue, previous: previousValue, difference: currentValue - previousValue,
          changePercent: previousValue ? ((currentValue - previousValue) / previousValue) * 100 : null
        };
      }),
      intervalCounts: { current: current.length, previous: previous.length },
      note: 'The comparison period is the immediately preceding period with the same duration. Only valid calculated consumption intervals are included. Different meter units are compared separately.',
    };
  }
  async efficiencyReport(organizationId: string, fromInput?: string, toInput?: string, buildingId?: string, departmentId?: string) {
    const to = toInput ? new Date(toInput) : new Date();
    const from = fromInput ? new Date(fromInput) : new Date(to.getTime() - 29 * 86400000);
    if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || from > to) {
      throw new BadRequestException('Provide a valid date range with start date before end date.');
    }
    const duration = to.getTime() - from.getTime() + 1;
    const previousFrom = new Date(from.getTime() - duration);
    const previousTo = new Date(from.getTime() - 1);
    const meterFilter = { organizationId, ...(buildingId ? { buildingId } : {}), ...(departmentId ? { departmentId } : {}) };
    const base = { organizationId, status: 'VALID' as const, consumption: { not: null }, meter: meterFilter };
    const select = { consumption: true, meter: { select: {
      id: true, meterType: true, unit: true, buildingId: true, departmentId: true,
      building: { select: { id: true, name: true } }, department: { select: { id: true, name: true } },
    }}};
    const [current, previous, activeMeters, reviewCount] = await Promise.all([
      this.prisma.meterReading.findMany({ where: { ...base, readingAt: { gte: from, lte: to } }, select }),
      this.prisma.meterReading.findMany({ where: { ...base, readingAt: { gte: previousFrom, lte: previousTo } }, select }),
      this.prisma.electricityMeter.count({ where: { ...meterFilter, status: 'ACTIVE' } }),
      this.prisma.meterReading.count({ where: { organizationId, status: 'NEEDS_REVIEW', meter: meterFilter } }),
    ]);
    const aggregate = (records: typeof current, dimension: 'BUILDING'|'DEPARTMENT') => {
      const groups = new Map<string, { id: string; name: string; unit: string; value: number; meters: Set<string>; submeterMeters: Set<string> }>();
      for (const record of records) {
        const entity = dimension === 'BUILDING' ? record.meter.building : record.meter.department;
        if (!entity) continue;
        const key = `${entity.id}|${record.meter.unit}`;
        const row = groups.get(key) ?? { id: entity.id, name: entity.name, unit: record.meter.unit, value: 0, meters: new Set<string>(), submeterMeters: new Set<string>() };
        row.value += n(record.consumption);
        row.meters.add(record.meter.id);
        if (record.meter.meterType === 'SUBMETER') row.submeterMeters.add(record.meter.id);
        groups.set(key, row);
      }
      const result = new Map<string, { id: string; name: string; unit: string; consumption: number; activeMeters: number }>();
      for (const [key, row] of groups) {
        const useSubmeters = row.submeterMeters.size > 0;
        const relevant = records.filter(record => {
          const entity = dimension === 'BUILDING' ? record.meter.building : record.meter.department;
          return entity?.id === row.id && record.meter.unit === row.unit &&
            (useSubmeters ? record.meter.meterType === 'SUBMETER' : record.meter.meterType !== 'SUBMETER');
        });
        const meters = new Set(relevant.map(record => record.meter.id));
        result.set(key, { id: row.id, name: row.name, unit: row.unit,
          consumption: relevant.reduce((sum, record) => sum + n(record.consumption), 0), activeMeters: meters.size });
      }
      return result;
    };
    const currentBuildings = aggregate(current, 'BUILDING'), previousBuildings = aggregate(previous, 'BUILDING');
    const currentDepartments = aggregate(current, 'DEPARTMENT'), previousDepartments = aggregate(previous, 'DEPARTMENT');
    const present = (now: ReturnType<typeof aggregate>, before: ReturnType<typeof aggregate>) => {
      const totals = new Map<string, number>();
      for (const row of now.values()) totals.set(row.unit, (totals.get(row.unit) ?? 0) + row.consumption);
      return [...now.values()].map(row => {
        const prior = before.get(`${row.id}|${row.unit}`)?.consumption ?? 0;
        const total = totals.get(row.unit) ?? 0;
        return { id: row.id, name: row.name, unit: row.unit, consumption: row.consumption,
          previousConsumption: prior, changePercent: prior ? ((row.consumption-prior)/prior)*100 : null,
          sharePercent: total ? row.consumption/total*100 : 0, activeMeters: row.activeMeters,
          averagePerMeter: row.activeMeters ? row.consumption/row.activeMeters : 0 };
      }).sort((a,b) => a.unit.localeCompare(b.unit) || b.consumption-a.consumption);
    };
    const buildingPerformance = present(currentBuildings, previousBuildings);
    const departmentPerformance = present(currentDepartments, previousDepartments);
    const previousBuildingRows = present(previousBuildings, new Map());
    const units = new Set([...buildingPerformance, ...previousBuildingRows].map(row => row.unit));
    const totalByUnit = [...units].sort().map(unit => {
      const now = buildingPerformance.filter(row => row.unit === unit).reduce((sum,row) => sum+row.consumption,0);
      const old = previousBuildingRows.filter(row => row.unit === unit).reduce((sum,row) => sum+row.consumption,0);
      return { unit, consumption: now, previousConsumption: old, changePercent: old ? ((now-old)/old)*100 : null };
    });
    const observations: string[] = [];
    for (const total of totalByUnit) {
      if (total.changePercent !== null && Math.abs(total.changePercent) >= 10) {
        observations.push(`${total.unit} consumption ${total.changePercent > 0 ? 'increased' : 'decreased'} by ${Math.abs(total.changePercent).toFixed(1)}% compared with the preceding equal-length period.`);
      }
    }
    for (const row of buildingPerformance.filter(item => item.changePercent !== null && item.changePercent >= 20).slice(0, 3)) {
      observations.push(`${row.name} recorded a ${row.changePercent!.toFixed(1)}% increase in ${row.unit} consumption compared with the previous period.`);
    }
    return {
      period: { from: from.toISOString(), to: to.toISOString(), previousFrom: previousFrom.toISOString(), previousTo: previousTo.toISOString() },
      summary: { totalByUnit, validIntervals: current.length, activeMeters, readingsNeedingReview: reviewCount },
      buildingPerformance, departmentPerformance, observations,
      methodology: 'This operational efficiency report summarizes measured consumption and changes over equal-length periods. It uses only VALID readings with calculated consumption, excludes readings needing review, keeps measurement units separate, and avoids adding main-meter and submeter consumption together. Average per meter is a descriptive total divided by meters contributing valid intervals; it is not a normalized energy-intensity or industry efficiency score. Floor area, occupancy, production output and external benchmarks are not available in this dataset.',
    };
  }

}
