-- Invoices are associated with a specific electricity meter. Existing meter IDs are retained;
-- historical invoices without a meter remain readable but cannot be reconciled until migrated.
ALTER TABLE "UtilityInvoice"
  DROP COLUMN IF EXISTS "taxes",
  DROP COLUMN IF EXISTS "otherCharges",
  DROP COLUMN IF EXISTS "notes",
  DROP COLUMN IF EXISTS "buildingId",
  DROP COLUMN IF EXISTS "departmentId";

ALTER TABLE "UtilityInvoice"
  ADD CONSTRAINT "UtilityInvoice_meterId_fkey"
  FOREIGN KEY ("meterId") REFERENCES "ElectricityMeter"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "UtilityInvoice_organizationId_meterId_idx"
  ON "UtilityInvoice"("organizationId", "meterId");
