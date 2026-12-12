import { Controller, Get, Query } from '@nestjs/common';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { AnalyticsService } from './analytics.service';

@Controller('consumption')
export class EfficiencyController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('efficiency-report')
  report(@CurrentUser() user: AuthenticatedUser,
    @Query('from') from?: string, @Query('to') to?: string,
    @Query('buildingId') buildingId?: string, @Query('departmentId') departmentId?: string) {
    return this.analytics.efficiencyReport(user.organizationId, from, to, buildingId, departmentId);
  }
}
