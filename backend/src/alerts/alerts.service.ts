import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAlertRuleDto } from './dto/create-alert-rule.dto';
import { UpdateAlertRuleDto } from './dto/update-alert-rule.dto';
import { UpdateAlertDto } from './dto/update-alert.dto';

const num = (v: Prisma.Decimal | number | null | undefined) => v == null ? 0 : Number(v.toString());
const periodStart = (period: 'DAILY'|'WEEKLY'|'MONTHLY', now = new Date()) => {
  const d = new Date(now); d.setUTCHours(0,0,0,0);
  if (period === 'WEEKLY') { const day = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - day); }
  if (period === 'MONTHLY') d.setUTCDate(1);
  return d;
};

@Injectable()
export class AlertsService {
  constructor(private readonly prisma: PrismaService) {}

  private async validateTarget(orgId: string, dto: CreateAlertRuleDto) {
    const selected = [dto.meterId, dto.buildingId, dto.departmentId].filter(Boolean);
    const expected = dto.targetType === 'METER' ? dto.meterId : dto.targetType === 'BUILDING' ? dto.buildingId : dto.departmentId;
    if (selected.length !== 1 || !expected) throw new BadRequestException('Select exactly one target matching the rule target type.');
    if (dto.targetType === 'METER' && !await this.prisma.electricityMeter.findFirst({ where: { id: dto.meterId, organizationId: orgId } })) throw new BadRequestException('Meter must belong to your organization.');
    if (dto.targetType === 'BUILDING' && !await this.prisma.building.findFirst({ where: { id: dto.buildingId, organizationId: orgId } })) throw new BadRequestException('Building must belong to your organization.');
    if (dto.targetType === 'DEPARTMENT' && !await this.prisma.department.findFirst({ where: { id: dto.departmentId, organizationId: orgId } })) throw new BadRequestException('Department must belong to your organization.');
  }

  async createRule(orgId: string, userId: string, dto: CreateAlertRuleDto) {
    await this.validateTarget(orgId, dto);
    return this.prisma.alertRule.create({ data: {
      organizationId: orgId, createdById: userId, name: dto.name, targetType: dto.targetType,
      meterId: dto.meterId ?? null, buildingId: dto.buildingId ?? null, departmentId: dto.departmentId ?? null,
      period: dto.period, threshold: dto.threshold, severity: dto.severity ?? 'WARNING',
      cooldownMinutes: dto.cooldownMinutes ?? 1440,
    }});
  }

  async listRules(orgId: string) {
    return this.prisma.alertRule.findMany({ where: { organizationId: orgId }, orderBy: { createdAt: 'desc' } });
  }

  async updateRule(orgId: string, id: string, dto: UpdateAlertRuleDto) {
    const current = await this.prisma.alertRule.findFirst({ where: { id, organizationId: orgId } });
    if (!current) throw new NotFoundException('Alert rule not found.');
    const targetType = dto.targetType ?? current.targetType;
    const targetChanged = dto.targetType !== undefined || dto.meterId !== undefined || dto.buildingId !== undefined || dto.departmentId !== undefined;
    const meterId = targetType === 'METER' ? (dto.meterId ?? (current.targetType === 'METER' ? current.meterId : null)) : null;
    const buildingId = targetType === 'BUILDING' ? (dto.buildingId ?? (current.targetType === 'BUILDING' ? current.buildingId : null)) : null;
    const departmentId = targetType === 'DEPARTMENT' ? (dto.departmentId ?? (current.targetType === 'DEPARTMENT' ? current.departmentId : null)) : null;
    if (targetChanged) {
      await this.validateTarget(orgId, {
        name: dto.name ?? current.name, targetType, meterId: meterId ?? undefined,
        buildingId: buildingId ?? undefined, departmentId: departmentId ?? undefined,
        period: dto.period ?? current.period, threshold: dto.threshold ?? num(current.threshold),
        severity: dto.severity ?? current.severity, cooldownMinutes: dto.cooldownMinutes ?? current.cooldownMinutes,
      });
    }
    return this.prisma.alertRule.update({ where: { id }, data: {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(targetChanged && { targetType, meterId, buildingId, departmentId }),
      ...(dto.period !== undefined && { period: dto.period }),
      ...(dto.threshold !== undefined && { threshold: dto.threshold }),
      ...(dto.severity !== undefined && { severity: dto.severity }),
      ...(dto.cooldownMinutes !== undefined && { cooldownMinutes: dto.cooldownMinutes }),
      ...(dto.enabled !== undefined && { enabled: dto.enabled }),
    }});
  }

