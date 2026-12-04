import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AppRole } from '@prisma/client';

export interface AuthenticatedUser {
  userId: string;
  organizationId: string;
  email: string;
  role: AppRole;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => ctx.switchToHttp().getRequest().user,
);
