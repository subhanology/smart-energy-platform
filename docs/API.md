# API reference (Modules 1-10)

Base URL `http://localhost:3000/api/v1`. JSON everywhere except the import endpoints (`multipart/form-data`).
All routes need `Authorization: Bearer <access token>` unless marked **public**.
Decimal values (readings, consumption) are returned as **strings** to avoid floating-point loss.

## Authentication
The access token lives 15 minutes (configurable). The refresh token is an httpOnly cookie scoped to `/api/v1/auth`
and is **rotated on every refresh**. Clients must refresh once at a time (the frontend does this for you).

| Method & path | Role | Notes |
|---|---|---|
| `POST /auth/register` | public | creates organization + first **ORGANIZATION_USER**. Rate limit 5 / 15 min / IP |
| `POST /auth/login` | public | 10 / 15 min / IP. Wrong e-mail or password give the same message |
| `POST /auth/refresh` | public | uses the cookie; returns `{ user, organization, accessToken }` |
| `POST /auth/logout` | public | revokes the refresh token, 204 |
| `GET /auth/me` | any | |
| `POST /auth/forgot-password` | public | always the same response. Link is logged to the server console in development only |
| `POST /auth/reset-password` | public | `{ token, newPassword }`; signs the user out everywhere |

Password policy: 12-72 characters with upper-case, lower-case, a number and a symbol.

## Application access model
The application has one role: `ORGANIZATION_USER`. All authenticated users have the same general application capabilities. Every organization-owned query is scoped to the organization ID in the authenticated session. There is no ADMIN / MANAGER / VIEWER hierarchy.

## Organization structure
`GET|POST /buildings` · `PATCH /buildings/:id` · `PATCH /buildings/:id/(activate|deactivate)`
`GET|POST /departments` · `PATCH /departments/:id` · `PATCH /departments/:id/(activate|deactivate)`
- A building can't be deactivated while it has non-inactive meters; same for departments.
- A department with a building only accepts meters from that building.

## Meters
`GET /meters?buildingId&departmentId&type&status&search` · `GET /meters/:id` · `POST /meters` · `PATCH /meters/:id` · `PATCH /meters/:id/status`
- Submeters must reference an **active main meter in the same building**.
- A main meter with submeters can't change type or building. The unit is locked once readings exist.
- `multiplier` is a positive decimal (default `1`) applied to cumulative deltas. It is locked once readings exist.

## Readings
`GET /readings?meterId&buildingId&departmentId&status&from&to&page&pageSize` -> `{ items, total, page, pageSize }` (page size <= 100)
`POST /readings` · `PATCH /readings/:id/correct` · `PATCH /readings/:id/review` · `GET /readings/:id/corrections`
`POST /readings/imports/preview` · `POST /readings/imports` (fields: `file`, optional `utcOffsetMinutes`)

**Consumption rules** (single implementation: `backend/src/readings/consumption.ts`):
- Meters are cumulative. Consumption = value - previous **VALID** reading; the first reading is a baseline.
- A reading lower than its predecessor (or higher than its successor) is saved as `NEEDS_REVIEW` and excluded.
- **Approve** a lower reading = meter reset/replacement -> it becomes a *baseline* (`isBaseline: true`, consumption `null`).
  Consumption is never negative.
- **Reject** excludes it permanently. **Correct** keeps the old value and the reason in the history.
- Future-dated readings (> 5 min ahead) and duplicate timestamps per meter are refused.
- Writes to one meter are serialised with a database advisory lock, so concurrent requests can't corrupt its series.

**Import file:** CSV, XLSX or XLS, <= 5 MB and 5,000 rows. Columns (flexible names): *Meter ID*, *Reading date*,
*Reading value*, optional *Notes*. Dates: `2026-01-31` or `2026-01-31 08:00` (or Excel date cells). Zone-less times
are read in the uploader's zone (`utcOffsetMinutes`); `03/04/2026`-style dates are rejected as ambiguous.
Blank or non-numeric values are rejected (never imported as 0). Each meter's rows import atomically.

