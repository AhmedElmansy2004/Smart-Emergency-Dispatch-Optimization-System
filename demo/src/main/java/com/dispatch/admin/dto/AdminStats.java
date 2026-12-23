package com.dispatch.admin.dto;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Top-level DTO returned by {@code GET /api/admin/stats}.
 * <p>
 * Workflow role: packages historical database reporting view metrics together with live
 * WebSocket connection counts into a single JSON response for the admin dashboard.
 */
public record AdminStats(
        Instant generatedAt,
        int windowHours,
        ResponseTimes responseTimes,
        FleetStatus fleet,
        List<HourlyCount> incidentsPerHour,
        List<UnitUtilization> unitUtilization,
        LiveConnections liveConnections
) {
    /**
     * Aggregate incident response and dispatch delay timings (in seconds) from {@code v_response_time_stats}.
     * Values are {@code null} when no incident has reached the corresponding stage yet.
     */
    public record ResponseTimes(
            Long arrivedCount, Double avgResponseSec, Double minResponseSec, Double maxResponseSec,
            Long assignedCount, Double avgDispatchSec, Double minDispatchSec, Double maxDispatchSec) { }

    /**
     * Per-hour incident throughput bucket from {@code v_incidents_per_hour} ({@code hourBucket} is UTC).
     * Workflow role: drives hourly reported vs. resolved trend charts.
     */
    public record HourlyCount(LocalDateTime hourBucket, Long reportedCount, Long resolvedCount) { }

    /**
     * Per-operator duty and workload breakdown from {@code v_unit_utilization}.
     * Workflow role: measures each unit's {@code busySec / onDutySec} utilization ratio.
     */
    public record UnitUtilization(
            String operatorId, String name, String currentStatus,
            Double busySec, Double onDutySec, Double utilization) { }

    /**
     * Current count of responder units by duty state from {@code v_fleet_status}.
     * Workflow role: summarizes fleet capacity (total, available, busy, off-duty) at a glance.
     */
    public record FleetStatus(Long totalUnits, Long availableUnits, Long busyUnits, Long offDutyUnits) { }

    /**
     * Snapshot of active WebSocket connections from {@code SessionRegistry}, broken down by role.
     * Workflow role: lets admins monitor connected operators, citizens, and admin dashboards in real time.
     */
    public record LiveConnections(int total, int operators, int citizens, int admins) { }
}
