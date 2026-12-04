import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateForecastDto } from './dto/create-forecast.dto';
import { ReviewAnomalyDto } from './dto/review-anomaly.dto';

type DailyPoint = { day: Date; value: number };
const numberOf = (v: Prisma.Decimal | number | null | undefined) => v == null ? 0 : Number(v.toString());
const dayStart = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
const addDays = (d: Date, count: number) => new Date(d.getTime() + count * 86400000);
const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return 0;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

@Injectable()
export class AiInsightsService {
  constructor(private readonly prisma: PrismaService) {}

  private async scopedMeters(organizationId: string, dto: CreateForecastDto) {
    const filters = [dto.buildingId, dto.departmentId, dto.meterId].filter(Boolean);
    if (filters.length > 1) throw new BadRequestException('Choose only one forecast scope: building, department or meter.');
    const where: Prisma.ElectricityMeterWhereInput = {
      organizationId,
      status: 'ACTIVE',
      ...(dto.buildingId ? { buildingId: dto.buildingId } : {}),
      ...(dto.departmentId ? { departmentId: dto.departmentId } : {}),
      ...(dto.meterId ? { id: dto.meterId } : {}),
    };
    const meters = await this.prisma.electricityMeter.findMany({
      where,
      select: { id: true, name: true, meterIdentifier: true, unit: true, meterType: true, buildingId: true, departmentId: true, building: { select: { name: true } }, department: { select: { name: true } } },
    });
    if (!meters.length) throw new NotFoundException('No active meters were found for the selected scope in your organization.');
    // Aggregated scopes use main meters to avoid adding a main meter and its submeters together.
    const selected = dto.meterId ? meters : meters.filter(m => m.meterType === 'MAIN');
    if (!selected.length) throw new BadRequestException('No active main meters are available in this scope. Select an individual meter or configure a main meter.');
    const units = [...new Set(selected.map(m => m.unit))];
    if (units.length !== 1) throw new BadRequestException('Forecasts require meters with the same measurement unit. Narrow the selected scope.');
    return { meters: selected, unit: units[0] };
  }

