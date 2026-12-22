-- =====================================================================
-- Drop unused columns from corporate_cards
-- =====================================================================

-- 2026-12-22: These columns have no foreign key or index on them.
-- Data in these columns is lost permanently; take a backup first if it
-- may be needed later.

ALTER TABLE corporate_cards
  DROP COLUMN requestId,
  DROP COLUMN cardStatus,
  DROP COLUMN requestDate,
  DROP COLUMN approvalRemarks,
  DROP COLUMN approvedBy,
  DROP COLUMN approvedDate,
  DROP COLUMN otpCode,
  DROP COLUMN otpExpired;
