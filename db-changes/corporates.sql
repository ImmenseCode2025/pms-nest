-- =====================================================================
-- Table: corporates
-- =====================================================================

-- 2026-12-24: Add latitude and longitude columns
ALTER TABLE `corporates`
  ADD COLUMN `latitude`  VARCHAR(50) NULL DEFAULT NULL AFTER `location`,
  ADD COLUMN `longitude` VARCHAR(50) NULL DEFAULT NULL AFTER `latitude`;
