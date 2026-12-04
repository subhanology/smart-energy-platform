# Module 11 — AI energy forecasting and abnormal usage detection

Module 11 adds organization-scoped daily consumption forecasts and a separate AI anomaly review workflow. It uses only valid, calculated consumption from cumulative meter readings. It does not create or interpolate missing meter readings.

## Forecasting

- Endpoint: `POST /api/v1/ai-insights/forecasts`
- Scope: whole organization (default), one building, one department, or one meter. Only one optional scope ID may be supplied.
- Horizon: 7, 14 or 30 days (default 7).
- History: up to 180 days; at least 14 distinct days with valid consumption are required.
- Aggregated scopes use active MAIN meters to avoid double-counting main meters and submeters. A selected individual meter is forecast directly.
- Meters with different measurement units cannot be combined in one forecast.
- The current model is an ordinary least-squares daily trend. Missing calendar days are not fabricated; the regression uses actual elapsed calendar days.
- Each future estimate includes an approximate 95% prediction interval based on historical residual variation. This is uncertainty information, not a guarantee.
- The UI displays the latest 14 historical actual daily totals alongside future predictions.

### Budget risk

The forecast checks active department budgets using the `PER_UNIT_TARIFF` allocation method that overlap the forecast horizon. It converts each budget amount into an energy allowance using its configured tariff rate and compares the forecast total with the allowance. Allocated-invoice budgets are not treated as energy limits. When no eligible budget exists, the UI explains that a comparison is unavailable.

## Abnormal usage detection

- Manual scan: `POST /api/v1/ai-insights/anomalies/detect`
- Findings: `GET /api/v1/ai-insights/anomalies?status=OPEN`
- Review: `PATCH /api/v1/ai-insights/anomalies/:id/review`
- New, corrected, approved/rejected, and imported readings trigger an asynchronous scan for the affected meter(s). The scan is also available manually.
- The detector compares each recent valid interval's consumption rate with the median rate from up to 28 earlier intervals. It requires at least 7 baseline intervals and flags a two-sided deviation when the absolute robust deviation score is at least 3.5 or the absolute rate deviation is at least 50% from the baseline. Findings from the latest 30 days are considered.
- Each finding records the affected meter, building, department (if assigned), reading, observed and expected consumption, deviation, severity, indicators and explanation. An in-app notification is created for active users in the same organization.
- Findings use a separate `EnergyAnomaly` data model and are not mixed with Module 8 rule-based threshold alerts.
- Users can mark a finding reviewed, confirmed, or dismissed and save an investigation note.

## Forecast evaluation

- Endpoint: `POST /api/v1/ai-insights/forecasts/evaluate`
- New readings trigger evaluation of saved forecast points for which actual readings are now available.
- Evaluation records actual consumption, absolute error and percentage error. The endpoint can also be run manually.

## Data isolation and interpretation

Every endpoint takes `organizationId` from the authenticated session. Client-supplied organization IDs are not accepted. AI findings identify statistical deviations only: they do not determine equipment failure, energy theft, or the physical cause of an increase. A person must investigate the finding.

## Migration and local setup

Back up the existing PostgreSQL database before applying migrations. Do not reset the database.

```powershell
cd backend
npx prisma generate
npx prisma migrate status
npx prisma migrate deploy
npm run typecheck
npm test
npm run build
```

Then start the backend and frontend using the existing project instructions. Open **Energy → AI forecasting**.

## Known limitations

- Forecasting currently supports daily estimates only, for 7–30 days.
- A forecast needs at least 14 distinct days with valid consumption. Results are statistical estimates and may be weak for sparse or highly seasonal data.
- The baseline model is intentionally explainable and lightweight; it is not a neural network or a trained external Python service.
- Budget risk is available only where an active per-unit tariff budget overlaps the forecast horizon.
- Anomaly detection requires at least 7 earlier valid intervals for a meter. It flags unusual increases, not drops, and does not diagnose their cause.
- Full database-backed integration tests and browser verification must be run in the user's local environment after migration.
