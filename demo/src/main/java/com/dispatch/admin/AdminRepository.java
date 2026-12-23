package com.dispatch.admin;

import com.dispatch.admin.dto.AdminStats.FleetStatus;
import com.dispatch.admin.dto.AdminStats.HourlyCount;
import com.dispatch.admin.dto.AdminStats.ResponseTimes;
import com.dispatch.admin.dto.AdminStats.UnitUtilization;
import com.dispatch.admin.dto.LiveMapSnapshot.ActiveOperator;
import com.dispatch.admin.dto.LiveMapSnapshot.OpenIncident;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * Read-only JDBC repository querying the MySQL reporting views defined in {@code db/init/05-views.sql}.
 * <p>
 * Workflow role: supplies pre-aggregated operational metrics (response times, hourly incident
 * throughput, operator utilization, and current fleet breakdown) to {@link AdminService}.
 */
@Repository
@RequiredArgsConstructor
public class AdminRepository {
    private final JdbcClient jdbc;

    /**
     * Queries {@code v_response_time_stats} for overall dispatch delay and on-scene response time aggregates.
     * Workflow role: provides average/min/max timing KPIs for {@link AdminService#stats(int)}.
     */
    public ResponseTimes responseTimes() {
        return jdbc.sql("SELECT * FROM v_response_time_stats")
                .query(ResponseTimes.class)
                .single();
    }

    /**
     * Queries {@code v_incidents_per_hour} for reported and resolved incident counts within the last {@code lastHours}.
     * Workflow role: feeds time-series chart buckets (in UTC) for the admin dashboard.
     */
    public List<HourlyCount> incidentsPerHour(int lastHours) {
        return jdbc.sql("""
                        SELECT hour_bucket, reported_count, resolved_count
                        FROM v_incidents_per_hour
                        WHERE hour_bucket >= NOW(3) - INTERVAL :hours HOUR
                        ORDER BY hour_bucket
                        """)
                .param("hours", lastHours)
                .query(HourlyCount.class)
                .list();
    }

    /**
     * Queries {@code v_unit_utilization} for per-operator busy time, on-duty time, and utilization ratio.
     * Workflow role: ranks units by workload (highest utilization first) for capacity monitoring.
     */
    public List<UnitUtilization> unitUtilization() {
        return jdbc.sql("""
                        SELECT operator_id, name, current_status, busy_sec, on_duty_sec, utilization
                        FROM v_unit_utilization
                        ORDER BY utilization DESC, operator_id
                        """)
                .query(UnitUtilization.class)
                .list();
    }

    /**
     * Queries {@code v_fleet_status} for the real-time count of total, available, busy, and off-duty units.
     * Workflow role: gives admins an instant snapshot of responder availability.
     */
    public FleetStatus fleetStatus() {
        return jdbc.sql("SELECT * FROM v_fleet_status")
                .query(FleetStatus.class)
                .single();
    }

        /**
     * Queries {@code v_active_operators} for all on-duty units (available, moving, staying, or assigned).
     * Workflow role: seeds the admin map with current unit positions and active mission links.
     */
    public List<ActiveOperator> activeOperators() {
        return jdbc.sql("""
                        SELECT * FROM active_operators
                        """)
                .query(ActiveOperator.class)
                .list();
    }

    /**
     * Queries {@code v_open_incidents} for all incidents that have not yet been resolved.
     * Workflow role: seeds the admin map with active markers, oldest first.
     */
    public List<OpenIncident> openIncidents() {
        return jdbc.sql("""
                        SELECT * FROM active_incidents
                        """)
                .query(OpenIncident.class)
                .list();
    }

}
