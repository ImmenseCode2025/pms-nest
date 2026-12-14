-- Alter table parking_token to add POS and FOC operator columns (handheld check-out)
ALTER TABLE `parking_token`
  ADD COLUMN `pos_id` INT NULL DEFAULT NULL,
  ADD COLUMN `foc_operator_id` INT NULL DEFAULT NULL;
