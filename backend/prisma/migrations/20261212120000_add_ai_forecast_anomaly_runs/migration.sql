CREATE TYPE "AiScopeType" AS ENUM ('METER', 'BUILDING', 'DEPARTMENT');

CREATE TYPE "AiRunStatus" AS ENUM ('COMPLETED', 'INSUFFICIENT_DATA');

CREATE TYPE "AiForecastFrequency" AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY');

CREATE TABLE "AiForecastRun" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "scopeType" "AiScopeType" NOT NULL,
    "scopeId" UUID NOT NULL,
    "unit" TEXT NOT NULL,
    "frequency" "AiForecastFrequency" NOT NULL,
    "status" "AiRunStatus" NOT NULL,
    "modelName" TEXT,
    "predictions" JSONB NOT NULL,
    "metrics" JSONB,
    "message" TEXT,
    "generatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiForecastRun_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AiAnomalyRun" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "scopeType" "AiScopeType" NOT NULL,
    "scopeId" UUID NOT NULL,
    "unit" TEXT NOT NULL,
    "status" "AiRunStatus" NOT NULL,
    "anomalies" JSONB NOT NULL,
    "message" TEXT,
    "generatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiAnomalyRun_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiForecastRun_organizationId_scopeType_scopeId_generatedAt_idx"
ON "AiForecastRun"("organizationId", "scopeType", "scopeId", "generatedAt");

CREATE INDEX "AiAnomalyRun_organizationId_scopeType_scopeId_generatedAt_idx"
ON "AiAnomalyRun"("organizationId", "scopeType", "scopeId", "generatedAt");

ALTER TABLE "AiForecastRun"
ADD CONSTRAINT "AiForecastRun_organizationId_fkey"
FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AiAnomalyRun"
ADD CONSTRAINT "AiAnomalyRun_organizationId_fkey"
FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;