## Error format
Every error, from every endpoint:
```json
{ "statusCode": 400, "code": "VALIDATION_ERROR",
  "message": "Please correct the highlighted fields and try again.",
  "details": [{ "field": "email", "message": "Enter a valid e-mail address." }],
  "requestId": "0b6f...", "timestamp": "2026-12-02T10:15:00.000Z" }
```
`code` is one of `VALIDATION_ERROR, BAD_REQUEST, UNAUTHENTICATED, FORBIDDEN, NOT_FOUND, CONFLICT, PAYLOAD_TOO_LARGE,
RATE_LIMITED, INTERNAL_ERROR`. `message` is always safe to display; for 5xx it is a fixed generic sentence and the
real cause is logged server-side against `requestId` (also sent as the `X-Request-Id` header).

## Energy consumption monitoring (Module 5)
`GET /consumption/overview?from&to&buildingId&departmentId&meterId&granularity`

- `granularity`: `hour`, `day`, `week` or `month` (default `day`).
- Response includes summary KPIs, a time series, building / department / meter breakdowns, latest valid reading and data-quality metadata.
- Consumption per valid interval is `(current cumulative reading - previous valid cumulative reading) × meter.multiplier`.
- First readings and approved reset baselines do not create consumption intervals. Readings awaiting review and rejected readings are excluded.
- Different units are not added together. When more than one unit is selected, the response returns `totalsByUnit` and suppresses the combined series / KPI.
- Hourly charting is suppressed when the median interval between readings is greater than 90 minutes; the API returns a reason rather than inventing hourly values.
- `from` and `to` are ISO date-time values. Defaults are the previous 30 days through the current time.

## Utility billing (Module 6)

All endpoints require authentication and automatically scope records to the authenticated user's organization.

- `GET /api/v1/billing/summary` — invoice, paid, outstanding, pending and overdue totals.
- `GET /api/v1/billing/invoices` — organization invoice list (optional `status` filter).
- `POST /api/v1/billing/invoices` — create invoice; total is calculated server-side from energy charges, taxes and other charges.
- `GET /api/v1/billing/invoices/:id` — invoice detail and payment history.
- `POST /api/v1/billing/invoices/:id/reconcile` — compare billed units with valid meter consumption over the billing period.
- `POST /api/v1/billing/invoices/:id/payments` — record full or partial payment; overpayment is rejected.
- `POST /api/v1/billing/invoices/:id/attachment` — multipart field `file`, PDF/PNG/JPEG up to 10 MB.
- `GET /api/v1/billing/invoices/:id/attachment` — authenticated attachment download.

Reconciliation and payment status are independent. For a building-level invoice, only main meters are included to avoid double-counting submeters. Meter-specific invoices compare only the selected meter and require a matching unit.


## Department energy budgets (Module 7)

All endpoints require authentication and are scoped to the authenticated organization.

- `GET /api/v1/budgets?from&to&departmentId` — active budgets with actual expenditure, utilization, remaining balance, variance, status and source count.
- `POST /api/v1/budgets` — create a department budget.
- `PATCH /api/v1/budgets/:id` — update budget configuration. A `changeReason` is required; the prior configuration is stored as an immutable revision.
- `GET /api/v1/budgets/:id/revisions` — retrieve version history.

Allocation methods:
- `PER_UNIT_TARIFF`: valid department meter consumption multiplied by the configured tariff rate in the budget currency per meter unit. Requires `tariffRate`.
- `ALLOCATED_INVOICE`: eligible same-currency utility invoice costs are assigned directly when an invoice names the department, or allocated by department consumption for building-level invoices. Invoice billing periods may overlap the budget period; costs are prorated by overlapping calendar days. Meter-specific invoices are assigned to the meter's department. For building-level shares, submeter consumption is preferred when available, otherwise main-meter consumption is used. No cross-currency conversion is performed.

