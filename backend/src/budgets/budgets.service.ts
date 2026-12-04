import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBudgetDto } from './dto/create-budget.dto';
import { UpdateBudgetDto } from './dto/update-budget.dto';

const n = (value: Prisma.Decimal | number | null | undefined) => value == null ? 0 : Number(value.toString());
const dayEnd = (value: Date) => { const d = new Date(value); d.setUTCHours(23, 59, 59, 999); return d; };
const utcDay = (value: Date) => Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()) / 86400000;

@Injectable()
export class BudgetsService {
  constructor(private readonly prisma: PrismaService) {}

  private validatePeriod(start: Date, end: Date) {
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start > end) {
      throw new BadRequestException('Budget period start must be a valid date on or before its end.');
    }
  }

  private validateAllocation(method: string, tariffRate: number | undefined) {
    if (method === 'PER_UNIT_TARIFF' && (tariffRate === undefined || !Number.isFinite(tariffRate) || tariffRate < 0)) {
      throw new BadRequestException('A non-negative tariff rate is required for per-unit tariff budgets.');
    }
    if (method === 'ALLOCATED_INVOICE' && tariffRate !== undefined) {
      throw new BadRequestException('Do not provide a tariff rate when using allocated invoice costs.');
    }
  }

  async create(organizationId: string, dto: CreateBudgetDto) {
    const start = new Date(dto.periodStart), end = dayEnd(new Date(dto.periodEnd));
    this.validatePeriod(start, end);
    this.validateAllocation(dto.allocationMethod, dto.tariffRate);
    const department = await this.prisma.department.findFirst({
      where: { id: dto.departmentId, organizationId, status: 'ACTIVE' },
      select: { id: true },
    });
    if (!department) throw new BadRequestException('Choose an active department from your organization.');
    const created = await this.prisma.departmentEnergyBudget.create({
      data: {
        organizationId, departmentId: dto.departmentId, name: dto.name,
        periodStart: start, periodEnd: end, amount: dto.amount,
        currency: (dto.currency ?? 'PKR').toUpperCase(), allocationMethod: dto.allocationMethod,
        tariffRate: dto.tariffRate ?? null, warningThreshold: dto.warningThreshold ?? 80,
      },
    });
    return this.present(created);
  }

  async update(organizationId: string, id: string, dto: UpdateBudgetDto) {
    if (dto.allocationMethod === 'ALLOCATED_INVOICE' && dto.tariffRate !== undefined) {
      throw new BadRequestException('Do not provide a tariff rate when using allocated invoice costs.');
    }
    const current = await this.prisma.departmentEnergyBudget.findFirst({ where: { id, organizationId } });
    if (!current) throw new NotFoundException('Budget not found in your organization.');
    const next = {
      departmentId: dto.departmentId ?? current.departmentId,
      name: dto.name ?? current.name,
      periodStart: dto.periodStart ? new Date(dto.periodStart) : current.periodStart,
      periodEnd: dto.periodEnd ? dayEnd(new Date(dto.periodEnd)) : current.periodEnd,
      amount: dto.amount ?? n(current.amount),
      currency: (dto.currency ?? current.currency).toUpperCase(),
      allocationMethod: dto.allocationMethod ?? current.allocationMethod,
      tariffRate: dto.allocationMethod === 'ALLOCATED_INVOICE' ? undefined : dto.tariffRate !== undefined ? dto.tariffRate : current.tariffRate === null ? undefined : n(current.tariffRate),
      warningThreshold: dto.warningThreshold ?? n(current.warningThreshold),
    };
    this.validatePeriod(next.periodStart, next.periodEnd);
    this.validateAllocation(next.allocationMethod, next.tariffRate);
    const department = await this.prisma.department.findFirst({ where: { id: next.departmentId, organizationId, status: 'ACTIVE' } });
    if (!department) throw new BadRequestException('Choose an active department from your organization.');
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.departmentEnergyBudgetRevision.create({ data: {
        organizationId, budgetId: current.id, version: current.version,
        name: current.name, periodStart: current.periodStart, periodEnd: current.periodEnd,
        amount: current.amount, currency: current.currency, allocationMethod: current.allocationMethod,
        tariffRate: current.tariffRate, warningThreshold: current.warningThreshold,
        changeReason: dto.changeReason,
      }});
      return tx.departmentEnergyBudget.update({ where: { id: current.id }, data: {
        departmentId: next.departmentId, name: next.name, periodStart: next.periodStart, periodEnd: next.periodEnd,
        amount: next.amount, currency: next.currency, allocationMethod: next.allocationMethod,
        tariffRate: next.tariffRate ?? null, warningThreshold: next.warningThreshold, version: { increment: 1 },
      }});
    });
    return this.present(updated);
  }

  async revisions(organizationId: string, id: string) {
    const budget = await this.prisma.departmentEnergyBudget.findFirst({ where: { id, organizationId }, select: { id: true } });
    if (!budget) throw new NotFoundException('Budget not found in your organization.');
    return this.prisma.departmentEnergyBudgetRevision.findMany({
      where: { budgetId: id, organizationId }, orderBy: { version: 'desc' },
    });
  }

  async list(organizationId: string, filters: { from?: string; to?: string; departmentId?: string }) {
    const where: Prisma.DepartmentEnergyBudgetWhereInput = { organizationId, isActive: true };
    if (filters.departmentId) where.departmentId = filters.departmentId;
    if (filters.from) {
      const from = new Date(filters.from);
      if (!Number.isFinite(from.getTime())) throw new BadRequestException('Invalid from date.');
      where.periodEnd = { gte: from };
    }
    if (filters.to) {
      const to = dayEnd(new Date(filters.to));
      if (!Number.isFinite(to.getTime())) throw new BadRequestException('Invalid to date.');
      where.periodStart = { lte: to };
    }
    const budgets = await this.prisma.departmentEnergyBudget.findMany({
      where, include: { department: { select: { id: true, name: true, code: true, buildingId: true, building: { select: { id: true, name: true } } } } },
      orderBy: [{ periodStart: 'desc' }, { department: { name: 'asc' } }],
    });
    return Promise.all(budgets.map(async (budget) => this.calculate(budget)));
  }

  private present(budget: any) {
    return { ...budget, amount: n(budget.amount), tariffRate: budget.tariffRate === null ? null : n(budget.tariffRate), warningThreshold: n(budget.warningThreshold) };
  }

  private async consumptionForDepartment(organizationId: string, departmentId: string, start: Date, end: Date) {
    const rows = await this.prisma.meterReading.findMany({
      where: { organizationId, status: 'VALID', consumption: { not: null }, readingAt: { gte: start, lte: end }, meter: { organizationId, departmentId } },
      select: { consumption: true, meter: { select: { meterType: true } } },
    });
    const sub = rows.filter((r) => r.meter.meterType === 'SUBMETER');
    const selected = sub.length ? sub : rows;
    return { consumption: selected.reduce((sum, r) => sum + n(r.consumption), 0), intervalCount: selected.length };
  }

  private async calculate(budget: any) {
    const start = budget.periodStart as Date, end = budget.periodEnd as Date;
    let actual = 0;
    let sourceCount = 0;
    if (budget.allocationMethod === 'PER_UNIT_TARIFF') {
      const result = await this.consumptionForDepartment(budget.organizationId, budget.departmentId, start, end);
      actual = result.consumption * n(budget.tariffRate);
      sourceCount = result.intervalCount;
    } else {
      const invoices = await this.prisma.utilityInvoice.findMany({
        where: {
          organizationId: budget.organizationId, currency: budget.currency,
          billingPeriodStart: { lte: end }, billingPeriodEnd: { gte: start },
        },
        select: { id: true, departmentId: true, buildingId: true, meterId: true, totalAmount: true, billingPeriodStart: true, billingPeriodEnd: true },
      });
      for (const invoice of invoices) {
        const overlapStart = Math.max(start.getTime(), invoice.billingPeriodStart.getTime());
        const overlapEnd = Math.min(end.getTime(), invoice.billingPeriodEnd.getTime());
        const invoiceDays = Math.max(1, utcDay(invoice.billingPeriodEnd) - utcDay(invoice.billingPeriodStart) + 1);
        const overlapDays = Math.max(0, utcDay(new Date(overlapEnd)) - utcDay(new Date(overlapStart)) + 1);
        if (!overlapDays) continue;
        const periodAmount = n(invoice.totalAmount) * Math.min(1, overlapDays / invoiceDays);
        if (invoice.departmentId === budget.departmentId) {
          actual += periodAmount; sourceCount++;
          continue;
        }
        if (invoice.departmentId) continue;
        if (invoice.meterId) {
          const meter = await this.prisma.electricityMeter.findFirst({
            where: { id: invoice.meterId, organizationId: budget.organizationId },
            select: { departmentId: true },
          });
          if (meter?.departmentId === budget.departmentId) { actual += periodAmount; sourceCount++; }
          continue;
        }
        if (!invoice.buildingId || invoice.buildingId !== budget.department.buildingId) continue;
        const departments = await this.prisma.department.findMany({
          where: { organizationId: budget.organizationId, buildingId: invoice.buildingId, status: 'ACTIVE' },
          select: { id: true },
        });
        const shares = await Promise.all(departments.map(async (d) => ({
          id: d.id,
          consumption: (await this.consumptionForDepartment(budget.organizationId, d.id, invoice.billingPeriodStart, invoice.billingPeriodEnd)).consumption,
        })));
        const totalConsumption = shares.reduce((sum, x) => sum + x.consumption, 0);
        const own = shares.find((x) => x.id === budget.departmentId)?.consumption ?? 0;
        if (totalConsumption > 0 && own > 0) {
          actual += periodAmount * own / totalConsumption;
          sourceCount++;
        }
      }
    }
    actual = Number(actual.toFixed(2));
    const amount = n(budget.amount);
    const utilization = amount > 0 ? Number((actual / amount * 100).toFixed(2)) : 0;
    const remaining = Number((amount - actual).toFixed(2));
    const variance = Number((actual - amount).toFixed(2));
    const status = utilization >= 100 ? 'EXCEEDED' : utilization >= n(budget.warningThreshold) ? 'APPROACHING' : 'WITHIN_BUDGET';
    return {
      ...this.present(budget), actualExpenditure: actual, utilization, remainingBalance: remaining,
      variance, status, sourceCount,
    };
  }
}
