import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

const USER_SELECT = {
  id: true,
  fullName: true,
  email: true,
  contactDetails: true,
  role: true,
  status: true,
  createdAt: true,
  department: { select: { id: true, name: true } },
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  list(organizationId: string) {
    return this.prisma.user.findMany({
      where: { organizationId },
      select: USER_SELECT,
      orderBy: [{ status: 'asc' }, { fullName: 'asc' }],
    });
  }

  private async findInOrg(organizationId: string, id: string) {
    const user = await this.prisma.user.findFirst({ where: { id, organizationId } });
    if (!user) throw new NotFoundException('User not found in your organization.');
    return user;
  }

  private emailTaken(): ConflictException {
    return new ConflictException({
      code: 'CONFLICT',
      message: 'That e-mail is already in use.',
      details: [{ field: 'email', message: 'This e-mail is already registered.' }],
    });
  }

  async create(organizationId: string, dto: CreateUserDto) {
    if (await this.prisma.user.findUnique({ where: { email: dto.email } })) throw this.emailTaken();
    return this.prisma.user.create({
      data: {
        organizationId,
        fullName: dto.fullName,
        email: dto.email,
        role: 'ORGANIZATION_USER',
        contactDetails: dto.contactDetails,
        passwordHash: await bcrypt.hash(dto.temporaryPassword, 12),
      },
      select: USER_SELECT,
    });
  }

  async update(organizationId: string, id: string, dto: UpdateUserDto) {
    const user = await this.findInOrg(organizationId, id);

    if (dto.email && dto.email !== user.email) {
      if (await this.prisma.user.findFirst({ where: { email: dto.email, id: { not: id } } })) throw this.emailTaken();
    }
    return this.prisma.user.update({ where: { id }, data: dto, select: USER_SELECT });
  }

  async deactivate(organizationId: string, actorId: string, id: string) {
    if (id === actorId) throw new ForbiddenException('You cannot deactivate your own account.');
    const user = await this.findInOrg(organizationId, id);

    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id }, data: { status: 'INACTIVE' } }),
      this.prisma.refreshSession.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    return this.prisma.user.findUniqueOrThrow({ where: { id }, select: USER_SELECT });
  }

  async reactivate(organizationId: string, id: string) {
    await this.findInOrg(organizationId, id);
    return this.prisma.user.update({ where: { id }, data: { status: 'ACTIVE' }, select: USER_SELECT });
  }
}
