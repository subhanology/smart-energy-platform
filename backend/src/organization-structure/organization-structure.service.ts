import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBuildingDto } from './dto/create-building.dto';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateBuildingDto } from './dto/update-building.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';

const BUILDING_REF = { select: { id: true, name: true, code: true } } as const;

const duplicateCode = (what: string) =>
  new ConflictException({
    code: 'CONFLICT',
    message: `A ${what} with this code already exists in your organization.`,
    details: [{ field: 'code', message: 'This code is already in use.' }],
  });

@Injectable()
export class OrganizationStructureService {
  constructor(private readonly prisma: PrismaService) { }

  /* ------------------------------------------------------------ buildings */

  listBuildings(organizationId: string) {
    return this.prisma.building.findMany({
      where: { organizationId },
      include: { _count: { select: { departments: true, meters: true } } },
      orderBy: { name: 'asc' },
    });
  }

  private async findBuilding(organizationId: string, id: string) {
    const building = await this.prisma.building.findFirst({ where: { id, organizationId } });
    if (!building) throw new NotFoundException('Building not found in your organization.');
    return building;
  }

  async createBuilding(organizationId: string, dto: CreateBuildingDto) {
    if (await this.prisma.building.findFirst({ where: { organizationId, code: dto.code } })) throw duplicateCode('building');
    return this.prisma.building.create({ data: { ...dto, organizationId } });
  }

  async updateBuilding(organizationId: string, id: string, dto: UpdateBuildingDto) {
    await this.findBuilding(organizationId, id);
    if (dto.code) {
      const dup = await this.prisma.building.findFirst({ where: { organizationId, code: dto.code, id: { not: id } } });
      if (dup) throw duplicateCode('building');
    }
    return this.prisma.building.update({ where: { id }, data: dto });
  }

  async setBuildingStatus(organizationId: string, id: string, status: 'ACTIVE' | 'INACTIVE') {
    await this.findBuilding(organizationId, id);
    if (status === 'INACTIVE') {
      const activeMeters = await this.prisma.electricityMeter.count({
        where: { organizationId, buildingId: id, status: { not: 'INACTIVE' } },
      });
      if (activeMeters > 0) {
        throw new ConflictException('Deactivate or move this building\u2019s meters before deactivating the building.');
      }
    }
    return this.prisma.building.update({ where: { id }, data: { status } });
  }


