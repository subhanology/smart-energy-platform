CREATE TYPE "AlertTargetType" AS ENUM ('METER','BUILDING','DEPARTMENT');
CREATE TYPE "AlertPeriod" AS ENUM ('DAILY','WEEKLY','MONTHLY');
CREATE TYPE "AlertSeverity" AS ENUM ('INFO','WARNING','CRITICAL');
CREATE TYPE "AlertStatus" AS ENUM ('OPEN','ACKNOWLEDGED','INVESTIGATING','RESOLVED');
CREATE TYPE "AlertType" AS ENUM ('CONSUMPTION_THRESHOLD','BUDGET_WARNING','BUDGET_EXCEEDED');
CREATE TYPE "AlertHistoryAction" AS ENUM ('CREATED','ACKNOWLEDGED','ASSIGNED','INVESTIGATING','RESOLVED','REOPENED');

CREATE TABLE "AlertRule" (
 "id" UUID PRIMARY KEY, "organizationId" UUID NOT NULL, "name" TEXT NOT NULL,
 "targetType" "AlertTargetType" NOT NULL, "meterId" UUID, "buildingId" UUID, "departmentId" UUID,
 "period" "AlertPeriod" NOT NULL, "threshold" DECIMAL(18,4) NOT NULL,
 "severity" "AlertSeverity" NOT NULL DEFAULT 'WARNING', "cooldownMinutes" INTEGER NOT NULL DEFAULT 1440,
 "enabled" BOOLEAN NOT NULL DEFAULT TRUE, "createdById" UUID NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "AlertRule_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "AlertRule_meterId_fkey" FOREIGN KEY ("meterId") REFERENCES "ElectricityMeter"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "AlertRule_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "Building"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "AlertRule_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "AlertRule_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE "Alert" (
 "id" UUID PRIMARY KEY, "organizationId" UUID NOT NULL, "ruleId" UUID, "type" "AlertType" NOT NULL,
 "severity" "AlertSeverity" NOT NULL, "status" "AlertStatus" NOT NULL DEFAULT 'OPEN',
 "title" TEXT NOT NULL, "description" TEXT NOT NULL, "entityType" "AlertTargetType" NOT NULL,
 "entityId" UUID NOT NULL, "observedValue" DECIMAL(18,4), "thresholdValue" DECIMAL(18,4),
 "periodStart" TIMESTAMP(3), "periodEnd" TIMESTAMP(3), "assignedToId" UUID,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 "resolvedAt" TIMESTAMP(3),
 CONSTRAINT "Alert_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "Alert_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "AlertRule"("id") ON DELETE SET NULL ON UPDATE CASCADE,
 CONSTRAINT "Alert_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE TABLE "AlertHistory" (
 "id" UUID PRIMARY KEY, "alertId" UUID NOT NULL, "action" "AlertHistoryAction" NOT NULL,
 "fromStatus" "AlertStatus", "toStatus" "AlertStatus", "note" TEXT, "assignedToId" UUID,
 "changedById" UUID NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "AlertHistory_alertId_fkey" FOREIGN KEY ("alertId") REFERENCES "Alert"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "AlertHistory_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE "InAppNotification" (
 "id" UUID PRIMARY KEY, "organizationId" UUID NOT NULL, "userId" UUID NOT NULL, "alertId" UUID,
 "title" TEXT NOT NULL, "message" TEXT NOT NULL, "readAt" TIMESTAMP(3),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "InAppNotification_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "InAppNotification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "InAppNotification_alertId_fkey" FOREIGN KEY ("alertId") REFERENCES "Alert"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "AlertRule_organizationId_enabled_targetType_idx" ON "AlertRule"("organizationId","enabled","targetType");
CREATE INDEX "Alert_organizationId_status_createdAt_idx" ON "Alert"("organizationId","status","createdAt");
CREATE INDEX "Alert_organizationId_entityType_entityId_status_idx" ON "Alert"("organizationId","entityType","entityId","status");
CREATE INDEX "Alert_ruleId_entityId_createdAt_idx" ON "Alert"("ruleId","entityId","createdAt");
CREATE INDEX "AlertHistory_alertId_createdAt_idx" ON "AlertHistory"("alertId","createdAt");
CREATE INDEX "InAppNotification_organizationId_userId_readAt_createdAt_idx" ON "InAppNotification"("organizationId","userId","readAt","createdAt");
