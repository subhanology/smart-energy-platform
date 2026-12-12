# Module 7 — Department-wise Energy Budgets

## Purpose
Create time-bounded energy expenditure budgets for departments, calculate actual expenditure using one explicitly selected allocation method, and compare actuals with approved budget amounts.

## Allocation methods
- **PER_UNIT_TARIFF:** department expenditure = valid recorded consumption for department meters × configured tariff rate. The rate is expressed in the budget currency per meter unit. Readings awaiting review or rejected are excluded. Only department-assigned meters are included; meters without a department are not attributed.
- **ALLOCATED_INVOICE:** allocate eligible utility invoice costs to departments in proportion to each department's valid recorded consumption over the invoice billing period. Only invoices whose billing period overlaps the budget period and whose currency matches the budget are considered. Invoice costs are prorated by the number of overlapping billing days. For an invoice explicitly assigned to a department, its overlapping-period share is assigned directly to that department. For meter-specific invoices, the overlapping-period share is assigned to the meter's department. For building invoices, department shares use department meter consumption in the same building. For building-level department shares, submeter consumption is preferred when available; otherwise main-meter consumption is used, avoiding the addition of parent and child meter readings. Unallocated remainder is not silently assigned.

## Budget lifecycle and history
Creating a budget records version 1. Updating a budget writes the complete prior configuration to DepartmentEnergyBudgetRevision before applying changes and incrementing the version. A change reason is required. Revisions are immutable historical snapshots. Existing meter readings and invoices are never modified by budget updates.

## API
All endpoints require authentication and are scoped to the authenticated organization.

- GET /api/v1/budgets?from=ISO_DATE&to=ISO_DATE&departmentId=UUID — budget list with calculated expenditure, utilization, remaining amount, variance and status.
- POST /api/v1/budgets — create a department budget.
- PATCH /api/v1/budgets/:id — update configuration; changeReason is required.
- GET /api/v1/budgets/:id/revisions — immutable change history.

### Create / update fields
- departmentId, name, periodStart, periodEnd, amount, currency
- allocationMethod: PER_UNIT_TARIFF or ALLOCATED_INVOICE
- tariffRate: required for PER_UNIT_TARIFF; must be omitted for ALLOCATED_INVOICE
- warningThreshold: percentage from 1 to 100; defaults to 80
- changeReason: required on update

## Calculation semantics
- Actual expenditure is calculated from valid consumption intervals whose reading timestamps fall inside the budget period.
- Budget utilization = actual expenditure / budget amount × 100.
- Remaining = budget amount − actual expenditure; can be negative when over budget.
- Variance = actual expenditure − budget amount; positive means overspend.
- Status: EXCEEDED at 100% or more; APPROACHING at or above the configured warning threshold; otherwise WITHIN_BUDGET.
- Currency values are never combined across currencies. If a department has overlapping budgets, each budget is reported independently.

## Example
A department budget of PKR 200,000 and calculated expenditure of PKR 175,000 has 87.5% utilization, PKR 25,000 remaining, and status APPROACHING when its warning threshold is 80%.
