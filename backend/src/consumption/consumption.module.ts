import { Module } from '@nestjs/common';
import { ConsumptionController } from './consumption.controller';
import { ConsumptionService } from './consumption.service';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';

@Module({
  controllers: [ConsumptionController, AnalyticsController],
  providers: [ConsumptionService, AnalyticsService],
})
export class ConsumptionModule {}
