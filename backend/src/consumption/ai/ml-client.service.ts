
import {
  BadGatewayException,
  GatewayTimeoutException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  MlAnomalyResponse,
  MlForecastResponse,
} from './ml-response.types';

import {
  validateAnomalyResponse,
  validateForecastResponse,
} from './ml-response.validation';

@Injectable()
export class MlClientService {
  private readonly serviceUrl: string;
  private readonly timeoutMs = 30_000;
  private readonly logger = new Logger(MlClientService.name);

  constructor(private readonly config: ConfigService) {
    this.serviceUrl = this.config
      .get<string>('ML_SERVICE_URL', 'http://127.0.0.1:8001')
      .replace(/\/+$/, '');
  }

  async forecast(
    payload: Record<string, unknown>,
  ): Promise<MlForecastResponse> {
    const result = await this.post('/api/v1/forecast', payload);

    try {
      return validateForecastResponse(result);
    } catch (error) {
      this.logger.error(
        'Forecast response validation failed',
        error instanceof Error ? error.message : String(error),
      );

      throw new BadGatewayException(
        'The ML service returned an invalid forecast response.',
      );
    }
  }

  async detectAnomalies(
    payload: Record<string, unknown>,
  ): Promise<MlAnomalyResponse> {
    const result = await this.post('/api/v1/anomalies', payload);

    try {
      return validateAnomalyResponse(result);
    } catch (error) {
      this.logger.error(
        'Anomaly response validation failed',
        error instanceof Error ? error.message : String(error),
      );

      throw new BadGatewayException(
        'The ML service returned an invalid anomaly response.',
      );
    }
  }

  private async post(
    endpoint: string,
    payload: Record<string, unknown>,
  ): Promise<unknown> {
    let response: Response;

    try {
      response = await fetch(`${this.serviceUrl}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      if (
        error instanceof Error &&
        error.name === 'TimeoutError'
      ) {
        throw new GatewayTimeoutException(
          'The ML service took too long to respond.',
        );
      }

      throw new ServiceUnavailableException(
        'The ML service is currently unavailable.',
      );
    }

    let result: unknown;

    try {
      result = await response.json();
    } catch {
      throw new BadGatewayException(
        'The ML service returned an invalid response.',
      );
    }

    if (!response.ok) {
      throw new BadGatewayException({
        message: 'The ML service could not process the request.',
        mlStatus: response.status,
        details:
          typeof result === 'object' && result !== null
            ? (result as Record<string, unknown>).detail
            : undefined,
      });
    }

    if (
      typeof result !== 'object' ||
      result === null ||
      Array.isArray(result)
    ) {
      throw new BadGatewayException(
        'The ML service returned an unexpected response format.',
      );
    }

    return result;
  }
}
