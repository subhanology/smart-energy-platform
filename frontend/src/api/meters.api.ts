import { request } from '../lib/http';
import type { Meter, MeterStatus, MeterType } from '../types/api';

export interface MeterFilters {
  buildingId?: string;
  status?: MeterStatus;
  type?: MeterType;
  search?: string;
}
export interface MeterInput {
  meterIdentifier?: string;
  name?: string;
  meterType?: MeterType;
  buildingId?: string;
  departmentId?: string | null;
  parentMeterId?: string | null;
  installationDate?: string | null;
  unit?: string;
  multiplier?: number;
  notes?: string | null;
}

export const metersApi = {
  list: (filters: MeterFilters = {}, signal?: AbortSignal) => request<Meter[]>('/meters', { query: { ...filters }, signal }),
  create: (input: MeterInput) => request<Meter>('/meters', { method: 'POST', body: input }),
  update: (id: string, input: MeterInput) => request<Meter>(`/meters/${id}`, { method: 'PATCH', body: input }),
  delete: (id: string) => request<{ id: string; deleted: boolean }>(`/meters/${id}`, { method: 'DELETE' }),
  setStatus: (id: string, status: MeterStatus) => request<Meter>(`/meters/${id}/status`, { method: 'PATCH', body: { status } }),
};
