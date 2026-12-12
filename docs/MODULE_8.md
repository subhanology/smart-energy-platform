# Module 8 — Thresholds and Alerts

## Scope
- Configure consumption thresholds for meters, buildings and departments.
- Evaluate daily, weekly and monthly consumption against enabled rules.
- Evaluate active department budgets against warning and exceeded limits.
- Generate alerts with severity, affected entity, observed value, threshold and period.
- Manage alert lifecycle: acknowledge, investigate, assign, resolve and reopen.
- Preserve activity history and create in-app notifications for active users in the same organization.
- Suppress duplicate unresolved conditions and apply configurable cooldowns.

## Data integrity and security
- Every rule, alert and notification is organization-scoped.
- Target entities and assignees are validated against the authenticated organization.
- Only VALID readings with calculated consumption are considered.
- For building and department aggregates, submeters are preferred when present to avoid double counting.
- Notifications are in-app only; no email delivery provider is configured.

## API
See the Module 8 section in `docs/API.md` for endpoints and request details.

## Evaluation behavior
Evaluation runs after reading creation, correction, review, and successful imports, and can also be requested with `POST /api/v1/alerts/evaluate`.
Budget rules are evaluated for budgets whose periods include the current date. Consumption thresholds use UTC calendar periods.
