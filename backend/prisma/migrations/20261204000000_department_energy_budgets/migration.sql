CREATE TYPE "BudgetAllocationMethod" AS ENUM ('PER_UNIT_TARIFF', 'ALLOCATED_INVOICE');

CREATE TABLE "DepartmentEnergyBudget" (
  "id" UUID NOT NULL,
  "organizationId" UUID NOT NULL,
  "departmentId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "periodStart" TIMESTAMP(3) NOT NULL,
  "periodEnd" TIMESTAMP(3) NOT NULL,
  "amount" DECIMAL(18,2) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'PKR',
  "allocationMethod" "BudgetAllocationMethod" NOT NULL,
  "tariffRate" DECIMAL(18,6),
  "warningThreshold" DECIMAL(5,2) NOT NULL DEFAULT 80,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DepartmentEnergyBudget_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DepartmentEnergyBudgetRevision" (
  "id" UUID NOT NULL,
  "organizationId" UUID NOT NULL,
  "budgetId" UUID NOT NULL,
  "version" INTEGER NOT NULL,
  "name" TEXT NOT NULL,
  "periodStart" TIMESTAMP(3) NOT NULL,
  "periodEnd" TIMESTAMP(3) NOT NULL,
  "amount" DECIMAL(18,2) NOT NULL,
  "currency" TEXT NOT NULL,
  "allocationMethod" "BudgetAllocationMethod" NOT NULL,
  "tariffRate" DECIMAL(18,6),
  "warningThreshold" DECIMAL(5,2) NOT NULL,
  "changeReason" TEXT NOT NULL,
  "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DepartmentEnergyBudgetRevision_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DepartmentEnergyBudget_organizationId_departmentId_periodStart_periodEnd_idx" ON "DepartmentEnergyBudget"("organizationId", "departmentId", "periodStart", "periodEnd");
CREATE INDEX "DepartmentEnergyBudget_organizationId_isActive_idx" ON "DepartmentEnergyBudget"("organizationId", "isActive");
CREATE UNIQUE INDEX "DepartmentEnergyBudgetRevision_budgetId_version_key" ON "DepartmentEnergyBudgetRevision"("budgetId", "version");
CREATE INDEX "DepartmentEnergyBudgetRevision_organizationId_budgetId_changedAt_idx" ON "DepartmentEnergyBudgetRevision"("organizationId", "budgetId", "changedAt");

ALTER TABLE "DepartmentEnergyBudget" ADD CONSTRAINT "DepartmentEnergyBudget_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DepartmentEnergyBudget" ADD CONSTRAINT "DepartmentEnergyBudget_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DepartmentEnergyBudgetRevision" ADD CONSTRAINT "DepartmentEnergyBudgetRevision_budgetId_fkey" FOREIGN KEY ("budgetId") REFERENCES "DepartmentEnergyBudget"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