  /** Permanently delete only when no records depend on this building. Historical/financial data is never cascaded. */
  async deleteBuilding(organizationId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const building = await tx.building.findFirst({ where: { id, organizationId } });
      if (!building) throw new NotFoundException('Building not found in your organization.');

      const [departments, meters, alertRules, invoices, alerts] = await Promise.all([
        tx.department.count({ where: { organizationId, buildingId: id } }),
        tx.electricityMeter.count({ where: { organizationId, buildingId: id } }),
        tx.alertRule.count({ where: { organizationId, buildingId: id } }),
        tx.utilityInvoice.count({
          where: {
            organizationId,
            meter: { is: { buildingId: id } },
          },
        }),
        tx.alert.count({ where: { organizationId, entityType: 'BUILDING', entityId: id } }),
      ]);
      const dependencies = [
        departments && `${departments} department(s)`,
        meters && `${meters} meter(s)`,
        alertRules && `${alertRules} alert rule(s)`,
        invoices && `${invoices} utility invoice(s)`,
        alerts && `${alerts} alert record(s)`,
      ].filter(Boolean);
      if (dependencies.length) {
        throw new ConflictException({
          code: 'DEPENDENCIES_EXIST',
          message: 'This building cannot be permanently deleted because it has dependent records. Reassign or remove those records first.',
          details: [{ field: 'id', message: `Dependencies: ${dependencies.join(', ')}.` }],
        });
      }
      await tx.building.delete({ where: { id } });
      return { id, deleted: true };
    });
  }

  /* ---------------------------------------------------------- departments */

  listDepartments(organizationId: string) {
    return this.prisma.department.findMany({
      where: { organizationId },
      include: { building: BUILDING_REF, _count: { select: { meters: true } } },
      orderBy: { name: 'asc' },
    });
  }

  private async findDepartment(organizationId: string, id: string) {
    const department = await this.prisma.department.findFirst({ where: { id, organizationId } });
    if (!department) throw new NotFoundException('Department not found in your organization.');
    return department;
  }

  private async assertActiveBuilding(organizationId: string, buildingId?: string | null) {
    if (!buildingId) return;
    const building = await this.prisma.building.findFirst({ where: { id: buildingId, organizationId, status: 'ACTIVE' } });
    if (!building) throw new BadRequestException('Choose an active building from your organization.');
  }

  async createDepartment(organizationId: string, dto: CreateDepartmentDto) {
    await this.assertActiveBuilding(organizationId, dto.buildingId);
    if (await this.prisma.department.findFirst({ where: { organizationId, code: dto.code } })) {
      throw duplicateCode('department');
    }
    return this.prisma.department.create({
      data: { ...dto, buildingId: dto.buildingId ?? null, organizationId },
      include: { building: BUILDING_REF },
    });
  }

  async updateDepartment(organizationId: string, id: string, dto: UpdateDepartmentDto) {
    const department = await this.findDepartment(organizationId, id);

    if (dto.buildingId !== undefined && dto.buildingId !== department.buildingId) {
      await this.assertActiveBuilding(organizationId, dto.buildingId);
      if (dto.buildingId) {
        // Meters already assigned to this department must live in the department's building.
        const stray = await this.prisma.electricityMeter.count({
          where: { organizationId, departmentId: id, buildingId: { not: dto.buildingId } },
        });
        if (stray > 0) {
          throw new ConflictException('This department has meters in another building. Move or reassign them first.');
        }
      }
    }
    if (dto.code) {
      const dup = await this.prisma.department.findFirst({ where: { organizationId, code: dto.code, id: { not: id } } });
      if (dup) throw duplicateCode('department');
    }
    return this.prisma.department.update({ where: { id }, data: dto, include: { building: BUILDING_REF } });
  }

  async setDepartmentStatus(organizationId: string, id: string, status: 'ACTIVE' | 'INACTIVE') {
    await this.findDepartment(organizationId, id);
    if (status === 'INACTIVE') {
      const activeMeters = await this.prisma.electricityMeter.count({
        where: { organizationId, departmentId: id, status: { not: 'INACTIVE' } },
      });
      if (activeMeters > 0) {
        throw new ConflictException('Reassign or deactivate this department\u2019s meters before deactivating it.');
      }
    }
    return this.prisma.department.update({ where: { id }, data: { status }, include: { building: BUILDING_REF } });
  }


  /** Permanently delete only when no records depend on this department. */
  async deleteDepartment(organizationId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const department = await tx.department.findFirst({ where: { id, organizationId } });
      if (!department) throw new NotFoundException('Department not found in your organization.');

      const [meters, invoices, budgets, alertRules, alerts] = await Promise.all([
        tx.electricityMeter.count({ where: { organizationId, departmentId: id } }),
        tx.utilityInvoice.count({
          where: {
            organizationId,
            meter: { is: { departmentId: id } },
          },
        }),
        tx.departmentEnergyBudget.count({ where: { organizationId, departmentId: id } }),
        tx.alertRule.count({ where: { organizationId, departmentId: id } }),
        tx.alert.count({ where: { organizationId, entityType: 'DEPARTMENT', entityId: id } }),
      ]);
      const dependencies = [
        meters && `${meters} meter(s)`,
        invoices && `${invoices} utility invoice(s)`,
        budgets && `${budgets} energy budget(s)`,
        alertRules && `${alertRules} alert rule(s)`,
        alerts && `${alerts} alert record(s)`,
      ].filter(Boolean);
      if (dependencies.length) {
        throw new ConflictException({
          code: 'DEPENDENCIES_EXIST',
          message: 'This department cannot be permanently deleted because it has dependent records. Reassign or remove those records first.',
          details: [{ field: 'id', message: `Dependencies: ${dependencies.join(', ')}.` }],
        });
      }
      await tx.department.delete({ where: { id } });
      return { id, deleted: true };
    });
  }


}
