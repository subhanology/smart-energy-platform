import { request } from '../lib/http';
import type { Building, Department } from '../types/api';

export interface BuildingInput {
  name?: string;
  code?: string;
  buildingType?: string;
  address?: string;
  city?: string;
  country?: string;
  floors?: number;
}
export interface DepartmentInput {
  name?: string;
  code?: string;
  description?: string;
  buildingId?: string | null;
}

export const structureApi = {
  listBuildings: (signal?: AbortSignal) => request<Building[]>('/buildings', { signal }),
  createBuilding: (input: BuildingInput) => request<Building>('/buildings', { method: 'POST', body: input }),
  updateBuilding: (id: string, input: BuildingInput) => request<Building>(`/buildings/${id}`, { method: 'PATCH', body: input }),
  deleteBuilding: (id: string) => request<{ success: boolean; message: string }>(`/buildings/${id}`, { method: 'DELETE' }),
  setBuildingActive: (id: string, active: boolean) =>
    request<Building>(`/buildings/${id}/${active ? 'activate' : 'deactivate'}`, { method: 'PATCH' }),

  listDepartments: (signal?: AbortSignal) => request<Department[]>('/departments', { signal }),
  createDepartment: (input: DepartmentInput) => request<Department>('/departments', { method: 'POST', body: input }),
  updateDepartment: (id: string, input: DepartmentInput) => request<Department>(`/departments/${id}`, { method: 'PATCH', body: input }),
  deleteDepartment: (id: string) => request<{ success: boolean; message: string }>(`/departments/${id}`, { method: 'DELETE' }),
  setDepartmentActive: (id: string, active: boolean) =>
    request<Department>(`/departments/${id}/${active ? 'activate' : 'deactivate'}`, { method: 'PATCH' }),
};
