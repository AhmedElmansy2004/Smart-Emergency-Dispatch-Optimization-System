-- Q02 Monthly revenue by region
SELECT country, DATE_FORMAT(sale_date, '%Y-%m') AS month, COUNT(physical_unit_id) AS units_count, SUM(sale_price) AS total_price
FROM unit_sale JOIN customer USING(customer_id)
group by country, month
ORDER BY country, month;