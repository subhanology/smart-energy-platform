import { request } from '../lib/http';
import type { Organization } from '../types/api';

export type OrganizationInput = Partial<Pick<Organization, 'name' | 'organizationType' | 'address' | 'city' | 'country' | 'contactEmail' | 'phone'>>;

export const organizationApi = {
  get: (signal?: AbortSignal) => request<Organization>('/organization', { signal }),
  update: (input: OrganizationInput) => request<Organization>('/organization', { method: 'PATCH', body: input }),
};
