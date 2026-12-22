DROP PROCEDURE IF EXISTS assign_next_incident;

DROP PROCEDURE IF EXISTS resolve_incident;

DELIMITER $$

CREATE PROCEDURE assign_next_incident()
BEGIN
    DECLARE v_aging DECIMAL(12,4) DEFAULT NULL;
    DECLARE v_candidate VARCHAR(36) DEFAULT NULL;
    DECLARE v_incident_id VARCHAR(36) DEFAULT NULL;
    DECLARE v_operator_id VARCHAR(36) DEFAULT NULL;
    DECLARE v_lat DECIMAL(9, 6);
    DECLARE v_lng DECIMAL(9, 6);
    DECLARE v_try INT DEFAULT 0;
    DECLARE v_max_tries INT DEFAULT 60;

    DECLARE CONTINUE HANDLER FOR NOT FOUND BEGIN END;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    -- READ COMMITTED avoids gap locks on the status indexes
    SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

    -- Load the aging rate
    SELECT config_value INTO v_aging
    FROM dispatch_config
    WHERE config_key = 'AGING_RATE_PER_MIN';

    IF v_aging IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Failed to retrieve aging rate';
    END IF;

    START TRANSACTION;

    -- 1. Claim the best incident nobody else has locked
    claim_incident: WHILE v_try < v_max_tries DO
        SET v_candidate = NULL;

        -- Plain read: the try-th best pending incident
        SELECT i.incident_id INTO v_candidate
        FROM incident i
        WHERE i.status = 'PENDING'
        ORDER BY (i.severity + (TIMESTAMPDIFF(SECOND, i.reported_at, NOW(3)) / 60.0) * v_aging) DESC,
                 i.reported_at ASC, i.incident_id ASC
        LIMIT 1 OFFSET v_try;

        -- Nothing left to try
        IF v_candidate IS NULL THEN
            LEAVE claim_incident;
        END IF;

        -- Lock only that row; NULL result means another thread has it
        SET v_incident_id = NULL;
        SELECT incident_id, location_latitude, location_longitude
            INTO v_incident_id, v_lat, v_lng
        FROM incident
        WHERE incident_id = v_candidate AND status = 'PENDING'
        FOR UPDATE SKIP LOCKED;

        IF v_incident_id IS NOT NULL THEN
            LEAVE claim_incident;
        END IF;

        SET v_try = v_try + 1;
    END WHILE;

    -- 2. Claim the nearest operator nobody else has locked
    IF v_incident_id IS NOT NULL THEN
        SET v_try = 0;

        claim_operator: WHILE v_try < v_max_tries DO
            SET v_candidate = NULL;

            -- Plain read: the try-th nearest available operator
            SELECT o.operator_id INTO v_candidate
            FROM operator o
            WHERE o.status = 'AVAILABLE'
            ORDER BY ST_Distance_Sphere(
                        POINT(o.curr_location_longitude, o.curr_location_latitude),
                        POINT(v_lng, v_lat)) ASC,
                     o.operator_id ASC
            LIMIT 1 OFFSET v_try;

            IF v_candidate IS NULL THEN
                LEAVE claim_operator;
            END IF;

            -- Lock only that row; NULL result means taken or no longer available
            SET v_operator_id = NULL;
            SELECT operator_id INTO v_operator_id
            FROM operator
            WHERE operator_id = v_candidate AND status = 'AVAILABLE'
            FOR UPDATE SKIP LOCKED;

            IF v_operator_id IS NOT NULL THEN
                LEAVE claim_operator;
            END IF;

            SET v_try = v_try + 1;
        END WHILE;
    END IF;

    -- 3. Assign, or give everything back
    IF v_incident_id IS NOT NULL AND v_operator_id IS NOT NULL THEN
        UPDATE incident
        SET status = 'ASSIGNED', operator_id = v_operator_id, assigned_at = NOW(3)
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

DELIMITER $$

-- Marks an incident as RESOLVED and frees its operator
CREATE PROCEDURE resolve_incident(
    IN p_incident_id VARCHAR(36),
    IN p_operator_id VARCHAR(36),
    IN p_go_off_duty BOOLEAN
)
BEGIN
    DECLARE v_status VARCHAR(20) DEFAULT NULL;
    DECLARE v_owner VARCHAR(36) DEFAULT NULL;
    DECLARE v_op_status VARCHAR(20) DEFAULT NULL;

    DECLARE CONTINUE HANDLER FOR NOT FOUND BEGIN END;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
    START TRANSACTION;

    -- 1. Lock the incident row (incident first, then operator, like assignment)
    SELECT status, operator_id INTO v_status, v_owner
    FROM incident
    WHERE incident_id = p_incident_id
    FOR UPDATE;

    -- 2. Validate the request
    IF v_status IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Incident not found';
    END IF;

    IF NOT (v_owner <=> p_operator_id) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Incident is not assigned to this operator';
    END IF;

    IF v_status <> 'ARRIVED' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Incident must be ARRIVED before it can be resolved';
    END IF;

    -- 3. Lock the operator row and validate it
    SELECT status INTO v_op_status
    FROM operator
    WHERE operator_id = p_operator_id
    FOR UPDATE;

    IF v_op_status IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Operator not found';
    END IF;

    IF v_op_status <> 'BUSY' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Operator must be BUSY before resolving an incident';
    END IF;

    -- 4. Close the incident (active_operator becomes NULL automatically)
    UPDATE incident
    SET status = 'RESOLVED', resolved_at = NOW(3)
    WHERE incident_id = p_incident_id;

    -- 5. Free the operator (the history trigger fires here)
    UPDATE operator
    SET status = IF(p_go_off_duty, 'OFF_DUTY', 'AVAILABLE')
    WHERE operator_id = p_operator_id AND status = 'BUSY';

    COMMIT;
    SELECT p_incident_id AS incident_id, p_operator_id AS operator_id;
END $$

DELIMITER ;