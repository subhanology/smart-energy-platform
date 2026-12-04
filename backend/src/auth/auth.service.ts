import { ConflictException, Injectable, Logger, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { User } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

const BCRYPT_ROUNDS = 12;
const DAY_MS = 86_400_000;
/** Compared against when the e-mail is unknown, so response time does not reveal which accounts exist. */
const DUMMY_HASH = '$2b$12$oc6Ge0yPH4jK5WXvo5D/d.gdqiOdCN5RhtCjZaogbZG7GVeAD.c4u';

type SessionUser = Pick<User, 'id' | 'organizationId' | 'fullName' | 'email' | 'role'>;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  private sha256(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  private get refreshDays(): number {
    return this.config.get<number>('REFRESH_TOKEN_DAYS', 7);
  }

  private signAccessToken(user: Pick<User, 'id' | 'organizationId'>): Promise<string> {
    // Role and status are NOT embedded: the guard reads them fresh from the database.
    return this.jwt.signAsync({ sub: user.id, organizationId: user.organizationId });
  }

  private async openSession(userId: string) {
    const refreshToken = randomBytes(48).toString('hex');
    const expiresAt = new Date(Date.now() + this.refreshDays * DAY_MS);
    await this.prisma.refreshSession.create({ data: { userId, tokenHash: this.sha256(refreshToken), expiresAt } });
    return { refreshToken, expiresAt };
  }

  private toSessionUser(u: SessionUser) {
    return { id: u.id, organizationId: u.organizationId, fullName: u.fullName, email: u.email, role: u.role };
  }

  async register(dto: RegisterDto) {
    if (await this.prisma.user.findUnique({ where: { email: dto.email } })) {
      throw new ConflictException({
        code: 'CONFLICT',
        message: 'An account with this e-mail already exists.',
        details: [{ field: 'email', message: 'This e-mail is already registered.' }],
      });
    }
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    // The person who creates the workspace is its first organization user.
    const { org, user } = await this.prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          name: dto.organizationName,
          organizationType: dto.organizationType,
          country: dto.country,
          contactEmail: dto.email,
        },
      });
      const user = await tx.user.create({
        data: { organizationId: org.id, fullName: dto.fullName, email: dto.email, passwordHash, role: 'ORGANIZATION_USER' },
        select: { id: true, organizationId: true, fullName: true, email: true, role: true },
      });
      return { org, user };
    });

    const session = await this.openSession(user.id);
    return {
      user: this.toSessionUser(user),
      organization: { id: org.id, name: org.name },
      accessToken: await this.signAccessToken(user),
      ...session,
    };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: { organization: { select: { id: true, name: true } } },
    });
    const passwordOk = await bcrypt.compare(dto.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || user.status !== 'ACTIVE' || !passwordOk) {
      throw new UnauthorizedException('Invalid e-mail or password.');
    }
    const session = await this.openSession(user.id);
    return {
      user: this.toSessionUser(user),
      organization: user.organization,
      accessToken: await this.signAccessToken(user),
      ...session,
    };
  }

  /** Rotates the refresh token: the presented one is revoked and a new one issued. */
  async refresh(rawToken?: string) {
    const expired = () => new UnauthorizedException('Your session has expired. Please sign in again.');
    if (!rawToken) throw expired();

    const old = await this.prisma.refreshSession.findUnique({
      where: { tokenHash: this.sha256(rawToken) },
      include: { user: { include: { organization: { select: { id: true, name: true } } } } },
    });
    if (!old || old.revokedAt || old.expiresAt <= new Date() || old.user.status !== 'ACTIVE') throw expired();

    const rotated = await this.prisma.$transaction(async (tx) => {
      // Atomic "claim": only one concurrent request can revoke this token.
      const claimed = await tx.refreshSession.updateMany({
        where: { id: old.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (claimed.count !== 1) throw expired();

      const refreshToken = randomBytes(48).toString('hex');
      const expiresAt = new Date(Date.now() + this.refreshDays * DAY_MS);
      await tx.refreshSession.create({ data: { userId: old.userId, tokenHash: this.sha256(refreshToken), expiresAt } });
      return { refreshToken, expiresAt };
    });

    return {
      user: this.toSessionUser(old.user),
      organization: old.user.organization,
      accessToken: await this.signAccessToken(old.user),
      ...rotated,
    };
  }

  async logout(rawToken?: string): Promise<void> {
    if (!rawToken) return;
    await this.prisma.refreshSession.updateMany({
      where: { tokenHash: this.sha256(rawToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async me(userId: string, organizationId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, organizationId, status: 'ACTIVE' },
      select: {
        id: true, organizationId: true, fullName: true, email: true, contactDetails: true, role: true,
        organization: { select: { id: true, name: true, organizationType: true, country: true } },
      },
    });
    if (!user) throw new UnauthorizedException('Your session has expired. Please sign in again.');
    return user;
  }

  /** Always answers identically, whether or not the account exists (no user enumeration). */
  async forgotPassword(dto: ForgotPasswordDto) {
    const response = { message: 'If an account exists for that e-mail, reset instructions have been sent.' };
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user || user.status !== 'ACTIVE') return response;

    const token = randomBytes(32).toString('hex');
    const minutes = this.config.get<number>('PASSWORD_RESET_MINUTES', 30);

    await this.prisma.$transaction([
      this.prisma.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } }),
      this.prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash: this.sha256(token), expiresAt: new Date(Date.now() + minutes * 60_000) },
      }),
    ]);

    // No mail provider yet (planned with notifications). In local development ONLY, print the link
    // to the server console. It is never placed in the HTTP response, and this is fail-closed:
    // any NODE_ENV other than exactly "development" prints nothing.
    if (this.config.get('NODE_ENV') === 'development') {
      const base = this.config.get<string>('FRONTEND_URL', 'http://localhost:5173');
      this.logger.warn(`[DEV ONLY] Password reset link for ${user.email}: ${base}/reset-password?token=${token}`);
    }
    return response;
  }

  async resetPassword(token: string, newPassword: string) {
    const record = await this.prisma.passwordResetToken.findUnique({ where: { tokenHash: this.sha256(token) } });
    if (!record || record.usedAt || record.expiresAt <= new Date()) {
      throw new BadRequestException('This reset link is invalid or has expired. Please request a new one.');
    }
    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      if (claimed.count !== 1) {
        throw new BadRequestException('This reset link is invalid or has expired. Please request a new one.');
      }
      await tx.user.update({ where: { id: record.userId }, data: { passwordHash } });
      // Signing out everywhere is the safe default after a password change.
      await tx.refreshSession.updateMany({ where: { userId: record.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    });
    return { message: 'Your password has been reset. Please sign in.' };
  }
}
