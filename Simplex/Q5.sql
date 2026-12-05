-- Q05 Best-selling product per city

WITH city_model AS(
	SELECT city, model_name, COUNT(physical_unit_id) AS physical_units, SUM(sale_price) AS total_price
	FROM customer JOIN unit_sale USING(customer_id)
	JOIN physical_unit ON physical_unit_id = unit_id
	JOIN machine USING(machine_id)
	GROUP BY city, model_name
	ORDER BY city
)

SELECT city, model_name, physical_units, total_price
FROM(
SELECT *, ROW_NUMBER() OVER(PARTITION BY city ORDER BY physical_units DESC, total_price DESC, model_name) AS rnk
FROM city_model
) AS sub
WHERE rnk = 1;