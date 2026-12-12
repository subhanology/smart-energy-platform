# Module 9 — Benchmark and Comparison Analytics

## Purpose
Provide longer-range comparison analytics and organization-internal benchmarks using the existing validated meter-reading dataset. This module adds no seed data and no database tables.

## Features
- Compare any selected reporting period with the immediately preceding period of equal duration.
- Calculate absolute and percentage change for each measurement unit.
- Rank organization buildings or departments by consumption for a selected period.
- Show peer average, rank, share of unit total, difference from peer average and contributing meter count.
- Filter period comparison by building and/or department.
- Keep each measurement unit separate; never add kWh to another unit.

## Calculation and data-quality rules
- Only readings with status VALID and a non-null calculated consumption value are included.
- Existing cumulative-reading consumption values are reused; this module does not recalculate or alter readings.
- Parent and submeter readings are not added together. For a building and measurement unit with submeter readings, the submeter total is used instead of its main-meter total.
- Previous-period comparison uses the immediately preceding period with the same elapsed duration as the selected period.
- Percentage change is not reported when the previous period has a zero baseline.
- Peer averages are descriptive comparisons between buildings/departments in the same organization and selected date range. They are not external industry standards, regulatory benchmarks, or targets.

## API
See the Module 9 section in `docs/API.md`.

- `GET /api/v1/consumption/compare?from&to&buildingId&departmentId`
- `GET /api/v1/consumption/benchmark?from&to&dimension=BUILDING|DEPARTMENT`

## User interface
Open **Energy → Benchmark analytics**. Select the date range and benchmark dimension to view period-over-period change and entity rankings.

## Data and migration safety
- Uses existing organizations, buildings, departments, meters and valid consumption intervals.
- No demo data generation or manual data entry is needed.
- No Prisma schema changes or database migration are introduced.
- Existing readings, budgets, invoices and alerts are read-only inputs to this module.
