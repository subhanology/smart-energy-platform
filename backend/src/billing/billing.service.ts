import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { ReconcileInvoiceDto } from './dto/reconcile-invoice.dto';

const num = (v: Prisma.Decimal | null | undefined) => v ? Number(v.toString()) : 0;
const invoiceInclude = {
  building: { select: { id: true, name: true, code: true } },
  payments: { orderBy: { paymentDate: 'desc' as const } },
};

@Injectable()
export class BillingService {
  constructor(private readonly prisma: PrismaService) {}

  private async findInvoice(organizationId: string, id: string) {
    const invoice = await this.prisma.utilityInvoice.findFirst({ where: { id, organizationId }, include: invoiceInclude });
    if (!invoice) throw new NotFoundException('Invoice not found in your organization.');
    return invoice;
  }

  private present(invoice: any) {
    const paidAmount = invoice.payments.reduce((sum: number, p: any) => sum + num(p.amount), 0);
    const total = num(invoice.totalAmount);
    const outstanding = Math.max(0, Number((total - paidAmount).toFixed(2)));
    const dueDay = new Date(invoice.dueDate); dueDay.setHours(0, 0, 0, 0);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const paymentStatus = outstanding <= 0.009 ? 'PAID' : dueDay < today ? 'OVERDUE' : paidAmount > 0 ? 'PARTIALLY_PAID' : 'PENDING';
    return { ...invoice, billedUnits: num(invoice.billedUnits), energyCharges: num(invoice.energyCharges), taxes: num(invoice.taxes), otherCharges: num(invoice.otherCharges), totalAmount: total, recordedConsumption: invoice.recordedConsumption === null ? null : num(invoice.recordedConsumption), consumptionDifference: invoice.consumptionDifference === null ? null : num(invoice.consumptionDifference), paidAmount: Number(paidAmount.toFixed(2)), outstandingAmount: outstanding, paymentStatus };
  }

  async summary(organizationId: string) {
    const invoices = await this.prisma.utilityInvoice.findMany({ where: { organizationId }, include: { payments: true }, orderBy: { dueDate: 'asc' } });
    const rows = invoices.map((i) => this.present(i));
    const byCurrency = new Map<string, { currency: string; totalInvoiced: number; totalPaid: number; outstanding: number }>();
    for (const row of rows) {
      const item = byCurrency.get(row.currency) ?? { currency: row.currency, totalInvoiced: 0, totalPaid: 0, outstanding: 0 };
      item.totalInvoiced += row.totalAmount; item.totalPaid += row.paidAmount; item.outstanding += row.outstandingAmount; byCurrency.set(row.currency, item);
    }
    const totalsByCurrency = [...byCurrency.values()].map((x) => ({ ...x, totalInvoiced: Number(x.totalInvoiced.toFixed(2)), totalPaid: Number(x.totalPaid.toFixed(2)), outstanding: Number(x.outstanding.toFixed(2)) }));
    const primary = totalsByCurrency.length === 1 ? totalsByCurrency[0] : null;
    return {
      invoiceCount: rows.length,
      totalInvoiced: primary?.totalInvoiced ?? null,
      totalPaid: primary?.totalPaid ?? null,
      outstanding: primary?.outstanding ?? null,
      totalsByCurrency,
      overdueCount: rows.filter((i) => i.paymentStatus === 'OVERDUE').length,
      pendingCount: rows.filter((i) => i.paymentStatus === 'PENDING' || i.paymentStatus === 'PARTIALLY_PAID').length,
      currency: primary?.currency ?? (totalsByCurrency.length ? 'Multiple' : 'PKR'),
    };
  }

  async list(organizationId: string, status?: string) {
    const invoices = await this.prisma.utilityInvoice.findMany({ where: { organizationId }, include: invoiceInclude, orderBy: [{ dueDate: 'desc' }, { createdAt: 'desc' }] });
    const rows = invoices.map((i) => this.present(i));
    return status ? rows.filter((i) => i.paymentStatus === status || i.reconciliationStatus === status) : rows;
  }

  async get(organizationId: string, id: string) {
    return this.present(await this.findInvoice(organizationId, id));
  }