  async listAlerts(orgId: string, status?: string) {
    return this.prisma.alert.findMany({
      where: { organizationId: orgId, ...(status ? { status: status as any } : {}) },
      include: { assignedTo: { select: { id: true, fullName: true, email: true } }, rule: { select: { id: true, name: true } } },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async getAlert(orgId: string, id: string) {
    const alert = await this.prisma.alert.findFirst({
      where: { id, organizationId: orgId },
      include: { assignedTo: { select: { id: true, fullName: true, email: true } }, rule: true,
        history: { orderBy: { createdAt: 'desc' }, include: { changedBy: { select: { id: true, fullName: true } } } } },
    });
    if (!alert) throw new NotFoundException('Alert not found.');
    return alert;
  }

  async updateAlert(orgId: string, userId: string, id: string, dto: UpdateAlertDto) {
    const current = await this.prisma.alert.findFirst({ where: { id, organizationId: orgId } });
    if (!current) throw new NotFoundException('Alert not found.');
    if (dto.assignedToId) {
      const assignee = await this.prisma.user.findFirst({ where: { id: dto.assignedToId, organizationId: orgId, status: 'ACTIVE' } });
      if (!assignee) throw new BadRequestException('Assignee must be an active user in your organization.');
    }
    const nextStatus = dto.status ?? current.status;
    const action = dto.assignedToId !== undefined && dto.assignedToId !== current.assignedToId ? 'ASSIGNED'
      : nextStatus === 'ACKNOWLEDGED' ? 'ACKNOWLEDGED' : nextStatus === 'INVESTIGATING' ? 'INVESTIGATING'
      : nextStatus === 'RESOLVED' ? 'RESOLVED' : nextStatus === 'OPEN' && current.status === 'RESOLVED' ? 'REOPENED' : null;
    const updated = await this.prisma.$transaction(async tx => {
      const row = await tx.alert.update({ where: { id }, data: {
        status: nextStatus, assignedToId: dto.assignedToId === undefined ? current.assignedToId : dto.assignedToId,
        resolvedAt: nextStatus === 'RESOLVED' ? new Date() : null,
      }});
      if (action || dto.note) await tx.alertHistory.create({ data: {
        alertId: id, action: action ?? 'ACKNOWLEDGED', fromStatus: current.status, toStatus: nextStatus,
        note: dto.note ?? null, assignedToId: dto.assignedToId ?? current.assignedToId, changedById: userId,
      }});
      return row;
    });
    return updated;
  }

  async history(orgId: string, id: string) {
    await this.getAlert(orgId, id);
    return this.prisma.alertHistory.findMany({ where: { alertId: id, alert: { organizationId: orgId } },
      include: { changedBy: { select: { id: true, fullName: true } } }, orderBy: { createdAt: 'desc' } });
  }

  async notifications(orgId: string, userId: string) {
    // Return recent read and unread notifications so the dashboard can act as a history center.
    // Organization and user scoping prevents notifications from leaking across workspaces.
    return this.prisma.inAppNotification.findMany({
      where: { organizationId: orgId, userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async markNotificationRead(orgId: string, userId: string, id: string) {
    const result = await this.prisma.inAppNotification.updateMany({ where: { id, organizationId: orgId, userId, readAt: null }, data: { readAt: new Date() } });
    if (!result.count) {
      const exists = await this.prisma.inAppNotification.findFirst({ where: { id, organizationId: orgId, userId } });
      if (!exists) throw new NotFoundException('Notification not found.');
    }
    return this.prisma.inAppNotification.findFirst({ where: { id, organizationId: orgId, userId } });
  }

  private async createAlert(orgId: string, data: {
    ruleId?: string; type: 'CONSUMPTION_THRESHOLD'|'BUDGET_WARNING'|'BUDGET_EXCEEDED';
    severity: 'INFO'|'WARNING'|'CRITICAL'; title: string; description: string;
    entityType: 'METER'|'BUILDING'|'DEPARTMENT'; entityId: string; observedValue?: number; thresholdValue?: number;
    periodStart?: Date; periodEnd?: Date; cooldownMinutes?: number;
  }) {
    const lockKey = `${orgId}:${data.ruleId ?? data.type}:${data.entityId}`;
    return this.prisma.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
      const open = await tx.alert.findFirst({ where: { organizationId: orgId, ...(data.ruleId ? { ruleId: data.ruleId } : { type: data.type }), entityType: data.entityType, entityId: data.entityId, status: { not: 'RESOLVED' } } });
      if (open) return null;
      const recent = await tx.alert.findFirst({ where: { organizationId: orgId, ...(data.ruleId ? { ruleId: data.ruleId } : { type: data.type }), entityType: data.entityType, entityId: data.entityId, createdAt: { gte: new Date(Date.now() - (data.cooldownMinutes ?? 1440) * 60000) } }, orderBy: { createdAt: 'desc' } });
      if (recent) return null;
      const alert = await tx.alert.create({ data: {
        organizationId: orgId, ruleId: data.ruleId ?? null, type: data.type, severity: data.severity,
        title: data.title, description: data.description, entityType: data.entityType, entityId: data.entityId,
        observedValue: data.observedValue ?? null, thresholdValue: data.thresholdValue ?? null,
        periodStart: data.periodStart ?? null, periodEnd: data.periodEnd ?? null,
      }});
      await tx.alertHistory.create({ data: { alertId: alert.id, action: 'CREATED', toStatus: 'OPEN', note: 'Automatically generated by threshold evaluation.', changedById: (await tx.user.findFirstOrThrow({ where: { organizationId: orgId, status: 'ACTIVE' }, select: { id: true } })).id } });
      const users = await tx.user.findMany({ where: { organizationId: orgId, status: 'ACTIVE' }, select: { id: true } });
      if (users.length) await tx.inAppNotification.createMany({ data: users.map(user => ({
        organizationId: orgId, userId: user.id, alertId: alert.id, title: alert.title, message: alert.description,
      })) });
      return alert;
    });
  }

  async evaluate(orgId: string) {
    const rules = await this.prisma.alertRule.findMany({ where: { organizationId: orgId, enabled: true } });
    let generated = 0;
    for (const rule of rules) {
      const start = periodStart(rule.period), end = new Date();
      const meterWhere: Prisma.ElectricityMeterWhereInput = rule.targetType === 'METER' ? { id: rule.meterId! }
        : rule.targetType === 'BUILDING' ? { buildingId: rule.buildingId! } : { departmentId: rule.departmentId! };
      const meters = await this.prisma.electricityMeter.findMany({ where: { organizationId: orgId, ...meterWhere }, select: { id: true, meterType: true, name: true, meterIdentifier: true } });
      if (!meters.length) continue;
      const readings = await this.prisma.meterReading.findMany({
        where: { organizationId: orgId, status: 'VALID', consumption: { not: null }, readingAt: { gte: start, lte: end }, meterId: { in: meters.map(m => m.id) } },
        select: { consumption: true, meterId: true },
      });
      const subIds = new Set(meters.filter(m => m.meterType === 'SUBMETER').map(m => m.id));
      const chosen = rule.targetType === 'METER' ? readings : subIds.size ? readings.filter(r => subIds.has(r.meterId)) : readings;
      const observed = chosen.reduce((sum, r) => sum + num(r.consumption), 0);
      if (observed < num(rule.threshold)) continue;
      const entityId = rule.targetType === 'METER' ? rule.meterId! : rule.targetType === 'BUILDING' ? rule.buildingId! : rule.departmentId!;
      const entityName = rule.targetType === 'METER' ? meters[0].name : rule.targetType === 'BUILDING'
        ? (await this.prisma.building.findFirst({ where: { id: entityId, organizationId: orgId }, select: { name: true } }))?.name ?? 'Building'
        : (await this.prisma.department.findFirst({ where: { id: entityId, organizationId: orgId }, select: { name: true } }))?.name ?? 'Department';
      const created = await this.createAlert(orgId, { ruleId: rule.id, type: 'CONSUMPTION_THRESHOLD', severity: rule.severity,
        title: `Energy threshold exceeded: ${entityName}`,
        description: `${rule.name}: recorded consumption ${observed.toFixed(2)} has reached or exceeded the configured threshold of ${num(rule.threshold)} for the ${rule.period.toLowerCase()} period.`,
        entityType: rule.targetType, entityId, observedValue: observed, thresholdValue: num(rule.threshold),
        periodStart: start, periodEnd: end, cooldownMinutes: rule.cooldownMinutes });
      if (created) generated++;
    }

    const budgets = await this.prisma.departmentEnergyBudget.findMany({ where: { organizationId: orgId, isActive: true }, include: { department: { select: { id: true, name: true } } } });
    for (const budget of budgets) {
      let actual = 0;
      if (budget.allocationMethod === 'PER_UNIT_TARIFF') {
        const readings = await this.prisma.meterReading.findMany({ where: { organizationId: orgId, status: 'VALID', consumption: { not: null }, readingAt: { gte: budget.periodStart, lte: budget.periodEnd }, meter: { organizationId: orgId, departmentId: budget.departmentId } }, select: { consumption: true, meter: { select: { meterType: true } } } });
        const sub = readings.filter(r => r.meter.meterType === 'SUBMETER');
        actual = (sub.length ? sub : readings).reduce((sum, r) => sum + num(r.consumption), 0) * num(budget.tariffRate);
      } else {
        const invoices = await this.prisma.utilityInvoice.findMany({ where: { organizationId: orgId, meter: { departmentId: budget.departmentId }, currency: budget.currency, billingPeriodStart: { lte: budget.periodEnd }, billingPeriodEnd: { gte: budget.periodStart } }, select: { totalAmount: true } });
        actual = invoices.reduce((sum, i) => sum + num(i.totalAmount), 0);
      }
      const utilization = num(budget.amount) > 0 ? actual / num(budget.amount) * 100 : 0;
      if (utilization < num(budget.warningThreshold)) continue;
      const exceeded = utilization >= 100;
      const created = await this.createAlert(orgId, { type: exceeded ? 'BUDGET_EXCEEDED' : 'BUDGET_WARNING',
        severity: exceeded ? 'CRITICAL' : 'WARNING', title: `Department budget ${exceeded ? 'exceeded' : 'approaching'}: ${budget.department.name}`,
        description: `${budget.name} is at ${utilization.toFixed(1)}% utilization (${actual.toFixed(2)} of ${num(budget.amount).toFixed(2)} ${budget.currency}).`,
        entityType: 'DEPARTMENT', entityId: budget.departmentId, observedValue: utilization, thresholdValue: exceeded ? 100 : num(budget.warningThreshold),
        periodStart: budget.periodStart, periodEnd: budget.periodEnd, cooldownMinutes: 1440 });
      if (created) generated++;
    }
    return { evaluatedRules: rules.length, evaluatedBudgets: budgets.length, generatedAlerts: generated };
  }
}
