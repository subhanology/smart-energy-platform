import { request } from '../lib/http';

export interface EfficiencyReport {
  period: { from: string; to: string; previousFrom: string; previousTo: string };
  summary: { totalByUnit: { unit: string; consumption: number; previousConsumption: number; changePercent: number | null }[]; validIntervals: number; activeMeters: number; readingsNeedingReview: number };
  buildingPerformance: { id: string; name: string; unit: string; consumption: number; previousConsumption: number; changePercent: number | null; sharePercent: number; activeMeters: number; averagePerMeter: number }[];
  departmentPerformance: { id: string; name: string; unit: string; consumption: number; previousConsumption: number; changePercent: number | null; sharePercent: number; activeMeters: number; averagePerMeter: number }[];
  observations: string[];
  methodology: string;
}
export const efficiencyApi = {
  report: (from: string, to: string, buildingId?: string, departmentId?: string, signal?: AbortSignal) =>
    request<EfficiencyReport>('/consumption/efficiency-report', { query: { from, to, buildingId, departmentId }, signal }),
};
