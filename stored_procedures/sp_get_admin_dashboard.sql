DROP PROCEDURE IF EXISTS sp_get_admin_dashboard;

DELIMITER $$

CREATE PROCEDURE sp_get_admin_dashboard(
    IN p_site_id INT,
    IN p_payment_method INT,
    IN p_vehicle_type INT,
    IN p_device_type VARCHAR(50),
    IN p_start_date VARCHAR(50),
    IN p_end_date VARCHAR(50)
)
BEGIN
    DECLARE v_device VARCHAR(50) DEFAULT NULL;
    DECLARE v_start_date VARCHAR(50) DEFAULT NULL;
    DECLARE v_end_date VARCHAR(50) DEFAULT NULL;

    IF p_device_type IS NOT NULL AND TRIM(p_device_type) != '' THEN
        SET v_device = LOWER(TRIM(p_device_type));
    END IF;

    IF p_start_date IS NOT NULL AND TRIM(p_start_date) != '' THEN
        SET v_start_date = TRIM(p_start_date);
    END IF;

    IF p_end_date IS NOT NULL AND TRIM(p_end_date) != '' THEN
        SET v_end_date = TRIM(p_end_date);
    END IF;

    -- 1. Total Sites
    SELECT COUNT(DISTINCT ps.id) AS total_sites
    FROM parking_site ps
    WHERE (p_site_id IS NULL OR ps.id = p_site_id);

    -- 2. Vehicle Types Breakdown (Total Parking, Total FOC, Total Revenue) - single table: parking_token
    SELECT
        pt.vehicleType AS id,
        vt.name AS name,
        COUNT(1) AS totalParking,
        SUM(CASE WHEN COALESCE(pt.paymentMethod, 0) = 14 THEN 1 ELSE 0 END) AS totalFoc,
        SUM(CASE
            WHEN COALESCE(pt.paymentMethod, 0) = 14 THEN 0
            WHEN pt.tokenType = 'handheld' THEN COALESCE(pt.amount, pp.amount, 0)
            WHEN pt.checkOutDateTime IS NULL THEN COALESCE(pp.amount, 0)
            WHEN TIMESTAMPDIFF(MINUTE, pt.checkInDateTime, pt.checkOutDateTime) > 15
            THEN COALESCE(pp.amount, 0)
            ELSE 0
        END) AS totalRevenue
    FROM parking_token pt
    INNER JOIN parking_site ps ON pt.site = ps.id
    LEFT JOIN vehicle_type vt ON vt.id = pt.vehicleType
    LEFT JOIN parking_price pp ON pp.vehicleType = pt.vehicleType AND pp.siteId = pt.site
    WHERE (
            v_device IS NULL
            OR (v_device = 'handheld' AND pt.tokenType = 'handheld')
            OR (v_device IN ('ticketmachine', 'system') AND COALESCE(pt.tokenType, 'ticketMachine') != 'handheld')
          )
      AND (p_site_id IS NULL OR pt.site = p_site_id)
      AND (p_payment_method IS NULL OR pt.paymentMethod = p_payment_method)
      AND (p_vehicle_type IS NULL OR pt.vehicleType = p_vehicle_type)
      AND (v_start_date IS NULL OR DATE(pt.checkInDateTime) >= DATE(v_start_date))
      AND (v_end_date IS NULL OR DATE(pt.checkInDateTime) <= DATE(v_end_date))
      AND pt.vehicleType IS NOT NULL
    GROUP BY pt.vehicleType, vt.name
    ORDER BY totalParking DESC;

    -- 3. Daily Parking Trend - single table: parking_token
    SELECT
        DATE_FORMAT(pt.checkInDateTime, '%Y-%m-%d') AS label,
        COUNT(1) AS value
    FROM parking_token pt
    INNER JOIN parking_site ps ON pt.site = ps.id
    WHERE (
            v_device IS NULL
            OR (v_device = 'handheld' AND pt.tokenType = 'handheld')
            OR (v_device IN ('ticketmachine', 'system') AND COALESCE(pt.tokenType, 'ticketMachine') != 'handheld')
          )
      AND pt.checkInDateTime IS NOT NULL
      AND (p_site_id IS NULL OR pt.site = p_site_id)
      AND (p_payment_method IS NULL OR pt.paymentMethod = p_payment_method)
      AND (p_vehicle_type IS NULL OR pt.vehicleType = p_vehicle_type)
      AND (v_start_date IS NULL OR DATE(pt.checkInDateTime) >= DATE(v_start_date))
      AND (v_end_date IS NULL OR DATE(pt.checkInDateTime) <= DATE(v_end_date))
    GROUP BY label
    ORDER BY label ASC;

    -- 4. Recent Transactions (10 Latest) - single table: parking_token
    SELECT
        pt.id AS id,
        (CASE WHEN pt.tokenType = 'handheld' THEN 'Handheld' ELSE 'System' END) AS source,
        COALESCE(pt.tokenNumber, CONCAT('REC-', pt.id)) AS slip_number,
        pt.carNo AS vehicle_number,
        ps.id AS site_id,
        ps.name AS site_name,
        vt.id AS vehicle_type_id,
        vt.name AS vehicle_type_name,
        (CASE
            WHEN COALESCE(pt.paymentMethod, 0) = 14 THEN 0.00
            ELSE COALESCE(pt.amount, pp.amount, 0.00)
        END) AS amount,
        pt.checkInDateTime AS check_in_date_time,
        pt.checkOutDateTime AS check_out_date_time,
        pt.status AS status,
        pm.name AS payment_method
    FROM parking_token pt
    INNER JOIN parking_site ps ON pt.site = ps.id
    LEFT JOIN vehicle_type vt ON vt.id = pt.vehicleType
    LEFT JOIN parking_price pp ON pp.vehicleType = pt.vehicleType AND pp.siteId = pt.site
    LEFT JOIN payment_method pm ON pm.id = pt.paymentMethod
    WHERE (
            v_device IS NULL
            OR (v_device = 'handheld' AND pt.tokenType = 'handheld')
            OR (v_device IN ('ticketmachine', 'system') AND COALESCE(pt.tokenType, 'ticketMachine') != 'handheld')
          )
      AND (p_site_id IS NULL OR pt.site = p_site_id)
      AND (p_payment_method IS NULL OR pt.paymentMethod = p_payment_method)
      AND (p_vehicle_type IS NULL OR pt.vehicleType = p_vehicle_type)
      AND (v_start_date IS NULL OR DATE(pt.checkInDateTime) >= DATE(v_start_date))
      AND (v_end_date IS NULL OR DATE(pt.checkInDateTime) <= DATE(v_end_date))
    ORDER BY pt.checkInDateTime DESC
    LIMIT 10;

END $$

DELIMITER ;
