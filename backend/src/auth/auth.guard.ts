import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC_KEY } from '../common/decorators/public.decorator';
import { PrismaService } from '../prisma/prisma.service';

interface AccessTokenPayload {
  sub: string;
  organizationId: string;
}

/**
 * Registered globally (APP_GUARD): every route requires a valid access token
 * unless it is explicitly marked @Public(). New modules are therefore secure by default.
 *
 * The user's role/status is re-read from the database on each request, so a
 * deactivated user or a changed role takes effect immediately, not at token expiry.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest();
    const header = req.headers.authorization as string | undefined;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Please sign in to continue.');

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(header.slice(7), { algorithms: ['HS256'] });
    } catch {
      throw new UnauthorizedException('Your session has expired. Please sign in again.');
    }

    const user = await this.prisma.user.findFirst({
      where: { id: payload.sub, organizationId: payload.organizationId, status: 'ACTIVE' },
      select: { id: true, organizationId: true, email: true, role: true },
    });
    if (!user) throw new UnauthorizedException('Your session has expired. Please sign in again.');

    req.user = { userId: user.id, organizationId: user.organizationId, email: user.email, role: user.role };
    return true;
  }
}
