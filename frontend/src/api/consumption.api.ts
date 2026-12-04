import { request } from '../lib/http';

export interface ConsumptionFilters {
  from?: string; to?: string; buildingId?: string; departmentId?: string; meterId?: string;
  granularity?: 'hour' | 'day' | 'week' | 'month';
}
export interface ConsumptionOverview {
  period: { from: string; to: string; granularity: string };
  summary: {
    totalConsumption: number | null; unit: string | null; totalsByUnit: { unit: string; value: number }[];
    averagePerInterval: number | null; peakInterval: { at: string | null; value: number } | null;
    readingIntervals: number; activeMeters: number; readingsNeedingReview: number;
  };
  series: { at: string; value: number }[];
  buildings: { id: string; name: string; value: number; unit: string }[];
  departments: { id: string; name: string; value: number; unit: string }[];
  meters: { id: string; name: string; identifier: string; value: number; unit: string }[];
  latestReading: { readingAt: string; readingValue: string; meter: { name: string; meterIdentifier: string; unit: string } } | null;
  dataQuality: { intervalsWithConsumption: number; medianReadingIntervalMinutes: number | null; chartSuppressedReason: string | null; note: string };
}
export const consumptionApi = {
  overview: (filters: ConsumptionFilters, signal?: AbortSignal) => request<ConsumptionOverview>('/consumption/overview', { query: { ...filters }, signal }),
};
