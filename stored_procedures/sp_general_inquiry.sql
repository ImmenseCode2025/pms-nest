DROP PROCEDURE IF EXISTS sp_general_inquiry;

DELIMITER $$

CREATE PROCEDURE sp_general_inquiry(
    IN p_page        INT,
    IN p_limit       INT,
    IN p_search_text VARCHAR(100),
    IN p_type        VARCHAR(20)   -- 'vehicle' | 'ticket'
)
BEGIN
    DECLARE v_offset INT;
    DECLARE v_search VARCHAR(120);
    DECLARE v_type   VARCHAR(20);

    SET p_page  = IFNULL(NULLIF(p_page, 0), 1);
    SET p_limit = IFNULL(NULLIF(p_limit, 0), 10);
    SET v_offset = (p_page - 1) * p_limit;

    SET v_search = CONCAT('%', TRIM(p_search_text), '%');
    SET v_type   = LOWER(TRIM(p_type));

    -- =========================================================================
    -- Result Set 1: Paginated Rows - single table: parking_token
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
        pm.name AS payment_method,
        CASE
            WHEN op.id IS NULL THEN NULL
            ELSE JSON_OBJECT('id', op.id, 'name', op.username)
        END AS check_in_operator,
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
    LEFT JOIN hardware hw ON hw.id = pt.hardware
    WHERE (v_type = 'vehicle' AND pt.carNo       LIKE v_search)
       OR (v_type = 'ticket'  AND pt.tokenNumber LIKE v_search)
    ORDER BY pt.checkInDateTime DESC
    LIMIT p_limit OFFSET v_offset;

    -- =========================================================================
    -- Result Set 2: Total Count - single table: parking_token
    -- =========================================================================
    SELECT COUNT(1) AS total_count
    FROM parking_token pt
    INNER JOIN parking_site ps ON pt.site = ps.id
    WHERE (v_type = 'vehicle' AND pt.carNo       LIKE v_search)
       OR (v_type = 'ticket'  AND pt.tokenNumber LIKE v_search);

END $$

DELIMITER ;
