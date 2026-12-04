import { request } from '../lib/http';

export type ForecastPoint = {
  id: string; periodStart: string; predicted: string | number; lowerBound: string | number;
  upperBound: string | number; actualConsumption?: string | number | null;
  absoluteError?: string | number | null; percentageError?: string | number | null;
};
export type EnergyForecast = {
  id: string; targetType: string; targetName: string; unit: string; modelName: string;
  historyFrom: string; historyTo: string; generatedAt: string; points: ForecastPoint[];
  historyPoints: { id: string; periodStart: string; actualConsumption: string | number }[];
  budgetRisk?: { available: boolean; reason?: string; forecastConsumption?: number; allowedEnergy?: number | null; atRisk?: boolean; budgets?: { budgetId: string; name: string; currency: string; budgetAmount: number; allowedEnergy: number | null }[] } | null;
};
export type AIAnomaly = {
  id: string; periodStart: string; observedConsumption: string | number;
  expectedConsumption: string | number; deviationPercent: string | number;
  severity: 'INFO' | 'WARNING' | 'CRITICAL'; explanation: string;
  indicators: Record<string, unknown>; building: { id: string; name: string }; department: { id: string; name: string } | null; status: 'OPEN' | 'REVIEWED' | 'CONFIRMED' | 'DISMISSED';
  reviewNote?: string | null; meter: { id: string; name: string; meterIdentifier: string; unit: string };
};
export const aiInsightsApi = {
  forecasts: (signal?: AbortSignal) => request<EnergyForecast[]>('/ai-insights/forecasts', { signal }),
  createForecast: (body: { buildingId?: string; departmentId?: string; meterId?: string; horizonDays: number }) =>
    request<EnergyForecast & { history: { day: string; value: number }[]; method: string; confidence: string; budgetRisk: unknown }>('/ai-insights/forecasts', { method: 'POST', body }),
  evaluateForecasts: () => request<{ evaluatedPoints: number; message: string }>('/ai-insights/forecasts/evaluate', { method: 'POST' }),
  anomalies: (signal?: AbortSignal) => request<AIAnomaly[]>('/ai-insights/anomalies', { signal }),
  detectAnomalies: () => request<{ evaluatedIntervals: number; newAnomalies: number; note: string }>('/ai-insights/anomalies/detect', { method: 'POST' }),
  reviewAnomaly: (id: string, body: { status: 'REVIEWED' | 'CONFIRMED' | 'DISMISSED'; reviewNote?: string }) =>
    request<AIAnomaly>(`/ai-insights/anomalies/${id}/review`, { method: 'PATCH', body }),
};
