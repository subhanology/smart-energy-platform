import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { CreateForecastDto } from './dto/create-forecast.dto';
import { ReviewAnomalyDto } from './dto/review-anomaly.dto';
import { AiInsightsService } from './ai-insights.service';

@Controller('ai-insights')
export class AiInsightsController {
  constructor(private readonly insights: AiInsightsService) {}

  @Post('forecasts')
  forecast(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateForecastDto) {
    return this.insights.createForecast(user.organizationId, dto);
  }

  @Get('forecasts')
  forecasts(@CurrentUser() user: AuthenticatedUser) {
    return this.insights.listForecasts(user.organizationId);
  }

  @Get('forecasts/:id')
  forecastDetail(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.insights.getForecast(user.organizationId, id);
  }

  @Post('forecasts/evaluate')
  evaluateForecasts(@CurrentUser() user: AuthenticatedUser) {
    return this.insights.evaluateForecasts(user.organizationId);
  }

  @Post('anomalies/detect')
  detect(@CurrentUser() user: AuthenticatedUser) {
    return this.insights.detectAnomalies(user.organizationId);
  }

  @Get('anomalies')
  anomalies(@CurrentUser() user: AuthenticatedUser, @Query('status') status?: string) {
    return this.insights.listAnomalies(user.organizationId, status);
  }

  @Patch('anomalies/:id/review')
  review(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ReviewAnomalyDto) {
    return this.insights.reviewAnomaly(user.organizationId, user.userId, id, dto);
  }
}
