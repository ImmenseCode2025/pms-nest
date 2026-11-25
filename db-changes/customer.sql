-- =====================================================================
-- Table: customer
-- =====================================================================

-- 2026-11-25: Store customer location directly on the customer (like user / parking_site)
--   - Add: location (TEXT), latitude, longitude

ALTER TABLE `customer`
  ADD COLUMN `location`  TEXT        NULL DEFAULT NULL AFTER `fullAddress`,
  ADD COLUMN `latitude`  VARCHAR(50) NULL DEFAULT NULL AFTER `location`,
  ADD COLUMN `longitude` VARCHAR(50) NULL DEFAULT NULL AFTER `latitude`;
