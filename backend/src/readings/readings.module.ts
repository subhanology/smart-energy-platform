import { Module } from '@nestjs/common';
import { ReadingsController } from './readings.controller';
import { ReadingsService } from './readings.service';
import { AlertsModule } from '../alerts/alerts.module';

@Module({ imports: [AlertsModule], controllers: [ReadingsController], providers: [ReadingsService] })
export class ReadingsModule {}
