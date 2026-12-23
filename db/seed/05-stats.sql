CREATE OR REPLACE VIEW response_time AS
       SELECT
           AVG(TIMESTAMPDIFF(SECOND, reported_at, assigned_at)) AS avg_sec,
           MAX(TIMESTAMPDIFF(SECOND, reported_at, assigned_at)) AS max_sec,
           MIN(TIMESTAMPDIFF(SECOND, reported_at, assigned_at)) AS min_sec
       FROM
           incident
       WHERE
           assigned_at IS NOT NULL;


CREATE OR REPLACE VIEW hourly_incident_count AS
       SELECT
           DATE_ADD(DATE(reported_at), INTERVAL HOUR(reported_at) HOUR) AS hour_of_day,
           COUNT(*) AS incident_count
       FROM
           incident
       GROUP BY
           hour_of_day

CREATE OR REPLACE VIEW unit_utilization AS
       SELECT
           operator_id,
           SUM( CASE WHEN status = 'BUSY'
                   THEN TIMESTAMPDIFF(MINUTE, start_at, LEAST(end_at, NOW(3)))
                   ELSE 0
                END
           ) AS busy_time,
           SUM( CASE WHEN status = 'AVAILABLE'
                         THEN TIMESTAMPDIFF(MINUTE, start_at, LEAST(end_at, NOW(3)))
                         ELSE 0
                END
           ) AS available_time,
           SUM(
                TIMESTAMPDIFF(MINUTE, start_at, LEAST(end_at, NOW(3)))
           ) AS on_duty_time

       FROM
           operator_history
       GROUP BY
            operator_id;