-- Q04 Customers who stopped buying
SELECT *, TIMESTAMPDIFF(MONTH, last_purchase, CURDATE()) AS from_months
FROM(
	SELECT name, 
	customer_type, country, 
	COUNT(physical_unit_id) AS units_count,
	SUM(sale_price) AS total_price, 
	MAX(sale_date) AS last_purchase
	FROM customer JOIN unit_sale USING(customer_id)
	GROUP BY customer_id
	HAVING MAX(sale_date) < DATE_SUB(CURDATE(), INTERVAL 1 YEAR)
) sub;