Utilization is actual expenditure / budget amount × 100. Remaining balance is budget amount minus actual expenditure; variance is actual expenditure minus budget amount. Status is `APPROACHING` at the configured warning percentage (default 80%), and `EXCEEDED` at 100% or above. Different budgets and currencies are reported independently.


## Thresholds and alerts (Module 8)

All routes require authentication and are scoped to the authenticated organization.

- `GET /api/v1/alerts/rules` — list consumption threshold rules.
- `POST /api/v1/alerts/rules` — create a meter, building, or department threshold rule. Fields: `name`, `targetType`, exactly one matching target ID, `period` (`DAILY|WEEKLY|MONTHLY`), `threshold`, optional `severity` and `cooldownMinutes`.
- `PATCH /api/v1/alerts/rules/:id` — update a rule or enable/disable it.
- `GET /api/v1/alerts?status` — list alerts, optionally filtered by status.
- `POST /api/v1/alerts/evaluate` — evaluate enabled consumption rules and active department budgets immediately.
- `GET /api/v1/alerts/:id` — alert detail and history.
- `PATCH /api/v1/alerts/:id` — acknowledge, investigate, resolve/reopen, assign to an active organization user, and record a note.
- `GET /api/v1/alerts/:id/history` — immutable alert activity history.
- `GET /api/v1/notifications` — current user's in-app notifications.
- `PATCH /api/v1/notifications/:id/read` — mark a notification as read.

Consumption evaluation uses only VALID readings with non-null calculated consumption. Daily, weekly and monthly windows use UTC calendar boundaries. Building and department totals prefer SUBMETER consumption when available to avoid parent/child double-counting. Unresolved alerts are deduplicated by rule and affected entity; a configurable cooldown suppresses repeat alerts after resolution. New alerts create in-app notifications for active users in the same organization. No email delivery is configured by this module.

Budget evaluation uses the configured budget warning threshold and creates WARNING alerts at the warning percentage and CRITICAL alerts at 100% utilization. For per-unit tariff budgets it uses valid department consumption and the configured tariff. Invoice-allocation budgets currently use same-currency invoices assigned directly to the department.


## Benchmark and comparison analytics (Module 9)

All endpoints require authentication. Organization scope is taken from the authenticated session.

- `GET /api/v1/consumption/compare?from&to&buildingId&departmentId` — compare the selected reporting period with the immediately preceding period of equal duration. Returns totals, absolute differences and percentage changes separately for each measurement unit.
- `GET /api/v1/consumption/benchmark?from&to&dimension` — rank buildings or departments (`dimension=BUILDING|DEPARTMENT`) by valid consumption, with peer averages, rank, share of unit total, contributing meter count and percentage difference from peer average.

Only VALID readings with calculated consumption are used. Parent and submeter readings are not added together: where submeters exist for a building and unit, submeter totals are used instead of main-meter totals. Rankings and comparisons are kept separate by measurement unit. Peer averages compare entities within the same organization and selected date range; they are not external industry standards or regulatory benchmarks. No additional demo records or database tables are required.


## Energy efficiency reporting (Module 10)

All routes require authentication and are scoped to the authenticated organization.

- `GET /api/v1/consumption/efficiency-report?from&to&buildingId&departmentId` — organization energy-efficiency report for a selected date range, optionally filtered by building and/or department. Returns valid consumption interval counts, active meters, readings needing review, totals by measurement unit, current-versus-previous equal-duration period changes, building and department performance, average consumption per contributing meter, unit share and data-based observations.

The report uses only VALID readings with non-null calculated consumption. Readings needing review are excluded. Parent and submeter readings are not added together; submeter consumption is preferred for the same entity and unit. Measurement units remain separate. Average per meter is descriptive only: this project dataset does not include floor area, occupancy, production output or external industry standards, so the report does not claim a normalized energy-intensity score or certify regulatory/industry efficiency.

The frontend report is available at **Energy → Efficiency reports** and supports CSV export. No new database tables, migrations or demo records are required.
