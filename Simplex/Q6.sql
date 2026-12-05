	-- Q06 Customer concentration (running share)

	with customer_sales as (
    select
        c.customer_id,
        c.name,
        c.country,
        sum(s.sale_price) as revenue
    from unit_sale s
    join customer c on c.customer_id = s.customer_id
    group by c.customer_id, c.name, c.country
),
all_sales as (
    select sum(revenue) as total_revenue
    from customer_sales
),
customer_share as (
    select
        cs.*,
        row_number() over (order by cs.revenue desc, cs.customer_id) as customer_rank,
        cs.revenue * 100 / a.total_revenue as share_pct
    from customer_sales cs
    cross join all_sales a
),
result as (
    select
        customer_rank,
        name,
        country,
        revenue,
        round(share_pct, 2) as revenue_pct,
        round(
            sum(share_pct) over (
                order by customer_rank
                rows between unbounded preceding and current row
            ), 2
        ) as running_pct
    from customer_share
)
select *
from result
order by customer_rank;