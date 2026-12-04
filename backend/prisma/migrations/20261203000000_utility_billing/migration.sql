CREATE TYPE "InvoiceReconciliationStatus" AS ENUM ('NOT_RECONCILED', 'MATCHED', 'DISCREPANCY', 'REVIEWED');

CREATE TABLE "UtilityInvoice" (
  "id" UUID NOT NULL,
  "organizationId" UUID NOT NULL,
  "buildingId" UUID,
  "meterId" UUID,
  "invoiceNumber" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "billingPeriodStart" TIMESTAMP(3) NOT NULL,
  "billingPeriodEnd" TIMESTAMP(3) NOT NULL,
  "billedUnits" DECIMAL(18,4) NOT NULL,
  "unit" TEXT NOT NULL DEFAULT 'kWh',
  "energyCharges" DECIMAL(18,2) NOT NULL,
  "taxes" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "otherCharges" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "totalAmount" DECIMAL(18,2) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'PKR',
  "issueDate" TIMESTAMP(3),
  "dueDate" TIMESTAMP(3) NOT NULL,
  "notes" TEXT,
  "attachmentOriginalName" TEXT,
  "attachmentStorageName" TEXT,
  "attachmentMimeType" TEXT,
  "reconciliationStatus" "InvoiceReconciliationStatus" NOT NULL DEFAULT 'NOT_RECONCILED',
  "recordedConsumption" DECIMAL(18,4),
  "consumptionDifference" DECIMAL(18,4),
  "reconciliationNotes" TEXT,
  "reconciledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "UtilityInvoice_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "InvoicePayment" (
  "id" UUID NOT NULL,
  "invoiceId" UUID NOT NULL,
  "amount" DECIMAL(18,2) NOT NULL,
  "paymentDate" TIMESTAMP(3) NOT NULL,
  "reference" TEXT,
  "method" TEXT,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InvoicePayment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "UtilityInvoice_organizationId_invoiceNumber_key" ON "UtilityInvoice"("organizationId", "invoiceNumber");
CREATE INDEX "UtilityInvoice_organizationId_dueDate_idx" ON "UtilityInvoice"("organizationId", "dueDate");
CREATE INDEX "UtilityInvoice_organizationId_billingPeriodStart_billingPeriodEnd_idx" ON "UtilityInvoice"("organizationId", "billingPeriodStart", "billingPeriodEnd");
CREATE INDEX "UtilityInvoice_organizationId_reconciliationStatus_idx" ON "UtilityInvoice"("organizationId", "reconciliationStatus");
CREATE INDEX "InvoicePayment_invoiceId_paymentDate_idx" ON "InvoicePayment"("invoiceId", "paymentDate");

ALTER TABLE "UtilityInvoice" ADD CONSTRAINT "UtilityInvoice_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "UtilityInvoice" ADD CONSTRAINT "UtilityInvoice_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "Building"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "InvoicePayment" ADD CONSTRAINT "InvoicePayment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "UtilityInvoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
