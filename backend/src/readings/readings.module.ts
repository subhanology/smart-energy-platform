import { Module } from '@nestjs/common';
import { ReadingsController } from './readings.controller';
import { ReadingsService } from './readings.service';
import { AlertsModule } from '../alerts/alerts.module';
import { AiInsightsModule } from '../ai-insights/ai-insights.module';

@Module({ imports: [AlertsModule, AiInsightsModule], controllers: [ReadingsController], providers: [ReadingsService] })
export class ReadingsModule {}
