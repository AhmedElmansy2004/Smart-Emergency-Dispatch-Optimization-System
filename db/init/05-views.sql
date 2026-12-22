-- Phase 2 reporting views (read-only, used by GET /api/admin/stats).
-- Session time zone is UTC (see JDBC URL), so NOW(3) and DATETIME columns are UTC.
-- NOTE: docker-entrypoint-initdb.d only runs on an EMPTY volume. On an existing DB apply manually:
--   docker exec -i dispatch-db mysql -uroot -p"$MYSQL_ROOT_PASSWORD" dispatch < db/init/05-views.sql

-- View: v_response_time_stats
-- Workflow role: read by AdminRepository#responseTimes() to populate AdminStats.ResponseTimes.
-- Response time  = reported_at -> arrived_at  (unit on scene)
-- Dispatch delay = reported_at -> assigned_at (queue wait before a unit was locked)
-- TIMESTAMPDIFF(...) is NULL when the end timestamp is NULL, and AVG/MIN/MAX skip NULLs.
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

-- View: v_incidents_per_hour
-- Workflow role: read by AdminRepository#incidentsPerHour(int) for AdminStats.HourlyCount time-series buckets (UTC).
CREATE OR REPLACE VIEW v_incidents_per_hour AS
SELECT
    CAST(DATE_FORMAT(reported_at, '%Y-%m-%d %H:00:00') AS DATETIME) AS hour_bucket,
    COUNT(*)                                                        AS reported_count,
    SUM(status = 'RESOLVED')                                        AS resolved_count
FROM incident
GROUP BY hour_bucket;

-- View: v_unit_utilization
-- Workflow role: read by AdminRepository#unitUtilization() to rank operators in AdminStats.UnitUtilization.
-- Utilization = BUSY time / on-duty (AVAILABLE + BUSY) time, from operator_history.
-- Open rows carry end_at = '9999-12-31 23:59:59.999' and are capped at NOW(3).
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

-- View: v_fleet_status
-- Workflow role: read by AdminRepository#fleetStatus() to report live responder counts in AdminStats.FleetStatus.
CREATE OR REPLACE VIEW v_fleet_status AS
SELECT
    COUNT(*)                   AS total_units,
    SUM(status = 'AVAILABLE')  AS available_units,
    SUM(status = 'BUSY')       AS busy_units,
    SUM(status = 'OFF_DUTY')   AS off_duty_units
FROM operator;
