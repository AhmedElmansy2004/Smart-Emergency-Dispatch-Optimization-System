DELIMITER $$

CREATE PROCEDURE assign_next_incident()
BEGIN

    DECLARE v_incident_id VARCHAR(36) DEFAULT NULL;
    DECLARE v_operator_id VARCHAR(36) DEFAULT NULL;
    DECLARE v_lat DECIMAL(9, 6);
    DECLARE v_lng DECIMAL(9, 6);
    DECLARE v_aging DECIMAL(12,4) DEFAULT NULL;

    DECLARE CONTINUE HANDLER FOR NOT FOUND BEGIN END;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    SELECT config_value INTO v_aging
    FROM dispatch_config
    WHERE config_key = 'AGING_RATE_PER_MIN';


    IF v_aging IS NULL THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Failed to retrieve aging rate';
    END IF;
    
    START TRANSACTION;

    -- 1. GET THE HIGHEST (EFFECTIVE) PRIORITY INCIDENT
    SELECT i.incident_id, i.location_latitude, i.location_longitude
        INTO v_incident_id, v_lat, v_lng
    FROM incident i
    WHERE i.status = 'PENDING'
    ORDER BY (i.severity + (TIMESTAMPDIFF(SECOND, i.reported_at, NOW(3)) / 60.0) * v_aging) DESC,
            i.reported_at ASC,
            i.incident_id ASC
    LIMIT 1
    FOR UPDATE SKIP LOCKED;

    -- 2. GET NEAREST OPERATOR TO THE SAVED INCIDENT
    IF v_incident_id IS NOT NULL THEN
        SELECT o.operator_id INTO v_operator_id
        FROM operator o
        WHERE o.status = 'AVAILABLE'
        ORDER BY  ST_Distance_Sphere(
                    POINT(o.curr_location_longitude, o.curr_location_latitude),
                    POINT(v_lng, v_lat)) ASC,
                o.operator_id ASC
        LIMIT 1
        FOR UPDATE;
    END IF;

    -- 3. UPDATE THE OPERATOR TO BE ASSIGNED JUST FOR THIS INCIDENT & UPDATE THE INCIDENT (FOR THE SAME REASON)
    IF v_incident_id IS NOT NULL AND v_operator_id IS NOT NULL THEN
        UPDATE incident
        SET status = 'ASSIGNED',
            operator_id = v_operator_id,
            assigned_at = NOW(3)
        WHERE incident_id = v_incident_id;

        UPDATE operator
        SET status = 'BUSY'
        WHERE operator_id = v_operator_id;

        COMMIT;
        SELECT v_incident_id AS incident_id, v_operator_id AS operator_id;

    ELSE

        ROLLBACK;
        SELECT NULL AS incident_id, NULL AS operator_id;

    END IF;


END $$

DELIMITER ;