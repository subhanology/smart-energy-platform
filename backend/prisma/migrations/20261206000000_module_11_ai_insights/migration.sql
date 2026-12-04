CREATE TYPE "ForecastTargetType" AS ENUM ('ORGANIZATION','BUILDING','DEPARTMENT','METER');
CREATE TYPE "ForecastGranularity" AS ENUM ('DAILY');
CREATE TYPE "AIAnomalyStatus" AS ENUM ('OPEN','REVIEWED','CONFIRMED','DISMISSED');

CREATE TABLE "EnergyForecast" (
  "id" UUID NOT NULL,
  "organizationId" UUID NOT NULL,
  "targetType" "ForecastTargetType" NOT NULL,
  "targetId" UUID,
  "targetName" TEXT NOT NULL,
  "granularity" "ForecastGranularity" NOT NULL DEFAULT 'DAILY',
  "unit" TEXT NOT NULL,
  "modelName" TEXT NOT NULL,
  "budgetRisk" JSONB,
  "historyFrom" TIMESTAMP(3) NOT NULL,
  "historyTo" TIMESTAMP(3) NOT NULL,
  "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EnergyForecast_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EnergyForecast_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE "EnergyForecastPoint" (
  "id" UUID NOT NULL,
  "forecastId" UUID NOT NULL,
  "periodStart" TIMESTAMP(3) NOT NULL,
  "predicted" DECIMAL(18,4) NOT NULL,
  "lowerBound" DECIMAL(18,4) NOT NULL,
  "upperBound" DECIMAL(18,4) NOT NULL,
  "actualConsumption" DECIMAL(18,4),
  "absoluteError" DECIMAL(18,4),
  "percentageError" DECIMAL(10,4),
  CONSTRAINT "EnergyForecastPoint_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EnergyForecastPoint_forecastId_fkey" FOREIGN KEY ("forecastId") REFERENCES "EnergyForecast"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "EnergyAnomaly" (
  "id" UUID NOT NULL,
  "organizationId" UUID NOT NULL,
  "meterId" UUID NOT NULL,
  "readingId" UUID NOT NULL,
  "buildingId" UUID NOT NULL,
  "departmentId" UUID,
  "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "periodStart" TIMESTAMP(3) NOT NULL,
  "observedConsumption" DECIMAL(18,4) NOT NULL,
  "expectedConsumption" DECIMAL(18,4) NOT NULL,
  "deviationPercent" DECIMAL(10,4) NOT NULL,
  "severity" "AlertSeverity" NOT NULL,
  "explanation" TEXT NOT NULL,
  "indicators" JSONB NOT NULL,
  "status" "AIAnomalyStatus" NOT NULL DEFAULT 'OPEN',
  "reviewNote" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "reviewedById" UUID,
  CONSTRAINT "EnergyAnomaly_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EnergyAnomaly_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "EnergyAnomaly_meterId_fkey" FOREIGN KEY ("meterId") REFERENCES "ElectricityMeter"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "EnergyAnomaly_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "Building"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "EnergyAnomaly_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "EnergyAnomaly_readingId_fkey" FOREIGN KEY ("readingId") REFERENCES "MeterReading"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "EnergyAnomaly_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "EnergyForecast_organizationId_generatedAt_idx" ON "EnergyForecast"("organizationId","generatedAt");
CREATE INDEX "EnergyForecast_organizationId_targetType_targetId_generatedAt_idx" ON "EnergyForecast"("organizationId","targetType","targetId","generatedAt");
CREATE UNIQUE INDEX "EnergyForecastPoint_forecastId_periodStart_key" ON "EnergyForecastPoint"("forecastId","periodStart");
CREATE INDEX "EnergyForecastPoint_forecastId_periodStart_idx" ON "EnergyForecastPoint"("forecastId","periodStart");
CREATE UNIQUE INDEX "EnergyAnomaly_readingId_key" ON "EnergyAnomaly"("readingId");
CREATE INDEX "EnergyAnomaly_organizationId_status_detectedAt_idx" ON "EnergyAnomaly"("organizationId","status","detectedAt");
CREATE INDEX "EnergyAnomaly_organizationId_meterId_periodStart_idx" ON "EnergyAnomaly"("organizationId","meterId","periodStart");

CREATE TABLE "EnergyForecastHistoryPoint" (
  "id" UUID NOT NULL,
  "forecastId" UUID NOT NULL,
  "periodStart" TIMESTAMP(3) NOT NULL,
  "actualConsumption" DECIMAL(18,4) NOT NULL,
  CONSTRAINT "EnergyForecastHistoryPoint_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EnergyForecastHistoryPoint_forecastId_fkey" FOREIGN KEY ("forecastId") REFERENCES "EnergyForecast"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "EnergyForecastHistoryPoint_forecastId_periodStart_key" ON "EnergyForecastHistoryPoint"("forecastId","periodStart");
CREATE INDEX "EnergyForecastHistoryPoint_forecastId_periodStart_idx" ON "EnergyForecastHistoryPoint"("forecastId","periodStart");
