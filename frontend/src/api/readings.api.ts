import { localUtcOffsetMinutes } from '../lib/format';
import { request } from '../lib/http';
import type { ImportPreview, ImportResult, Page, Reading, ReadingCorrection, ReadingStatus } from '../types/api';

export interface ReadingFilters {
  meterId?: string;
  status?: ReadingStatus;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

function uploadForm(file: File): FormData {
  const form = new FormData();
  form.append('file', file);
  // Lets the server read zone-less timestamps in the file as the uploader's local time.
  form.append('utcOffsetMinutes', String(localUtcOffsetMinutes()));
  return form;
}

export const readingsApi = {
  list: (filters: ReadingFilters = {}, signal?: AbortSignal) => request<Page<Reading>>('/readings', { query: { ...filters }, signal }),
  create: (input: { meterId: string; readingValue: number; readingAt: string; notes?: string }) =>
    request<Reading>('/readings', { method: 'POST', body: input }),
  correct: (id: string, input: { readingValue: number; reason: string }) =>
    request<Reading>(`/readings/${id}/correct`, { method: 'PATCH', body: input }),
  review: (id: string, decision: 'APPROVE' | 'REJECT') =>
    request<Reading>(`/readings/${id}/review`, { method: 'PATCH', body: { decision } }),
  corrections: (id: string, signal?: AbortSignal) => request<ReadingCorrection[]>(`/readings/${id}/corrections`, { signal }),
  previewImport: (file: File) => request<ImportPreview>('/readings/imports/preview', { method: 'POST', body: uploadForm(file) }),
  importFile: (file: File) => request<ImportResult>('/readings/imports', { method: 'POST', body: uploadForm(file) }),
};
