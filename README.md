# Smart Energy Management & Consumption Analytics Platform

React + TypeScript + Vite frontend, NestJS backend, PostgreSQL + Prisma. The current implementation includes Modules 1–11:

1. Authentication and user management
2. Organization, building and department management
3. Electricity meter management
4. Meter readings and CSV/Excel import
5. Energy consumption monitoring and analytics
6. Utility billing and payment reconciliation
7. Department energy budgets
8. Thresholds and alerts
9. Benchmark and period-comparison analytics
10. Energy efficiency reporting
11. AI energy forecasting and abnormal usage detection

## Architecture

```
backend/    NestJS REST API, Prisma schema and migrations
frontend/   React app, feature pages, shared UI components and API clients
docs/       API notes and implementation audit
```

## Requirements

- Node.js 20.19+ (Node 22 LTS recommended)
- npm
- PostgreSQL 14+

## Existing installation / upgrade

Back up your database before applying migrations. Do not reset an existing database.

**Backend**

```powershell
cd backend
# Keep your existing .env; do not overwrite it with the example.
npm install
npx prisma generate
npx prisma migrate status
npx prisma migrate deploy
npm run build
npm run start:dev
```

The new Module 5 migration adds `ElectricityMeter.multiplier` with a default of `1`, so existing meters retain their previous calculation behavior. It does not drop or rewrite existing records.

**Frontend** (in a second terminal)

```powershell
cd frontend
npm install
npm run typecheck
npm run dev
```

## Module 5 — Energy consumption monitoring

Open **Energy → Energy monitoring** in the application. The page provides date range, building, department, meter and interval filters; total/average/peak summaries; a trend chart; building and department breakdowns; highest-consuming meters; and data-quality context.

The authenticated endpoint is `GET /api/v1/consumption/overview`. Organization scope is taken from the authenticated user context, never from a client-supplied organization ID.

### Consumption rules

- Meter readings are cumulative.
- A valid interval's consumption is `(current cumulative reading − previous valid cumulative reading) × meter multiplier`.
- The first reading and an approved meter-reset/replacement baseline do not create a consumption interval.
- Readings flagged for review or rejected are excluded.
- Negative consumption is never generated.
- A meter's multiplier is configured at creation and locked after readings exist, protecting historical calculations.
- Charts aggregate only the timestamps supplied by actual readings. Hourly views are only meaningful when readings are entered frequently enough; daily data is not fabricated into hourly values.
- Different units are kept separate. A single combined chart/KPI is not presented when selected meters use different units.

## Tests and checks

```powershell
cd backend
npm run typecheck
npm test
npm run build

cd ../frontend
npm run typecheck
npm test
npm run build
```

## Security and data integrity

- All API routes require authentication unless explicitly marked public.
- Every organization-owned query is scoped using the organization ID from the authenticated session.
- Do not commit or share `.env` files. Keep database passwords and JWT secrets private.
- Do not use `prisma migrate reset` on an existing project database.

## Module 6 — Utility billing and payment reconciliation

Module 6 adds organization-scoped utility invoice management, invoice document attachments (PDF/PNG/JPEG, up to 10 MB), consumption reconciliation, and full/partial payment tracking.

After configuring `backend/.env` and installing dependencies:

```powershell
cd backend
npx prisma generate
npx prisma migrate status
npx prisma migrate deploy
npm run build
npm test
npm run start:dev
```

Start the frontend in a second terminal:

```powershell
cd frontend
npm install
npm run typecheck
npm test
npm run build
npm run dev
```

Open **Utility billing** from the Energy navigation. Invoice totals are calculated as energy charges + taxes + other charges. Payment status is derived from payments and due date. Consumption reconciliation compares valid recorded consumption in the invoice billing period; building-level comparisons use main meters only to avoid double-counting submeters. Attachments are stored locally under `backend/uploads/invoices`; configure persistent storage and backups before production deployment.


## Module 10 — Energy efficiency reporting

Open **Energy → Efficiency reports** to review valid consumption, changes against the preceding equal-duration period, building and department performance, per-meter averages and data-based observations. Reports can be exported as CSV. Units remain separate and main/submeter readings are not double-counted. This is an operational reporting view, not an external or floor-area-normalized efficiency certification. See [docs/MODULE_10.md](docs/MODULE_10.md).

## Module 9 — Benchmark and comparison analytics

Open **Energy → Benchmark analytics** to compare a selected period with the immediately preceding equal-duration period and rank buildings or departments against organization peers. The module uses existing valid meter consumption, keeps measurement units separate, and avoids adding main-meter and submeter values together. It does not create demo data or require a database migration. See [docs/MODULE_9.md](docs/MODULE_9.md).

## Module 11 — AI forecasting and anomaly detection

Open **Energy → AI forecasting** to generate 7-, 14- or 30-day daily consumption estimates, compare forecasts with historical actuals, review approximate prediction intervals and inspect potential department budget risks. The same page provides AI-detected unusual usage findings separately from Module 8 threshold alerts, with review outcomes and investigation notes. New or corrected readings trigger background anomaly analysis and forecast evaluation. See [docs/MODULE_11.md](docs/MODULE_11.md) for model behavior, endpoints, limitations and migration instructions.
