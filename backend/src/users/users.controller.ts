import { Body, Controller, Get, HttpCode, Param, Patch } from '@nestjs/common';
import { ParseDatabaseUuidPipe } from '../common/validation/database-uuid.pipe';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

/** All authenticated users can manage users within their own organization. */
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@CurrentUser() u: AuthenticatedUser) {
    return this.users.list(u.organizationId);
  }

  @Patch(':id')
  update(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string, @Body() dto: UpdateUserDto) {
    return this.users.update(u.organizationId, id, dto);
  }

  @HttpCode(200) @Patch(':id/deactivate')
  deactivate(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string) {
    return this.users.deactivate(u.organizationId, u.userId, id);
  }

  @HttpCode(200) @Patch(':id/reactivate')
  reactivate(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string) {
    return this.users.reactivate(u.organizationId, id);
  }
}
