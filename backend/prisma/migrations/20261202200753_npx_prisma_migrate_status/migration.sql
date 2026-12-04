-- AlterTable
ALTER TABLE "UtilityInvoice" ADD COLUMN     "departmentId" UUID;

-- AddForeignKey
ALTER TABLE "UtilityInvoice" ADD CONSTRAINT "UtilityInvoice_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "UtilityInvoice_organizationId_billingPeriodStart_billingPeriodE" RENAME TO "UtilityInvoice_organizationId_billingPeriodStart_billingPer_idx";
