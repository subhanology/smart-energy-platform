-- The application uses one role for all users in an organization.
-- Preserve the existing PostgreSQL AppRole enum and existing user values.
-- No role conversion is required.

-- Marks a reading approved as a new baseline after a meter reset/replacement.
ALTER TABLE "MeterReading"
ADD COLUMN "isBaseline" BOOLEAN NOT NULL DEFAULT false;

-- Supports the organization-wide, newest-first readings list.
CREATE INDEX "MeterReading_organizationId_readingAt_idx"
ON "MeterReading"("organizationId", "readingAt");
