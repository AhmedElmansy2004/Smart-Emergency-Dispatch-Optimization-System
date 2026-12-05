-- Q09 Sales streaks (gaps and islands)
WITH ranked_countries AS(
	SELECT *, 
    DATE_FORMAT(DATE_SUB(CONCAT(month_date, '-01'), 
    INTERVAL ROW_NUMBER() OVER(PARTITION BY country ORDER BY month_date) MONTH), '%Y-%m') AS id
    FROM(
		SELECT DISTINCT country, 
		DATE_FORMAT(sale_date, '%Y-%m') AS month_date
		FROM factory JOIN unit_factory USING(factory_id)
		JOIN unit_sale ON physical_unit_id = unit_id
    ) AS sub
)
SELECT country, 
COUNT(month_date) AS max_streak,
MIN(month_date) AS streak_start,
MAX(month_date) AS streak_end
FROM ranked_countries
GROUP BY country, id
HAVING COUNT(month_date) >= 3;
