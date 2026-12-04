import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateOrganizationDto } from './dto/update-organization.dto';

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(organizationId: string) {
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      include: { _count: { select: { users: true, buildings: true, departments: true, meters: true } } },
    });
    if (!organization) throw new NotFoundException('Organization not found.');
    return organization;
  }

  async update(organizationId: string, dto: UpdateOrganizationDto) {
    await this.get(organizationId);
    return this.prisma.organization.update({
      where: { id: organizationId },
      data: dto,
      include: { _count: { select: { users: true, buildings: true, departments: true, meters: true } } },
    });
  }
}