  async create(organizationId: string, dto: CreateInvoiceDto) {
    const start = new Date(dto.billingPeriodStart), end = new Date(dto.billingPeriodEnd), due = new Date(dto.dueDate);
    if (/^\d{4}-\d{2}-\d{2}$/.test(dto.billingPeriodEnd)) end.setUTCHours(23, 59, 59, 999);
    if (start > end) throw new BadRequestException('Billing period start must be before its end.');
    const taxes = dto.taxes ?? 0, otherCharges = dto.otherCharges ?? 0;
    const total = Number((dto.energyCharges + taxes + otherCharges).toFixed(2));
    if (dto.buildingId) {
      const building = await this.prisma.building.findFirst({ where: { id: dto.buildingId, organizationId } });
      if (!building) throw new BadRequestException('Choose a building from your organization.');
    }
    if (dto.meterId) {
      const meter = await this.prisma.electricityMeter.findFirst({ where: { id: dto.meterId, organizationId } });
      if (!meter) throw new BadRequestException('Choose a meter from your organization.');
      if (dto.buildingId && meter.buildingId !== dto.buildingId) throw new BadRequestException('The selected meter does not belong to the selected building.');
      if (meter.unit !== (dto.unit ?? 'kWh')) throw new BadRequestException(`The selected meter uses ${meter.unit}; invoice unit must match.`);
    }
    try {
      const created = await this.prisma.utilityInvoice.create({ data: {
        organizationId, invoiceNumber: dto.invoiceNumber, provider: dto.provider,
        billingPeriodStart: start, billingPeriodEnd: end, billedUnits: dto.billedUnits,
        unit: dto.unit ?? 'kWh', energyCharges: dto.energyCharges, taxes, otherCharges,
        totalAmount: total, currency: (dto.currency ?? 'PKR').toUpperCase(),
        issueDate: dto.issueDate ? new Date(dto.issueDate) : null, dueDate: due,
        buildingId: dto.buildingId ?? null, meterId: dto.meterId ?? null, notes: dto.notes ?? null,
      }, include: invoiceInclude });
      return this.present(created);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('An invoice with this number already exists in your organization.');
      throw error;
    }
  }

  async reconcile(organizationId: string, id: string, dto: ReconcileInvoiceDto) {
    const invoice = await this.findInvoice(organizationId, id);
    const meterFilter: Prisma.ElectricityMeterWhereInput = invoice.meterId
      ? { id: invoice.meterId }
      : { buildingId: invoice.buildingId ?? undefined, meterType: 'MAIN' };
    if (!invoice.meterId && !invoice.buildingId) throw new BadRequestException('Choose a building or a specific meter on the invoice before reconciling consumption.');
    const records = await this.prisma.meterReading.findMany({
      where: { organizationId, status: 'VALID', consumption: { not: null }, readingAt: { gt: invoice.billingPeriodStart, lte: invoice.billingPeriodEnd }, meter: { organizationId, unit: invoice.unit, ...meterFilter } },
      select: { consumption: true },
    });
    const recorded = records.reduce((s, r) => s + num(r.consumption), 0);
    const diff = Number((num(invoice.billedUnits) - recorded).toFixed(4));
    const saved = await this.prisma.utilityInvoice.update({ where: { id: invoice.id }, data: {
      recordedConsumption: recorded, consumptionDifference: diff,
      reconciliationStatus: dto.status === 'REVIEWED' ? 'REVIEWED' : Math.abs(diff) < 0.0001 ? 'MATCHED' : 'DISCREPANCY',
      reconciliationNotes: dto.notes ?? (Math.abs(diff) < 0.0001 ? 'Invoice units match recorded consumption.' : 'Consumption discrepancy requires investigation.'),
      reconciledAt: new Date(),
    }, include: invoiceInclude });
    return { ...this.present(saved), reconciliation: { billedUnits: num(invoice.billedUnits), recordedConsumption: recorded, difference: diff, intervalCount: records.length, note: 'Building-level reconciliation sums MAIN meters only to avoid double-counting submeters. A meter-specific invoice uses that meter only.' } };
  }

  async addPayment(organizationId: string, invoiceId: string, dto: CreatePaymentDto) {
    await this.findInvoice(organizationId, invoiceId);
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "UtilityInvoice" WHERE "id" = ${invoiceId}::uuid AND "organizationId" = ${organizationId}::uuid FOR UPDATE`;
      const invoice = await tx.utilityInvoice.findFirst({ where: { id: invoiceId, organizationId }, include: { payments: true } });
      if (!invoice) throw new NotFoundException('Invoice not found in your organization.');
      const paid = invoice.payments.reduce((s, p) => s + num(p.amount), 0);
      const outstanding = Number((num(invoice.totalAmount) - paid).toFixed(2));
      if (dto.amount > outstanding + 0.009) throw new BadRequestException(`Payment exceeds the outstanding balance of ${outstanding.toFixed(2)} ${invoice.currency}.`);
      await tx.invoicePayment.create({ data: { invoiceId, amount: dto.amount, paymentDate: new Date(dto.paymentDate), reference: dto.reference ?? null, method: dto.method ?? null, notes: dto.notes ?? null } });
    });
    return this.get(organizationId, invoiceId);
  }

  async attach(organizationId: string, invoiceId: string, file: { originalname: string; filename: string; mimetype: string }) {
    await this.findInvoice(organizationId, invoiceId);
    const updated = await this.prisma.utilityInvoice.update({ where: { id: invoiceId }, data: { attachmentOriginalName: file.originalname, attachmentStorageName: file.filename, attachmentMimeType: file.mimetype }, include: invoiceInclude });
    return this.present(updated);
  }

  async attachment(organizationId: string, invoiceId: string) {
    const invoice = await this.prisma.utilityInvoice.findFirst({ where: { id: invoiceId, organizationId }, select: { attachmentOriginalName: true, attachmentStorageName: true, attachmentMimeType: true } });
    if (!invoice?.attachmentStorageName) throw new NotFoundException('No invoice document is attached.');
    return invoice;
  }
}
