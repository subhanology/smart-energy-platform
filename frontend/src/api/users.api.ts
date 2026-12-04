import { request } from '../lib/http';
import type { AppUser } from '../types/api';

export interface CreateUserInput {
  fullName: string;
  email: string;
  temporaryPassword: string;
  contactDetails?: string;
}
export interface UpdateUserInput {
  fullName?: string;
  email?: string;
  contactDetails?: string;
}

export const usersApi = {
  list: (signal?: AbortSignal) => request<AppUser[]>('/users', { signal }),
  create: (input: CreateUserInput) => request<AppUser>('/users', { method: 'POST', body: input }),
  update: (id: string, input: UpdateUserInput) => request<AppUser>(`/users/${id}`, { method: 'PATCH', body: input }),
  setActive: (id: string, active: boolean) => request<AppUser>(`/users/${id}/${active ? 'reactivate' : 'deactivate'}`, { method: 'PATCH' }),
  assignDepartment: (id: string, departmentId: string | null) =>
    request<unknown>(`/users/${id}/department`, { method: 'PATCH', body: { departmentId } }),
};
