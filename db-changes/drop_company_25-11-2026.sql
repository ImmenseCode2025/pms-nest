-- =====================================================================
-- Drop company concept (CDA / AJCL / KMC tenant table)
-- =====================================================================

-- 2026-11-25: The `company` table is not used anywhere in the NestJS code.
-- Corporates have replaced it. This file removes the table, the tables
-- built around it, and the `company` columns that point to it.
--
-- Data in these tables and columns is lost permanently; take a backup
-- first if it may be needed later.
--
-- Columns dropped:
--   - parking_site.company   (FK parking_site_ibfk_18 -> company.id)
--   - payment.company        (no FK)
--   - wallet.company         (no FK)
--
-- Tables dropped:
--   - company
--   - company_cards
--   - company_qr_code
--   - foc_card      (its FK foc_card_ibfk_10 -> company.id goes with it)
--   - foc_qr_code
--
-- No other table has a foreign key to foc_card or foc_qr_code.

-- 1. Foreign key that points to `company`
ALTER TABLE `parking_site` DROP FOREIGN KEY `parking_site_ibfk_18`;

-- 2. `company` columns (the index on each column is dropped with it)
ALTER TABLE `parking_site` DROP COLUMN `company`;
ALTER TABLE `payment` DROP COLUMN `company`;
ALTER TABLE `wallet` DROP COLUMN `company`;

-- 3. Tables (foc_card first, because it has a FK to company)
DROP TABLE IF EXISTS `foc_card`;
DROP TABLE IF EXISTS `foc_qr_code`;
DROP TABLE IF EXISTS `company_cards`;
DROP TABLE IF EXISTS `company_qr_code`;
DROP TABLE IF EXISTS `company`;
