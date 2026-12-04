/** Mirrors the backend response shapes. Decimal columns arrive as strings to avoid float precision loss. */

export type Role = 'ORGANIZATION_USER';
export type ActiveStatus = 'ACTIVE' | 'INACTIVE';
export type MeterType = 'MAIN' | 'SUBMETER';
export type MeterStatus = 'ACTIVE' | 'INACTIVE' | 'UNDER_MAINTENANCE';
export type ReadingStatus = 'VALID' | 'NEEDS_REVIEW' | 'REJECTED';

export interface SessionUser {
  id: string;
  organizationId: string;
  fullName: string;
  email: string;
  role: Role;
}
export interface OrganizationRef {
  id: string;
  name: string;
}
export interface Session {
  user: SessionUser;
  organization: OrganizationRef;
  accessToken: string;
}

export interface Organization {
  id: string;
  name: string;
  organizationType: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  contactEmail: string | null;
  phone: string | null;
  _count: { users: number; buildings: number; departments: number; meters: number };
}

export interface Building {
  id: string;
  name: string;
  code: string;
  buildingType: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  floors: number | null;
  status: ActiveStatus;
  _count: { departments: number; meters: number };
}

export interface Department {
  id: string;
  name: string;
  code: string;
  description: string | null;
  status: ActiveStatus;
  building: { id: string; name: string; code: string } | null;
  _count: { users: number; meters: number };
}

export interface AppUser {
  id: string;
  fullName: string;
  email: string;
  contactDetails: string | null;
  role: Role;
  status: ActiveStatus;
  createdAt: string;
  department: { id: string; name: string } | null;
}

export interface Meter {
  id: string;
  meterIdentifier: string;
  name: string;
  meterType: MeterType;
  status: MeterStatus;
  unit: string;
  multiplier: string;
  installationDate: string | null;
  notes: string | null;
  buildingId: string;
  building: { id: string; name: string; code: string };
  department: { id: string; name: string; code: string } | null;
  parentMeter: { id: string; name: string; meterIdentifier: string } | null;
  subMeters: { id: string; name: string; meterIdentifier: string; status: MeterStatus }[];
}

export interface Reading {
  id: string;
  meterId: string;
  readingValue: string;
  readingAt: string;
  status: ReadingStatus;
  consumption: string | null;
  isBaseline: boolean;
  notes: string | null;
  source: string;
  meter: {
    id: string;
    name: string;
    meterIdentifier: string;
    unit: string;
    building: { name: string };
    department: { name: string } | null;
  };
  submittedBy: { id: string; fullName: string };
  _count: { corrections: number };
}

export interface ReadingCorrection {
  id: string;
  oldValue: string;
  newValue: string;
  reason: string;
  createdAt: string;
  correctedBy: { id: string; fullName: string };
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ImportRow {
  row: number;
  meterIdentifier: string;
  readingAt: string | null;
  readingValue: number | null;
  status: 'READY' | 'REJECTED';
  error?: string;
}
export interface ImportPreview {
  total: number;
  ready: number;
  rejected: number;
  rows: ImportRow[];
  truncated: boolean;
}
export interface ImportResult {
  total: number;
  imported: number;
  rejected: number;
  flagged: number;
  rejectedRows: ImportRow[];
}
