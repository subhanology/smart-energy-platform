import type { Role } from '../types/api';

/**
 * All authenticated users share the ORGANIZATION_USER role.
 * This helper only controls presentation; backend authentication and
 * organization-scoped queries remain the security boundary.
 */
export type Permission = 'users.manage' | 'organization.edit' | 'structure.edit' | 'meters.edit' | 'readings.write';

export const can = (role: Role | undefined, _permission: Permission): boolean =>
  role === 'ORGANIZATION_USER';
