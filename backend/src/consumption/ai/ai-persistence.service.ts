
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  MlAnomalyResponse,
  MlForecastResponse,
  MlScopeType,
} from './ml-response.types';

function toPersistedScopeType(
  scopeType: MlScopeType,
): 'METER' | 'BUILDING' | 'DEPARTMENT' {
  switch (scopeType) {
    case 'METER':
    case 'BUILDING':
    case 'DEPARTMENT':
      return scopeType;

    case 'ORGANIZATION':
      throw new Error(
        'Organization-level AI persistence is not supported.',
      );
  }
}

@Injectable()
export class AiPersistenceService {
  constructor(private readonly prisma: PrismaService) {}

  async saveForecast(
    organizationId: string,
    result: MlForecastResponse,
  ) {
    return this.prisma.aiForecastRun.create({
      data: {
        organizationId,
        scopeType: toPersistedScopeType(result.scope_type),
        scopeId: result.scope_id,
        unit: result.unit,
        frequency: result.frequency,
        status: result.status,
        modelName: result.model_name ?? null,
        predictions:
          result.predictions as unknown as Prisma.InputJsonValue,
        metrics: result.metrics
          ? (result.metrics as unknown as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        message: result.message ?? null,
        generatedAt: new Date(result.generated_at),
      },
    });
  }

  async saveAnomalies(
    organizationId: string,
    result: MlAnomalyResponse,
  ) {
    return this.prisma.aiAnomalyRun.create({
      data: {
        organizationId,
        scopeType: toPersistedScopeType(result.scope_type),
        scopeId: result.scope_id,
        unit: result.unit,
        status: result.status,
        anomalies:
          result.anomalies as unknown as Prisma.InputJsonValue,
        message: result.message ?? null,
        generatedAt: new Date(result.generated_at),
      },
    });
  }
}
