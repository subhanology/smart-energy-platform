-- A multiplier converts raw cumulative meter units into the configured consumption unit.
-- Existing meters retain their historical behavior with a multiplier of 1.
ALTER TABLE "ElectricityMeter"
ADD COLUMN "multiplier" DECIMAL(12, 6) NOT NULL DEFAULT 1;
