package com.dispatch.admin;

import com.dispatch.admin.dto.AdminStats;
import com.dispatch.realtime.SessionRegistry;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.Instant;

/**
 * Application service that assembles the admin statistics payload.
 * <p>
 * Workflow role: bridges persistent reporting data from {@link AdminRepository} with
 * in-memory live WebSocket connection metrics from {@link SessionRegistry} for
 * {@link AdminController#stats(int)}.
 */
@Service
@RequiredArgsConstructor
public class AdminService {
    private final AdminRepository adminRepository;
    private final SessionRegistry sessionRegistry;

    /**
     * Collects a point-in-time {@link AdminStats} snapshot over the specified lookback window.
     * Workflow role: executes independent read-only view queries (no enclosing transaction needed)
     * and attaches live WebSocket session counts across operators, citizens, and admins.
     */
    public AdminStats stats(int windowHours) {
        return new AdminStats(
                Instant.now(),
                windowHours,
                adminRepository.responseTimes(),
                adminRepository.fleetStatus(),
                adminRepository.incidentsPerHour(windowHours),
                adminRepository.unitUtilization(),
                new AdminStats.LiveConnections(
                        sessionRegistry.totalCount(), sessionRegistry.operatorCount(),
                        sessionRegistry.citizenCount(), sessionRegistry.adminCount())
        );
    }
}
