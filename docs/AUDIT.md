# Implementation audit — Modules 1–5

This document records the current product decisions and implementation boundaries. Historical notes about an earlier role hierarchy are superseded by the single-role decision below.

## Product access model

- The application has exactly one role: `ORGANIZATION_USER`.
- All authenticated users in an organization have the same general application capabilities.
- Tenant isolation is enforced by taking `organizationId` from the authenticated session and scoping organization-owned database queries with it. Clients cannot select another organization by submitting an organization ID.
- Do not reintroduce ADMIN / MANAGER / VIEWER roles or role-specific dashboard behavior.

## Modules included

1. Authentication, sessions, password reset and user management.
2. Organization, building and department management.
3. Electricity meter management and main-meter/submeter relationships.
4. Manual cumulative readings, review/correction history and CSV/Excel import.
5. Energy consumption monitoring and analytics.

## Module 5 implementation

- New authenticated endpoint: `GET /api/v1/consumption/overview`.
- Filters: date range, building, department, meter and hour/day/week/month granularity.
- Results: total and average consumption, peak interval, valid interval count, active meter count, readings needing review, time series, building/department/meter breakdowns and latest valid reading.
- New `ElectricityMeter.multiplier` decimal field, default `1`, via migration `20261202000000_meter_multiplier`.
- The single consumption calculation now applies `(current cumulative reading - previous valid cumulative reading) × meter multiplier` using Prisma Decimal arithmetic.
- First readings and approved reset/replacement baselines do not create consumption intervals. Readings needing review and rejected readings are excluded. Negative consumption is not produced.
- The multiplier is locked once readings exist so historic calculated intervals cannot silently change.
- Mixed units are never added together. The API returns per-unit totals and suppresses a combined chart/KPI when multiple units are selected.
- Hourly charts are suppressed when the median interval between readings exceeds 90 minutes. The system does not invent hourly values from daily readings.

## Migration safety

The new migration adds one non-null decimal column with a default of `1`. Existing meters therefore preserve their previous calculation behavior. It does not delete or rewrite readings, users, organizations or any existing records. Back up the database before applying migrations and never use `prisma migrate reset` on the existing project database.

## Verification performed in this workspace

- Frontend TypeScript strict type-check passed.
- Backend TypeScript strict type-check and Nest build passed after temporarily aligning the sandbox's generated Prisma type declarations with the new schema field. The delivered source schema is authoritative; run `npx prisma generate` locally to regenerate the Prisma Client for the new field.
- A frontend production bundle and full browser rendering were not verified in this Linux workspace because the uploaded dependency tree contained Windows-specific native optional packages.
- The new SQL migration was not executed against the user's local PostgreSQL instance. The user must run `prisma migrate status` and `prisma migrate deploy` locally.
- No live production database or real-world meter dataset was available for end-to-end verification.

## Follow-up opportunities

- Add organization-defined energy tariffs and cost analytics in Module 6.
- Add threshold rules and notification workflows in Module 8.
- Add longer-range comparisons and benchmark analytics in Module 9.
- Add forecasting and anomaly detection only after sufficient clean historical data exists (Module 11).
