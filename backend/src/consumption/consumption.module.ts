import { Module } from '@nestjs/common';
import { ConsumptionController } from './consumption.controller';
import { ConsumptionService } from './consumption.service';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { EfficiencyController } from './efficiency.controller';
import { MlClientService } from './ai/ml-client.service';
import { HistoryDataService } from './ai/history-data.service';
import { AiController } from './ai/ai.controller';
import { AiPersistenceService } from './ai/ai-persistence.service';

@Module({
  controllers: [
    ConsumptionController,
    AnalyticsController,
    EfficiencyController,
    AiController,
  ],
  providers: [
    ConsumptionService,
    AnalyticsService,
    MlClientService,
    HistoryDataService,
    AiPersistenceService,
  ],
})
export class ConsumptionModule { }
