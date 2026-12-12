import { Controller, Get, Query } from '@nestjs/common';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { AnalyticsService } from './analytics.service';

@Controller('consumption')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('benchmark')
  benchmark(@CurrentUser() user: AuthenticatedUser,
    @Query('from') from?: string, @Query('to') to?: string,
    @Query('dimension') dimension?: 'BUILDING'|'DEPARTMENT') {
    return this.analytics.benchmark(user.organizationId, from, to, dimension === 'DEPARTMENT' ? 'DEPARTMENT' : 'BUILDING');
  }

  @Get('compare')
  compare(@CurrentUser() user: AuthenticatedUser,
    @Query('from') from?: string, @Query('to') to?: string,
    @Query('buildingId') buildingId?: string, @Query('departmentId') departmentId?: string) {
    return this.analytics.comparePeriods(user.organizationId, from, to, buildingId, departmentId);
  }
}
