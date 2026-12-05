	-- Q10 Org chart (recursive)

	with recursive team_tree as (
    select
        manager as boss_id,
        employee_id as member_id,
        1 as level_down
    from employees
    where manager is not null

    union all

    select
        t.boss_id,
        e.employee_id,
        t.level_down + 1
    from team_tree t
    join employees e on e.manager = t.member_id
),
team_size as (
    select
        boss_id,
        count(case when level_down = 1 then 1 end) as direct_reports,
        count(*) as total_reports,
        max(level_down) as levels_down
    from team_tree
    group by boss_id
),
result as (
    select
        e.employee_id,
        e.personal_data as manager_name,
        e.job_title,
        ts.direct_reports,
        ts.total_reports,
        ts.levels_down
    from team_size ts
    join employees e on e.employee_id = ts.boss_id
)
select *
from result
order by total_reports desc, levels_down desc;