-- Associate legacy building-level invoices with the building's main meter when possible.
-- Historical invoices that cannot be matched remain visible but need a meter assignment before reconciliation.
UPDATE "UtilityInvoice" AS invoice
SET "meterId" = (
  SELECT meter."id"
  FROM "ElectricityMeter" AS meter
  WHERE meter."organizationId" = invoice."organizationId"
    AND meter."buildingId" = invoice."buildingId"
    AND meter."meterType" = 'MAIN'
  ORDER BY meter."createdAt" ASC
  LIMIT 1
)
WHERE invoice."meterId" IS NULL
  AND invoice."buildingId" IS NOT NULL;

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
