package com.dispatch.admin;

import com.dispatch.admin.dto.AdminStats;
import com.dispatch.admin.dto.LiveMapSnapshot;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST controller exposing dispatch analytics and operational metrics for admin dashboards.
 * <p>
 * Workflow role: serves {@code /api/admin/**} endpoints (restricted to {@code ROLE_ADMIN}
 * in {@code SecurityConfig}) by delegating to {@link AdminService} to combine SQL reporting
 * view snapshots with live WebSocket connection counts.
 */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@Tag(name = "Admin", description = "Dispatch statistics (admin)")
public class AdminController {
    private final AdminService adminService;

    /**
     * Returns a point-in-time snapshot of all on-duty operators and unresolved incidents.
     * Workflow role: hydrates the admin live map on initial load/reconnect before WebSocket deltas take over.
     */
    @Operation(summary = "Snapshot of all active (on-duty) operators and unresolved incidents for the admin map")
    @GetMapping("/live")
    public ResponseEntity<LiveMapSnapshot> live() {
        return ResponseEntity.ok(adminService.liveMap());
    }

    /**
     * Returns aggregated dispatch KPIs, fleet status, hourly incident counts, unit utilization,
     * and live WebSocket connection totals for the requested lookback window.
     * Workflow role: clamps {@code hours} between 1 hour and 30 days (default 24h) and delegates
     * to {@link AdminService#stats(int)} for admin dashboard polling/initial load.
     */
    @Operation(summary = "Response times, incidents/hour, unit utilization, fleet + live socket counts")
    @GetMapping("/stats")
    public ResponseEntity<AdminStats> stats(@RequestParam(defaultValue = "24") int hours) {
        return ResponseEntity.ok(adminService.stats(Math.clamp(hours, 1, 24 * 30)));
    }
}
