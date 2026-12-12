# Module 10 — Energy Efficiency Reporting

## Purpose
Provide an organization-scoped operational report that helps users review measured energy consumption, compare periods, and identify buildings or departments whose recorded usage has changed. The report uses existing meter-reading, building, department and meter data.

## Features
- Select a reporting date range and optionally filter by building and/or department.
- Compare the selected period with the immediately preceding period of equal elapsed duration.
- Report totals separately for each measurement unit.
- Show valid interval count, active meter count and readings awaiting review.
- Present building and department consumption, prior-period consumption, percentage change, share of the selected total, contributing active meter count and average consumption per contributing meter.
- Generate observations for material organization-wide changes and buildings with notable increases.
- Export the displayed building and department performance rows to CSV.

## Calculation and data-quality rules
- Only readings with status VALID and a non-null calculated consumption value contribute to consumption.
- NEEDS_REVIEW readings are excluded from consumption and shown separately as a data-quality count.
- Existing cumulative-reading consumption values are reused; this module does not recalculate or modify meter readings.
- Main-meter and submeter consumption are not added together. Where a building or department has submeter readings for a unit, only those submeter values are used for that entity/unit.
- Current and previous periods have equal elapsed duration.
- Percentage change is omitted when the previous-period baseline is zero.
- Measurement units are never combined.
- Average per meter is a descriptive consumption total divided by meters contributing valid intervals; it is not a floor-area, occupancy or output-normalized efficiency metric.

## Interpretation boundary
The current project data does not include building floor area, occupancy, production output, weather normalization or external industry benchmarks. Accordingly, this module reports measured usage patterns and relative changes; it does not assign a certified efficiency score, claim regulatory compliance, or label a building inefficient solely from its absolute consumption.

## API and user interface
- GET /api/v1/consumption/efficiency-report?from&to&buildingId&departmentId
- Open **Energy → Efficiency reports**.
- Select the date range and optional building/department filters, then export the report as CSV.

## Data and migration safety
- Reuses existing organizations, buildings, departments, meters and readings.
- No new tables, Prisma schema changes, migrations, demo records or manual data entry are required.
- Existing records are read-only inputs; no reading, invoice, budget or alert data is modified.