  async createForecast(organizationId: string, dto: CreateForecastDto) {
    const { meters, unit } = await this.scopedMeters(organizationId, dto);
    const meterIds = meters.map(m => m.id);
    const historyTo = new Date();
    const historyFrom = addDays(dayStart(historyTo), -179);
    const readings = await this.prisma.meterReading.findMany({
      where: { organizationId, status: 'VALID', consumption: { not: null }, readingAt: { gte: historyFrom, lte: historyTo }, meterId: { in: meterIds } },
      select: { readingAt: true, consumption: true },
      orderBy: { readingAt: 'asc' },
    });
    const daily = new Map<string, number>();
    for (const r of readings) {
      const key = dayStart(r.readingAt).toISOString();
      daily.set(key, (daily.get(key) ?? 0) + numberOf(r.consumption));
    }
    const series: DailyPoint[] = [...daily.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, value]) => ({ day: new Date(day), value }));
    if (series.length < 14) {
      throw new BadRequestException(`At least 14 days with valid consumption readings are required. This scope currently has ${series.length} days.`);
    }
    const horizon = dto.horizonDays ?? 7;
    const xValues = series.map(p => Math.round((p.day.getTime() - series[0].day.getTime()) / 86400000));
    const xMean = xValues.reduce((sum, x) => sum + x, 0) / xValues.length;
    const yMean = series.reduce((sum, p) => sum + p.value, 0) / series.length;
    let numerator = 0, denominator = 0;
    series.forEach((p, i) => { numerator += (xValues[i] - xMean) * (p.value - yMean); denominator += (xValues[i] - xMean) ** 2; });
    const slope = denominator ? numerator / denominator : 0;
    const intercept = yMean - slope * xMean;
    const residuals = series.map((p, i) => p.value - (intercept + slope * xValues[i]));
    const residualMean = residuals.reduce((s, v) => s + v, 0) / residuals.length;
    const residualStd = Math.sqrt(residuals.reduce((s, v) => s + (v - residualMean) ** 2, 0) / Math.max(1, residuals.length - 2));
    const forecastPoints = Array.from({ length: horizon }, (_, i) => {
      const index = xValues[xValues.length - 1] + i + 1;
      const predicted = Math.max(0, intercept + slope * index);
      const uncertainty = 1.96 * residualStd * Math.sqrt(1 + (1 / series.length) + ((index - xMean) ** 2 / Math.max(1, denominator)));
      return {
        periodStart: addDays(dayStart(series[series.length - 1].day), i + 1),
        predicted: Number(predicted.toFixed(4)),
        lowerBound: Number(Math.max(0, predicted - uncertainty).toFixed(4)),
        upperBound: Number((predicted + uncertainty).toFixed(4)),
      };
    });
    const targetType = dto.meterId ? 'METER' : dto.buildingId ? 'BUILDING' : dto.departmentId ? 'DEPARTMENT' : 'ORGANIZATION';
    const target = meters[0];
    const targetName = dto.meterId ? target.name : dto.buildingId ? target.building.name : dto.departmentId ? target.department?.name ?? 'Department' : 'Entire organization';
    const riskDepartmentId = dto.departmentId ?? (dto.meterId ? target.departmentId ?? undefined : undefined);
    const riskBuildingId = dto.buildingId ?? (dto.meterId && !riskDepartmentId ? target.buildingId : undefined);
    const budgetRisk = await this.budgetRiskForScope(organizationId, riskDepartmentId, riskBuildingId, forecastPoints);
    const created = await this.prisma.energyForecast.create({
      data: {
        organizationId, targetType, targetId: dto.meterId ?? dto.buildingId ?? dto.departmentId ?? null,
        targetName, unit, modelName: 'Ordinary least-squares trend with 95% prediction interval',
        historyFrom: series[0].day, historyTo: series[series.length - 1].day,
        budgetRisk: budgetRisk === null ? Prisma.DbNull : budgetRisk as Prisma.InputJsonValue,
        points: { create: forecastPoints },
        historyPoints: { create: series.map(p => ({ periodStart: p.day, actualConsumption: p.value })) },
      },
      include: { points: { orderBy: { periodStart: 'asc' } }, historyPoints: { orderBy: { periodStart: 'asc' } } },
    });
    return { ...created, history: series, method: 'Linear trend fitted to daily valid consumption totals. Missing dates are not filled with fabricated readings.', confidence: 'Approximate 95% prediction interval based on historical residual variation; not a guarantee.', budgetRisk };
  }

  private async budgetRiskForScope(organizationId: string, departmentId: string | undefined, buildingId: string | undefined, points: { periodStart: Date; predicted: number }[]) {
    const first = points[0]?.periodStart, last = points[points.length - 1]?.periodStart;
    if (!first || !last) return null;
    const budgets = await this.prisma.departmentEnergyBudget.findMany({
      where: { organizationId, isActive: true, allocationMethod: 'PER_UNIT_TARIFF', periodStart: { lte: last }, periodEnd: { gte: first }, ...(departmentId ? { departmentId } : buildingId ? { department: { is: { buildingId } } } : {}) },
    });
    if (!budgets.length) return { available: false, reason: 'No active per-unit tariff budget overlaps the forecast period.' };
    const forecastTotal = points.reduce((s, p) => s + p.predicted, 0);
    const budgetRows = budgets.map(b => {
      const allowedEnergy = b.tariffRate && numberOf(b.tariffRate) > 0 ? numberOf(b.amount) / numberOf(b.tariffRate) : null;
      return { budgetId: b.id, name: b.name, currency: b.currency, budgetAmount: numberOf(b.amount), allowedEnergy };
    });
    const totalAllowance = budgetRows.every(b => b.allowedEnergy !== null) ? budgetRows.reduce((sum, b) => sum + (b.allowedEnergy ?? 0), 0) : null;
    return { available: true, forecastConsumption: forecastTotal, allowedEnergy: totalAllowance, atRisk: totalAllowance !== null && forecastTotal > totalAllowance, budgets: budgetRows };
  }

  listForecasts(organizationId: string) {
    return this.prisma.energyForecast.findMany({ where: { organizationId }, include: { points: { orderBy: { periodStart: 'asc' } }, historyPoints: { orderBy: { periodStart: 'asc' } } }, orderBy: { generatedAt: 'desc' }, take: 30 });
  }

  async getForecast(organizationId: string, id: string) {
    const forecast = await this.prisma.energyForecast.findFirst({ where: { id, organizationId }, include: { points: { orderBy: { periodStart: 'asc' } }, historyPoints: { orderBy: { periodStart: 'asc' } } } });
    if (!forecast) throw new NotFoundException('Forecast not found.');
    return forecast;
  }

  async evaluateForecasts(organizationId: string) {
    const forecasts = await this.prisma.energyForecast.findMany({ where: { organizationId }, include: { points: true }, orderBy: { generatedAt: 'desc' }, take: 30 });
    let evaluated = 0;
    for (const forecast of forecasts) {
      const meters = await this.prisma.electricityMeter.findMany({
        where: { organizationId, status: 'ACTIVE', ...(forecast.targetType === 'METER' ? { id: forecast.targetId! } : forecast.targetType === 'BUILDING' ? { buildingId: forecast.targetId! } : forecast.targetType === 'DEPARTMENT' ? { departmentId: forecast.targetId! } : {}), ...(forecast.targetType === 'METER' ? {} : { meterType: 'MAIN' }) },
        select: { id: true },
      });
      const ids = meters.map(m => m.id);
      for (const point of forecast.points) {
        if (point.periodStart > dayStart(new Date())) continue;
        const nextDay = addDays(point.periodStart, 1);
        const actuals = await this.prisma.meterReading.findMany({
          where: { organizationId, meterId: { in: ids }, status: 'VALID', consumption: { not: null }, readingAt: { gte: point.periodStart, lt: nextDay } },
          select: { consumption: true },
        });
        if (!actuals.length) continue;
        const actual = actuals.reduce((s, r) => s + numberOf(r.consumption), 0);
        const error = Math.abs(actual - numberOf(point.predicted));
        await this.prisma.energyForecastPoint.update({ where: { id: point.id }, data: {
          actualConsumption: actual, absoluteError: error,
          percentageError: numberOf(point.predicted) === 0 ? null : error / Math.abs(numberOf(point.predicted)) * 100,
        } });
        evaluated++;
      }
    }
    return { evaluatedPoints: evaluated, message: 'Forecasts were compared with valid actual readings where readings were available.' };
  }

  async detectAnomalies(organizationId: string, meterIds?: string[]) {
    const meters = await this.prisma.electricityMeter.findMany({ where: { organizationId, status: 'ACTIVE', ...(meterIds?.length ? { id: { in: meterIds } } : {}) }, select: { id: true, name: true, meterIdentifier: true, unit: true, buildingId: true, departmentId: true, building: { select: { name: true } }, department: { select: { name: true } } } });
    let detected = 0, evaluated = 0;
    const cutoff = addDays(dayStart(new Date()), -30);
    for (const meter of meters) {
      const readings = await this.prisma.meterReading.findMany({
        where: { organizationId, meterId: meter.id, status: 'VALID', consumption: { not: null } },
        select: { id: true, readingAt: true, consumption: true },
        orderBy: { readingAt: 'asc' },
      });
      for (let i = 7; i < readings.length; i++) {
        const current = readings[i];
        if (current.readingAt < cutoff) continue;
        evaluated++;
        const intervalDays = Math.max(1 / 24, (current.readingAt.getTime() - readings[i - 1].readingAt.getTime()) / 86400000);
        const baselineStart = Math.max(1, i - 28);
        const baselineRates = readings.slice(baselineStart, i).map((r, offset) => {
          const index = baselineStart + offset;
          const days = Math.max(1 / 24, (r.readingAt.getTime() - readings[index - 1].readingAt.getTime()) / 86400000);
          return numberOf(r.consumption) / days;
        });
        if (baselineRates.length < 7) continue;
        const expectedRate = median(baselineRates);
        const expected = expectedRate * intervalDays;
        const observed = numberOf(current.consumption);
        const observedRate = observed / intervalDays;
        const deviations = baselineRates.map(v => Math.abs(v - expectedRate));
        const mad = median(deviations);
        const robustZ = mad > 0 ? 0.6745 * (observedRate - expectedRate) / mad : (expectedRate > 0 ? (observedRate - expectedRate) / expectedRate : 0);
        const deviationPercent = expectedRate > 0 ? ((observedRate - expectedRate) / expectedRate) * 100 : observedRate > 0 ? 100 : 0;
        if (Math.abs(robustZ) < 3.5 && Math.abs(deviationPercent) < 50) continue;
        const existing = await this.prisma.energyAnomaly.findUnique({ where: { readingId: current.id }, select: { id: true } });
        if (existing) continue;
        const severity = Math.abs(deviationPercent) >= 100 ? 'CRITICAL' : 'WARNING';
        const created = await this.prisma.energyAnomaly.create({ data: {
          organizationId, meterId: meter.id, readingId: current.id, buildingId: meter.buildingId, departmentId: meter.departmentId,
          periodStart: current.readingAt, observedConsumption: observed, expectedConsumption: expected,
          deviationPercent, severity,
          explanation: `Consumption for ${meter.name} was ${observed.toFixed(2)} ${meter.unit}, compared with a historical median of ${expected.toFixed(2)} ${meter.unit}. This is an unusual deviation; the system cannot determine its physical cause.`,
          indicators: { baselineIntervals: baselineRates.length, intervalDays: Number(intervalDays.toFixed(2)), expectedDailyRate: Number(expectedRate.toFixed(4)), medianAbsoluteDeviation: mad, robustZScore: Number(robustZ.toFixed(3)), deviationPercent: Number(deviationPercent.toFixed(2)), unit: meter.unit },
        } });
        if (created) {
          detected++;
          const recipients = await this.prisma.user.findMany({
            where: { organizationId, status: 'ACTIVE' },
            select: { id: true },
          });
          if (recipients.length) {
            await this.prisma.inAppNotification.createMany({
              data: recipients.map(user => ({
                organizationId,
                userId: user.id,
                title: 'AI-detected unusual energy usage',
                message: created.explanation,
              })),
            });
          }
        }
      }
    }
    return { evaluatedIntervals: evaluated, newAnomalies: detected, note: 'AI anomaly findings identify unusual consumption patterns only. They do not establish equipment failure, electricity theft or another physical cause.' };
  }

  listAnomalies(organizationId: string, status?: string) {
    const allowed = ['OPEN', 'REVIEWED', 'CONFIRMED', 'DISMISSED'];
    if (status && !allowed.includes(status)) throw new BadRequestException('Invalid anomaly status.');
    return this.prisma.energyAnomaly.findMany({
      where: { organizationId, ...(status ? { status: status as any } : {}) },
      include: { meter: { select: { id: true, name: true, meterIdentifier: true, unit: true } }, building: { select: { id: true, name: true } }, department: { select: { id: true, name: true } }, reading: { select: { readingAt: true } }, reviewedBy: { select: { id: true, fullName: true } } },
      orderBy: { detectedAt: 'desc' }, take: 200,
    });
  }

  async reviewAnomaly(organizationId: string, userId: string, id: string, dto: ReviewAnomalyDto) {
    const existing = await this.prisma.energyAnomaly.findFirst({ where: { id, organizationId }, select: { id: true } });
    if (!existing) throw new NotFoundException('AI anomaly not found.');
    return this.prisma.energyAnomaly.update({
      where: { id },
      data: { status: dto.status, reviewNote: dto.reviewNote?.trim() || null, reviewedAt: new Date(), reviewedById: userId },
      include: { meter: { select: { id: true, name: true, meterIdentifier: true, unit: true } }, building: { select: { id: true, name: true } }, department: { select: { id: true, name: true } } },
    });
  }
}
