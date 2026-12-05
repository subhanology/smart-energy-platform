import { request } from '../lib/http';
import type { AppUser } from '../types/api';

export interface UpdateUserInput {
  fullName?: string;
  email?: string;
  contactDetails?: string;
}

export const usersApi = {
  list: (signal?: AbortSignal) => request<AppUser[]>('/users', { signal }),
  update: (id: string, input: UpdateUserInput) => request<AppUser>(`/users/${id}`, { method: 'PATCH', body: input }),
  setActive: (id: string, active: boolean) => request<AppUser>(`/users/${id}/${active ? 'reactivate' : 'deactivate'}`, { method: 'PATCH' }),
};
