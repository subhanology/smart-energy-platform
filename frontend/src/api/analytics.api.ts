import { request } from '../lib/http';

export interface BenchmarkRow {
  id: string; name: string; unit: string; consumption: number; contributingMeters: number;
  averagePerMeter: number; rank: number; peerAverage: number; differenceFromPeerAverage: number;
  differenceFromPeerAveragePercent: number | null; shareOfUnitTotalPercent: number; peerCount: number;
}
export interface BenchmarkReport {
  period: { from: string; to: string; dimension: 'BUILDING'|'DEPARTMENT' };
  summary: { entitiesCompared: number; units: { unit: string; totalConsumption: number }[] };
  rankings: BenchmarkRow[];
  methodology: string;
}
export interface PeriodComparison {
  currentPeriod: { from: string; to: string };
  previousPeriod: { from: string; to: string };
  comparisons: { unit: string; current: number; previous: number; difference: number; changePercent: number | null }[];
  intervalCounts: { current: number; previous: number };
  note: string;
}
export const analyticsApi = {
  benchmark: (from: string, to: string, dimension: 'BUILDING'|'DEPARTMENT', signal?: AbortSignal) =>
    request<BenchmarkReport>('/consumption/benchmark', { query: { from, to, dimension }, signal }),
  compare: (from: string, to: string, buildingId?: string, departmentId?: string, signal?: AbortSignal) =>
    request<PeriodComparison>('/consumption/compare', { query: { from, to, buildingId, departmentId }, signal }),
};
