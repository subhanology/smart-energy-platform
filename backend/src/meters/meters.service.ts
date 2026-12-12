import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { MeterStatus, MeterType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMeterDto } from './dto/create-meter.dto';
import { ListMetersQueryDto } from './dto/list-meters-query.dto';
import { UpdateMeterDto } from './dto/update-meter.dto';

const INCLUDE = {
  building: { select: { id: true, name: true, code: true } },
  department: { select: { id: true, name: true, code: true } },
  parentMeter: { select: { id: true, name: true, meterIdentifier: true } },
  subMeters: { select: { id: true, name: true, meterIdentifier: true, status: true } },
} satisfies Prisma.ElectricityMeterInclude;

interface Links {
  buildingId: string;
  departmentId: string | null;
  parentMeterId: string | null;
  meterType: MeterType;
}

@Injectable()
export class MetersService {
  constructor(private readonly prisma: PrismaService) {}

  private async find(organizationId: string, id: string) {
    const meter = await this.prisma.electricityMeter.findFirst({ where: { id, organizationId } });
    if (!meter) throw new NotFoundException('Meter not found in your organization.');
    return meter;
  }

  /** Every relationship a meter can have must stay inside the organization and be internally consistent. */
  private async validateLinks(organizationId: string, l: Links, currentId?: string) {
    const building = await this.prisma.building.findFirst({ where: { id: l.buildingId, organizationId, status: 'ACTIVE' } });
    if (!building) throw new BadRequestException('Choose an active building from your organization.');

    if (l.departmentId) {
      const dept = await this.prisma.department.findFirst({ where: { id: l.departmentId, organizationId, status: 'ACTIVE' } });
      if (!dept) throw new BadRequestException('Choose an active department from your organization.');
      if (dept.buildingId && dept.buildingId !== l.buildingId) {
        throw new BadRequestException('That department belongs to a different building.');
      }
    }
    if (l.meterType === 'MAIN' && l.parentMeterId) throw new BadRequestException('A main meter cannot have a parent meter.');
    if (l.meterType === 'SUBMETER' && !l.parentMeterId) throw new BadRequestException('A submeter must be linked to a parent main meter.');

    if (l.parentMeterId) {
      if (l.parentMeterId === currentId) throw new BadRequestException('A meter cannot be its own parent.');
      const parent = await this.prisma.electricityMeter.findFirst({ where: { id: l.parentMeterId, organizationId, status: 'ACTIVE' } });
      if (!parent) throw new BadRequestException('Choose an active parent meter from your organization.');
      if (parent.meterType !== 'MAIN') throw new BadRequestException('A submeter must be attached directly to a main meter.');
      if (parent.buildingId !== l.buildingId) throw new BadRequestException('A submeter must be in the same building as its parent meter.');
    }
  }

  list(organizationId: string, q: ListMetersQueryDto) {
    const where: Prisma.ElectricityMeterWhereInput = {
      organizationId,
      ...(q.buildingId && { buildingId: q.buildingId }),
      ...(q.departmentId && { departmentId: q.departmentId }),
      ...(q.type && { meterType: q.type }),
      ...(q.status && { status: q.status }),
      ...(q.search && {
        OR: [
          { name: { contains: q.search, mode: 'insensitive' } },
          { meterIdentifier: { contains: q.search, mode: 'insensitive' } },
        ],
      }),
    };
    return this.prisma.electricityMeter.findMany({
      where,
      include: INCLUDE,
      orderBy: [{ building: { name: 'asc' } }, { name: 'asc' }],
    });
  }

  async get(organizationId: string, id: string) {
    const meter = await this.prisma.electricityMeter.findFirst({ where: { id, organizationId }, include: INCLUDE });
    if (!meter) throw new NotFoundException('Meter not found in your organization.');

    const [latestValidReading, recentReadings] = await Promise.all([
      this.prisma.meterReading.findFirst({ where: { organizationId, meterId: id, status: 'VALID' }, orderBy: { readingAt: 'desc' } }),
      this.prisma.meterReading.findMany({
        where: { organizationId, meterId: id },
        orderBy: { readingAt: 'desc' },
        take: 20,
        select: { id: true, readingValue: true, readingAt: true, status: true, consumption: true },
      }),
    ]);
    return { ...meter, latestValidReading, recentReadings };
  }

  async create(organizationId: string, dto: CreateMeterDto) {
    if (await this.prisma.electricityMeter.findFirst({ where: { organizationId, meterIdentifier: dto.meterIdentifier } })) {
      throw this.duplicateIdentifier();
    }
    await this.validateLinks(organizationId, {
      buildingId: dto.buildingId,
      departmentId: dto.departmentId ?? null,
      parentMeterId: dto.parentMeterId ?? null,
      meterType: dto.meterType,
    });
    return this.prisma.electricityMeter.create({
      data: {
        organizationId,
        meterIdentifier: dto.meterIdentifier,
        name: dto.name,
        meterType: dto.meterType,
        buildingId: dto.buildingId,
        departmentId: dto.departmentId ?? null,
        parentMeterId: dto.parentMeterId ?? null,
        installationDate: dto.installationDate ? new Date(dto.installationDate) : null,
        unit: dto.unit || 'kWh',
        multiplier: dto.multiplier ?? 1,
        notes: dto.notes ?? null,
      },
      include: INCLUDE,
    });
  }

