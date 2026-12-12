import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ParseDatabaseUuidPipe } from '../common/validation/database-uuid.pipe';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { AlertsService } from './alerts.service';
import { CreateAlertRuleDto } from './dto/create-alert-rule.dto';
import { UpdateAlertRuleDto } from './dto/update-alert-rule.dto';
import { UpdateAlertDto } from './dto/update-alert.dto';

@Controller()
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Get('alerts/rules')
  rules(@CurrentUser() user: AuthenticatedUser) { return this.alerts.listRules(user.organizationId); }

  @Post('alerts/rules')
  createRule(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateAlertRuleDto) {
    return this.alerts.createRule(user.organizationId, user.userId, dto);
  }

  @Patch('alerts/rules/:id')
  updateRule(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string, @Body() dto: UpdateAlertRuleDto) {
    return this.alerts.updateRule(user.organizationId, id, dto);
  }

  @Get('alerts')
  list(@CurrentUser() user: AuthenticatedUser, @Query('status') status?: string) {
    return this.alerts.listAlerts(user.organizationId, status);
  }

  @Post('alerts/evaluate')
  evaluate(@CurrentUser() user: AuthenticatedUser) { return this.alerts.evaluate(user.organizationId); }

  @Get('alerts/:id')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string) {
    return this.alerts.getAlert(user.organizationId, id);
  }

  @Patch('alerts/:id')
  update(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string, @Body() dto: UpdateAlertDto) {
    return this.alerts.updateAlert(user.organizationId, user.userId, id, dto);
  }

  @Get('alerts/:id/history')
  history(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string) {
    return this.alerts.history(user.organizationId, id);
  }

  @Get('notifications')
  notifications(@CurrentUser() user: AuthenticatedUser) {
    return this.alerts.notifications(user.organizationId, user.userId);
  }

  @Patch('notifications/:id/read')
  markRead(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string) {
    return this.alerts.markNotificationRead(user.organizationId, user.userId, id);
  }
}
