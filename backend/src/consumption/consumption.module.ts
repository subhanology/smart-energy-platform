import { Module } from '@nestjs/common';
import { ConsumptionController } from './consumption.controller';
import { ConsumptionService } from './consumption.service';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { EfficiencyController } from './efficiency.controller';

@Module({
  controllers: [ConsumptionController, AnalyticsController, EfficiencyController],
  providers: [ConsumptionService, AnalyticsService],
})
export class ConsumptionModule {}
