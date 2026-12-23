-- Overall response (reported -> arrived) and dispatch (reported -> assigned) time stats in seconds.
CREATE OR REPLACE VIEW v_response_time_stats AS
SELECT
    COUNT(arrived_at)                                                      AS arrived_count,
    AVG(TIMESTAMPDIFF(MICROSECOND, reported_at, arrived_at)) / 1000000.0   AS avg_response_sec,
    MIN(TIMESTAMPDIFF(MICROSECOND, reported_at, arrived_at)) / 1000000.0   AS min_response_sec,
    MAX(TIMESTAMPDIFF(MICROSECOND, reported_at, arrived_at)) / 1000000.0   AS max_response_sec,
    COUNT(assigned_at)                                                     AS assigned_count,
    AVG(TIMESTAMPDIFF(MICROSECOND, reported_at, assigned_at)) / 1000000.0  AS avg_dispatch_sec,
    MIN(TIMESTAMPDIFF(MICROSECOND, reported_at, assigned_at)) / 1000000.0  AS min_dispatch_sec,
    MAX(TIMESTAMPDIFF(MICROSECOND, reported_at, assigned_at)) / 1000000.0  AS max_dispatch_sec
FROM incident;

-- Hourly UTC counts of reported incidents and how many of them are now RESOLVED.
CREATE OR REPLACE VIEW v_incidents_per_hour AS
SELECT
    DATE_ADD(DATE(reported_at), INTERVAL HOUR(reported_at) HOUR)    AS hour_bucket,
    COUNT(*)                                                        AS reported_count,
    SUM(status = 'RESOLVED')                                        AS resolved_count
FROM incident
GROUP BY hour_bucket;

-- Per-operator BUSY vs. on-duty time and utilization ratio (0 to 1), capping open rows at NOW(3).
CREATE OR REPLACE VIEW v_unit_utilization AS
SELECT
    t.operator_id,
    t.name,
    t.current_status,
    t.busy_sec,
    t.on_duty_sec,
    CASE WHEN t.on_duty_sec > 0 THEN ROUND(t.busy_sec / t.on_duty_sec, 4) ELSE 0 END AS utilization
FROM (
         SELECT
             o.operator_id,
             u.name,
             o.status AS current_status,
             COALESCE(SUM(CASE WHEN h.status = 'BUSY'
                                   THEN TIMESTAMPDIFF(MICROSECOND, h.start_at, LEAST(h.end_at, NOW(3))) END), 0) / 1000000.0 AS busy_sec,
             COALESCE(SUM(TIMESTAMPDIFF(MICROSECOND, h.start_at, LEAST(h.end_at, NOW(3)))), 0) / 1000000.0       AS on_duty_sec
         FROM operator o
                  JOIN users u ON u.user_id = o.operator_id
                  LEFT JOIN operator_history h ON h.operator_id = o.operator_id
         GROUP BY o.operator_id, u.name, o.status
     ) t;

-- Live counts of operators by current status (AVAILABLE, BUSY, OFF_DUTY).
CREATE OR REPLACE VIEW v_fleet_status AS
SELECT
    COUNT(*)                   AS total_units,
    SUM(status = 'AVAILABLE')  AS available_units,
    SUM(status = 'BUSY')       AS busy_units,
    SUM(status = 'OFF_DUTY')   AS off_duty_units
FROM operator;

-- Some Notes
-- Micro seconds were used due to int truncation by TIMESTAMPDIFF and non-existence of Milliseconds in MySQL

CREATE OR REPLACE VIEW active_operators AS
    SELECT *
    FROM operator
    WHERE status IN ('BUSY', 'AVAILABLE');

CREATE OR REPLACE VIEW active_incidents AS
    SELECT *
    FROM incident
    WHERE status IN ('PENDING', 'ASSIGNED', 'ARRIVED');