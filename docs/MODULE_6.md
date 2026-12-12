# Module 6 — Utility Billing and Payment Reconciliation

## Scope

This module manages electricity invoices received by an organization. It is not a utility-provider billing or electricity-sales platform.

### Implemented workflows

1. Create and list utility invoices linked to a specific meter, with provider, invoice number, billing period, billed units (kWh), invoice amount, currency, issue date and due date.
2. The invoice amount is the invoice total. Taxes, other charges and invoice notes are not separately collected. Duplicate invoice numbers are rejected within the same organization.
3. Attach a PDF, PNG or JPEG invoice document (maximum 10 MB) and download it through an authenticated, organization-scoped endpoint.
4. Reconcile billed units with valid consumption from the invoice's selected meter during the billing period. The difference is `billed units - recorded consumption`.
5. Reconciliation is meter-specific; the invoice is not assigned to a building or organization-wide meter group. New invoices require a kWh meter.
6. Record full or partial payments with date, amount, reference, method and notes. Overpayments are rejected, including concurrent payment attempts (invoice row is locked in the transaction).
7. Calculate paid amount, outstanding balance and payment status (`PENDING`, `PARTIALLY_PAID`, `PAID`, `OVERDUE`) from invoice and payment records. Reconciliation status is independent from payment status.
8. Show payment history and organization summaries grouped by currency; currencies are never added together.

## Database changes

Migrations: `20261203000000_utility_billing`, `20261209193000_meter_linked_invoice_cleanup`

Adds `UtilityInvoice`, `InvoicePayment` and `InvoiceReconciliationStatus`. The follow-up migration removes unused invoice tax, extra-charge, notes, building and department columns, links invoices to meters, and attempts to associate older building-level invoices with the building's main meter. Older invoices that cannot be matched remain visible but cannot be reconciled until assigned a meter.

## API

All endpoints are under `/api/v1/billing` and require the normal authenticated session:

- `GET /summary`
- `GET /invoices`
- `POST /invoices`
- `GET /invoices/:id`
- `POST /invoices/:id/reconcile`
- `POST /invoices/:id/payments`
- `POST /invoices/:id/attachment` (multipart `file`)
- `GET /invoices/:id/attachment`

## File storage note

For this development build, invoice attachments are stored in `backend/uploads/invoices`. This directory is excluded from source control and ZIP distribution. Back it up and configure persistent private storage before production deployment. The authenticated download endpoint checks organization ownership before serving a file.

## Install and verify on Windows

From `backend`:

```powershell
npm install
npx prisma generate
npx prisma validate
npx prisma migrate status
npx prisma migrate deploy
npm run build
npm test
npm run start:dev
```

From a second terminal, in `frontend`:

```powershell
npm install
npm run typecheck
npm test
npm run build
npm run dev
```

Keep the existing `backend/.env` locally; do not put it in a shared project archive. Do not run `prisma migrate reset`.
