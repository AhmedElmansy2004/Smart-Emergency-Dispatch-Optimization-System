-- No operator holds more than one active incident
SELECT
    operator_id,
    COUNT(*) AS incident_count
FROM
    incident
WHERE
    status IN ('ASSIGNED', 'ARRIVED')
GROUP BY
    operator_id
HAVING
    COUNT(*) > 1;

-- Active incident whose operator is not BUSY
SELECT
    i.incident_id,
    i.operator_id,
    o.status
FROM
    incident i
        JOIN operator o USING (operator_id)
WHERE
    i.status IN ('ASSIGNED', 'ARRIVED')
  AND o.status != 'BUSY';

-- BUSY operator with no active incident
SELECT
    o.operator_id
FROM
    operator o
LEFT JOIN incident i
    ON o.operator_id = i.operator_id
    AND i.status IN ('ASSIGNED', 'ARRIVED')
WHERE
    o.status = 'BUSY'
  AND i.incident_id IS NULL;