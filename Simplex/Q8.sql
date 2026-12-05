-- Q08 Machine reliability and repair speed

WITH sale_line AS(
	SELECT model_name, COUNT(physical_unit_id) AS sales_count
    FROM machine JOIN physical_unit USING(machine_id)
	JOIN unit_sale ON physical_unit_id = unit_id
    GROUP BY model_name
), request_line AS(
	SELECT model_name, 
    COUNT(request_id) AS request_count,
    COALESCE(AVG(CASE WHEN r.status = 'closed' THEN DATEDIFF(closed_date, request_date) END), 0) as average_days
    FROM machine LEFT JOIN physical_unit USING(machine_id)
    LEFT JOIN requests r USING(unit_id)
    GROUP BY model_name
)

SELECT *, request_count / sales_count * 100 as requests_per_unit_pct
FROM sale_line JOIN request_line USING(model_name);