--	Q03 Investors and implied valuation

with investment_data as (
    select
        i.investment_id,
        v.name as investor,
        i.investment_date,
        i.amount,
        i.currency,
        i.equity_percent,
        round(i.amount * 100 / i.equity_percent, 2) as implied_valuation
    from investment i
    join investor v on v.investor_id = i.investor_id
),
equity_running as (
    select
        *,
        sum(equity_percent) over (
            order by investment_date, investment_id
            rows between unbounded preceding and current row
        ) as equity_given
    from investment_data
),
result as (
    select
        investor,
        investment_date,
        amount,
        currency,
        equity_percent,
        implied_valuation,
        equity_given,
        100 - equity_given as founders_left
    from equity_running
)
select *
from result
order by equity_given;