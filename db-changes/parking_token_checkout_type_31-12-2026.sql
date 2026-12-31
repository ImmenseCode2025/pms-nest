-- parking_token.token_checkout_type: where the check-out was done ('ticketMachine' | 'handheld').
-- NULL = not checked out yet, or checked out before this column existed.
-- Run BEFORE deploying the new code: token sync and handheld check-out write this column.

ALTER TABLE parking_token
  ADD COLUMN token_checkout_type VARCHAR(150) NULL DEFAULT NULL;
