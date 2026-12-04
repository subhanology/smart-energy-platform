import { request } from '../lib/http';
import type { Session } from '../types/api';

export interface RegisterInput {
  organizationName: string;
  organizationType: string;
  country: string;
  fullName: string;
  email: string;
  password: string;
}

export const authApi = {
  login: (email: string, password: string) =>
    request<Session>('/auth/login', { method: 'POST', body: { email, password }, auth: false }),
  register: (input: Partial<RegisterInput>) => request<Session>('/auth/register', { method: 'POST', body: input, auth: false }),
  logout: () => request<void>('/auth/logout', { method: 'POST', auth: false }),
  forgotPassword: (email: string) =>
    request<{ message: string }>('/auth/forgot-password', { method: 'POST', body: { email }, auth: false }),
  resetPassword: (token: string, newPassword: string) =>
    request<{ message: string }>('/auth/reset-password', { method: 'POST', body: { token, newPassword }, auth: false }),
};
