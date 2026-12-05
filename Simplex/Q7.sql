-- Q07 Year-over-year growth per product line

with line_sales as (
    select
        mt.type_id,
        mt.type_name as product_line,
        year(s.sale_date) as sale_year,
        sum(s.sale_price) as revenue
    from unit_sale s
    join physical_unit u on u.unit_id = s.physical_unit_id
    join machine m on m.machine_id = u.machine_id
    join machine_type mt on mt.type_id = m.type_id
    group by mt.type_id, mt.type_name, year(s.sale_date)
),
line_previous as (
    select
        *,
        lag(revenue) over (
            partition by type_id
            order by sale_year
        ) as previous_revenue
    from line_sales
),
result as (
    select
        product_line,
        sale_year,
        revenue,
        previous_revenue,
        round((revenue - previous_revenue) * 100 / previous_revenue, 2) as growth_pct
    from line_previous
)
select *
from result
order by product_line, sale_year;