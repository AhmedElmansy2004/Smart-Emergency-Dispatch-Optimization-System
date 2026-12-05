-- Q01 Where the money comes from (revenue by country)

with country_sales as (
    select
        c.country,
        count(distinct s.customer_id) as customers,
        count(s.physical_unit_id) as units,
        sum(s.sale_price) as revenue,
        avg(s.sale_price) as avg_price
    from unit_sale s
    join customer c on c.customer_id = s.customer_id
    group by c.country
),
all_sales as (
    select sum(revenue) as total_revenue
    from country_sales
),
result as (
    select
        cs.country,
        cs.customers,
        cs.units,
        cs.revenue,
        round(cs.avg_price, 2) as avg_price,
        round(cs.revenue * 100 / a.total_revenue, 2) as revenue_pct
    from country_sales cs
    cross join all_sales a
)
select *
from result
order by revenue desc;