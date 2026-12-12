
import { Body, Controller, Post } from '@nestjs/common';
import {
  CurrentUser,
  AuthenticatedUser,
} from '../../common/decorators/current-user.decorator';
import { AiForecastDto } from './dto/ai-forecast.dto';
import { AiAnomalyDto } from './dto/ai-anomaly.dto';
import { HistoryDataService } from './history-data.service';
import { MlClientService } from './ml-client.service';
import { AiPersistenceService } from './ai-persistence.service';

@Controller('consumption/ai')
export class AiController {
  constructor(
    private readonly historyData: HistoryDataService,
    private readonly mlClient: MlClientService,
    private readonly aiPersistence: AiPersistenceService,
  ) {}

  @Post('forecast')
  async forecast(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AiForecastDto,
  ) {
    const prepared = await this.historyData.getHistory({
      organizationId: user.organizationId,
      scopeType: dto.scopeType,
      scopeId: dto.scopeId,
      from: dto.from,
      to: dto.to,
      unit: dto.unit,
    });

    const result = await this.mlClient.forecast({
      organization_id: prepared.organizationId,
      scope_type: prepared.scopeType,
      scope_id: prepared.scopeId,
      unit: prepared.unit,
      history: prepared.history,
      frequency: dto.frequency,
      horizon: dto.horizon,
    });

    await this.aiPersistence.saveForecast(
      user.organizationId,
      result,
    );

    return result;
  }

  @Post('anomalies')
  async anomalies(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AiAnomalyDto,
  ) {
    const prepared = await this.historyData.getHistory({
      organizationId: user.organizationId,
      scopeType: dto.scopeType,
      scopeId: dto.scopeId,
      from: dto.from,
      to: dto.to,
      unit: dto.unit,
    });

    const result = await this.mlClient.detectAnomalies({
      organization_id: prepared.organizationId,
      scope_type: prepared.scopeType,
      scope_id: prepared.scopeId,
      unit: prepared.unit,
      history: prepared.history,
    });

    await this.aiPersistence.saveAnomalies(
      user.organizationId,
      result,
    );

    return result;
  }
}
