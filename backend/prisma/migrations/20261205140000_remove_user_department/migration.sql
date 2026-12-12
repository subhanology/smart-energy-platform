-- Remove the user-to-department assignment. Department-to-meter relationships remain unchanged.
ALTER TABLE "User" DROP CONSTRAINT IF EXISTS "User_departmentId_fkey";
DROP INDEX IF EXISTS "User_departmentId_idx";
ALTER TABLE "User" DROP COLUMN IF EXISTS "departmentId";
