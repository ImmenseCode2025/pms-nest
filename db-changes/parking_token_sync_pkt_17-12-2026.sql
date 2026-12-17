-- =====================================================================
-- Synced tokens: UTC -> Pakistan time (+5 hours)
-- =====================================================================

-- 2026-12-17: Tokens pushed by site servers were saved in UTC.
-- The tokens-push fix now saves Pakistan time. This file moves the
-- old synced tokens (syncUuid IS NOT NULL) forward by 5 hours.
--
-- Run ONCE, right after the fix is deployed (pause sync if possible).
-- Running it twice adds 10 hours.

-- 1) Backup
CREATE TABLE parking_token_bkp_sync_pkt AS
SELECT * FROM parking_token WHERE syncUuid IS NOT NULL;

-- 2) Preview
SELECT id, checkInDateTime, DATE_ADD(checkInDateTime, INTERVAL 5 HOUR) AS new_checkin,
       checkOutDateTime, DATE_ADD(checkOutDateTime, INTERVAL 5 HOUR) AS new_checkout
FROM parking_token
WHERE syncUuid IS NOT NULL
LIMIT 20;

-- 3) Update
UPDATE parking_token
SET checkInDateTime   = DATE_ADD(checkInDateTime, INTERVAL 5 HOUR),
    checkOutDateTime  = DATE_ADD(checkOutDateTime, INTERVAL 5 HOUR),
    generatedDateTime = DATE_ADD(generatedDateTime, INTERVAL 5 HOUR)
WHERE syncUuid IS NOT NULL;

-- Undo (if needed):
-- UPDATE parking_token p
-- JOIN parking_token_bkp_sync_pkt b ON b.id = p.id
-- SET p.checkInDateTime = b.checkInDateTime,
--     p.checkOutDateTime = b.checkOutDateTime,
--     p.generatedDateTime = b.generatedDateTime;
