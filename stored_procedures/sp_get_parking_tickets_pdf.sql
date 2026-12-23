DROP PROCEDURE IF EXISTS sp_get_parking_tickets_pdf;

DELIMITER $$

CREATE PROCEDURE sp_get_parking_tickets_pdf(
    IN p_search      VARCHAR(100),
    IN p_site_id     INT,
    IN p_vehicle_type INT,
    IN p_device_type  VARCHAR(50),
    IN p_start_date  VARCHAR(50),
    IN p_end_date    VARCHAR(50)
)
BEGIN
    DECLARE v_search VARCHAR(120) DEFAULT NULL;
    DECLARE v_start  VARCHAR(50)  DEFAULT NULL;
    DECLARE v_end    VARCHAR(50)  DEFAULT NULL;
    DECLARE v_device VARCHAR(50)  DEFAULT NULL;

    IF p_search IS NOT NULL AND TRIM(p_search) != '' THEN
        SET v_search = CONCAT('%', TRIM(p_search), '%');
    END IF;

    IF p_start_date IS NOT NULL AND TRIM(p_start_date) != '' THEN
        IF LENGTH(TRIM(p_start_date)) = 10 THEN
            SET v_start = CONCAT(TRIM(p_start_date), ' 00:00:00');
        ELSE
            SET v_start = TRIM(p_start_date);
        END IF;
    END IF;

    IF p_end_date IS NOT NULL AND TRIM(p_end_date) != '' THEN
        IF LENGTH(TRIM(p_end_date)) = 10 THEN
            SET v_end = CONCAT(TRIM(p_end_date), ' 23:59:59');
        ELSE
            SET v_end = TRIM(p_end_date);
        END IF;
    END IF;

    IF p_device_type IS NOT NULL AND TRIM(p_device_type) != '' THEN
        SET v_device = LOWER(TRIM(p_device_type));
    END IF;

    -- =========================================================================
    -- Complete Filtered Rows for Export Reports (PDF & Excel) - single table: parking_token
    -- =========================================================================
    SELECT
        pt.id AS id,
        CASE WHEN pt.tokenType = 'handheld' THEN 'Handheld' ELSE 'System' END AS source,
        COALESCE(pt.tokenNumber, CONCAT('REC-', pt.id)) AS slip_number,
        pt.carNo AS vehicle_number,
        ps.id AS site_id,
        ps.name AS site_name,
        vt.id AS vehicle_type_id,
        vt.name AS vehicle_type,
        CASE
            WHEN COALESCE(pt.paymentMethod, 0) = 14 THEN 0.00
            ELSE COALESCE(pt.amount, pp.amount, 0.00)
        END AS amount,
        pt.checkInDateTime AS check_in_date_time,
        pt.checkOutDateTime AS check_out_date_time,
        pt.status AS status,
        CASE
            WHEN COALESCE(pt.paymentMethod, 0) = 0 THEN 'Unpaid'
            ELSE pm.name
        END AS payment_method,
        op.username AS operator_name,
        out_op.username AS check_out_operator_name,
        pay_op.username AS payment_operator_name,
        CASE
            WHEN pt.tokenType = 'handheld' THEN hw.ipOrApi
            ELSE NULL
        END AS handheld_device
    FROM parking_token pt
    INNER JOIN parking_site ps ON pt.site = ps.id
    LEFT JOIN vehicle_type vt ON vt.id = pt.vehicleType
    LEFT JOIN parking_price pp ON pp.vehicleType = pt.vehicleType AND pp.siteId = pt.site
    LEFT JOIN payment_method pm ON pm.id = pt.paymentMethod
    LEFT JOIN operators op ON op.id = pt.checkInOperatorId
    LEFT JOIN operators out_op ON out_op.id = NULLIF(pt.checkOutOperatorId, 0)
    -- Collected by: same rule as sp_get_parking_tickets
    LEFT JOIN operators pay_op ON pay_op.id = CASE
        WHEN COALESCE(pt.paymentMethod, 0) = 0 THEN NULL
        ELSE COALESCE(NULLIF(pt.payment_operator_id, 0), NULLIF(pt.checkInOperatorId, 0))
    END
    LEFT JOIN hardware hw ON hw.id = pt.hardware
    WHERE (
            v_device IS NULL
            OR (v_device = 'handheld' AND pt.tokenType = 'handheld')
            OR (v_device IN ('ticketmachine', 'system') AND COALESCE(pt.tokenType, 'ticketMachine') != 'handheld')
          )
      AND (p_site_id IS NULL OR pt.site = p_site_id)
      AND (p_vehicle_type IS NULL OR pt.vehicleType = p_vehicle_type)
      AND (v_start IS NULL OR pt.checkInDateTime >= v_start)
      AND (v_end   IS NULL OR pt.checkInDateTime <= v_end)
      AND (v_search IS NULL
           OR pt.tokenNumber LIKE v_search
           OR pt.carNo       LIKE v_search
           OR ps.name        LIKE v_search
           OR vt.name        LIKE v_search)
    ORDER BY pt.checkInDateTime DESC;

END $$

DELIMITER ;