  async update(organizationId: string, id: string, dto: UpdateMeterDto) {
    const existing = await this.find(organizationId, id);

    const next: Links = {
      buildingId: dto.buildingId ?? existing.buildingId,
      departmentId: dto.departmentId === undefined ? existing.departmentId : dto.departmentId,
      parentMeterId: dto.parentMeterId === undefined ? existing.parentMeterId : dto.parentMeterId,
      meterType: dto.meterType ?? existing.meterType,
    };
    // Switching to MAIN must drop the parent; the UI sends only the type.
    if (next.meterType === 'MAIN' && dto.parentMeterId === undefined) next.parentMeterId = null;

    await this.validateLinks(organizationId, next, id);

    const movesBuilding = next.buildingId !== existing.buildingId;
    const changesType = next.meterType !== existing.meterType;
    if ((movesBuilding || changesType) && existing.meterType === 'MAIN') {
      const children = await this.prisma.electricityMeter.count({ where: { organizationId, parentMeterId: id } });
      if (children > 0) {
        throw new ConflictException('This main meter has submeters. Reassign them before changing its type or building.');
      }
    }
    if (dto.unit && dto.unit !== existing.unit) {
      const readings = await this.prisma.meterReading.count({ where: { organizationId, meterId: id } });
      if (readings > 0) throw new ConflictException('The unit cannot be changed once readings have been recorded.');
    }
    if (dto.multiplier !== undefined && dto.multiplier !== Number(existing.multiplier.toString())) {
      const readings = await this.prisma.meterReading.count({ where: { organizationId, meterId: id } });
      if (readings > 0) throw new ConflictException('The multiplier cannot be changed once readings have been recorded. Create a new meter or use a controlled meter replacement workflow.');
    }
    if (dto.meterIdentifier && dto.meterIdentifier !== existing.meterIdentifier) {
      const dup = await this.prisma.electricityMeter.findFirst({
        where: { organizationId, meterIdentifier: dto.meterIdentifier, id: { not: id } },
      });
      if (dup) throw this.duplicateIdentifier();
    }

    return this.prisma.electricityMeter.update({
      where: { id },
      data: {
        meterIdentifier: dto.meterIdentifier,
        name: dto.name,
        unit: dto.unit,
        multiplier: dto.multiplier,
        notes: dto.notes,
        meterType: next.meterType,
        buildingId: next.buildingId,
        departmentId: next.departmentId,
        parentMeterId: next.parentMeterId,
        installationDate: dto.installationDate === undefined ? undefined : dto.installationDate ? new Date(dto.installationDate) : null,
      },
      include: INCLUDE,
    });
  }

  async setStatus(organizationId: string, id: string, status: MeterStatus) {
    const meter = await this.find(organizationId, id);

    if (status === 'INACTIVE') {
      const activeChildren = await this.prisma.electricityMeter.count({
        where: { organizationId, parentMeterId: id, status: 'ACTIVE' },
      });
      if (activeChildren > 0) throw new ConflictException('Deactivate this meter\u2019s active submeters first.');
    }
    if (status === 'ACTIVE' && meter.parentMeterId) {
      const parent = await this.prisma.electricityMeter.findFirst({ where: { id: meter.parentMeterId, organizationId } });
      if (parent?.status !== 'ACTIVE') throw new ConflictException('Activate the parent meter before activating this submeter.');
    }
    return this.prisma.electricityMeter.update({ where: { id }, data: { status }, include: INCLUDE });
  }


  /** Permanently delete only when no historical or operational records reference this meter. */
  async delete(organizationId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const meter = await tx.electricityMeter.findFirst({ where: { id, organizationId } });
      if (!meter) throw new NotFoundException('Meter not found in your organization.');

      const [readings, alertRules, subMeters, invoices, alerts] = await Promise.all([
        tx.meterReading.count({ where: { organizationId, meterId: id } }),
        tx.alertRule.count({ where: { organizationId, meterId: id } }),
        tx.electricityMeter.count({ where: { organizationId, parentMeterId: id } }),
        tx.utilityInvoice.count({ where: { organizationId, meterId: id } }),
        tx.alert.count({ where: { organizationId, entityType: 'METER', entityId: id } }),
      ]);
      const dependencies = [
        readings && `${readings} reading(s)`,
        alertRules && `${alertRules} alert rule(s)`,
        subMeters && `${subMeters} submeter(s)`,
        invoices && `${invoices} utility invoice(s)`,
        alerts && `${alerts} alert record(s)`,
      ].filter(Boolean);
      if (dependencies.length) {
        throw new ConflictException({
          code: 'DEPENDENCIES_EXIST',
          message: 'This meter cannot be permanently deleted because it has dependent records. Historical readings and related records are preserved. Reassign or remove dependencies first.',
          details: [{ field: 'id', message: `Dependencies: ${dependencies.join(', ')}.` }],
        });
      }
      await tx.electricityMeter.delete({ where: { id } });
      return { id, deleted: true };
    });
  }

  private duplicateIdentifier() {
    return new ConflictException({
      code: 'CONFLICT',
      message: 'A meter with this ID already exists in your organization.',
      details: [{ field: 'meterIdentifier', message: 'This meter ID is already in use.' }],
    });
  }
}
