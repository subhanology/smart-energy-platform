import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ParseDatabaseUuidPipe } from '../common/validation/database-uuid.pipe';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { CreateMeterDto } from './dto/create-meter.dto';
import { ListMetersQueryDto } from './dto/list-meters-query.dto';
import { UpdateMeterStatusDto } from './dto/update-meter-status.dto';
import { UpdateMeterDto } from './dto/update-meter.dto';
import { MetersService } from './meters.service';

/** All authenticated users can manage meters within their own organization. */
@Controller('meters')
export class MetersController {
  constructor(private readonly meters: MetersService) {}

  @Get()
  list(@CurrentUser() u: AuthenticatedUser, @Query() query: ListMetersQueryDto) {
    return this.meters.list(u.organizationId, query);
  }

  @Get(':id')
  get(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string) {
    return this.meters.get(u.organizationId, id);
  }

  @Post()
  create(@CurrentUser() u: AuthenticatedUser, @Body() dto: CreateMeterDto) {
    return this.meters.create(u.organizationId, dto);
  }

  @Patch(':id')
  update(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string, @Body() dto: UpdateMeterDto) {
    return this.meters.update(u.organizationId, id, dto);
  }

  @HttpCode(200) @Delete(':id')
  delete(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string) {
    return this.meters.delete(u.organizationId, id);
  }

  @HttpCode(200) @Patch(':id/status')
  setStatus(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string, @Body() dto: UpdateMeterStatusDto) {
    return this.meters.setStatus(u.organizationId, id, dto.status);
  }
}
