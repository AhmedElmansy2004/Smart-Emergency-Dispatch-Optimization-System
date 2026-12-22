package com.dispatch.operator;

import com.dispatch.incident.Incident;
import com.dispatch.incident.dto.IncidentResponse;
import com.dispatch.operator.dto.DutyRequest;
import com.dispatch.operator.dto.LocationRequest;
import com.dispatch.operator.dto.OperatorResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/**
 * REST controller for authenticated operators ({@code ROLE_OPERATOR}) to manage their own
 * duty state, live location, profile, and active incident assignment.
 * <p>
 * Workflow role: exposes {@code /api/operators/me/**} endpoints backed by {@link OperatorService};
 * complements the WebSocket {@code unit_location} channel by providing REST endpoints for initial
 * state sync, duty toggling, and REST-based location pings.
 */
@RestController
@RequestMapping("/api/operators/me")
@RequiredArgsConstructor
@Tag(name = "Operators", description = "Duty status, location and current assignment (operator)")
public class OperatorController {
    private final OperatorService operatorService;

    /**
     * Returns the authenticated operator's current profile, duty status, and coordinates.
     * Workflow role: lets operator clients fetch or resync their own state on startup or reconnect.
     */
    @Operation(summary = "Get my status and location")
    @GetMapping
    public ResponseEntity<OperatorResponse> getMe(Authentication auth) {
        return ResponseEntity.ok(OperatorResponse.from(operatorService.getMe(auth.getName())));
    }

    /**
     * Transitions the authenticated operator on duty (requiring coordinates) or off duty (when not busy).
     * Workflow role: controls fleet availability, triggers dispatch when going on duty, and broadcasts
     * the updated unit status to admin maps.
     */
    @Operation(summary = "Go on duty (location required) or off duty (not while busy)")
    @PutMapping("/duty")
    public ResponseEntity<OperatorResponse> setDuty(Authentication auth,
                                                    @Valid @RequestBody DutyRequest request) {
        Operator operator = operatorService.setDuty(auth.getName(), request);
        return ResponseEntity.ok(OperatorResponse.from(operator));
    }

    /**
     * Updates the authenticated on-duty operator's GPS coordinates over REST.
     * Workflow role: accepts {@code PUT} (Phase 1 contract) and {@code POST} (alias for mobile/load-test
     * clients), sharing the same {@link OperatorService#updateLocation} path as WebSocket location pings.
     */
    @Operation(summary = "Update my location (only while on duty)")
    @RequestMapping(value = "/location", method = {RequestMethod.PUT, RequestMethod.POST})
    public ResponseEntity<OperatorResponse> updateLocation(Authentication auth,
                                                           @Valid @RequestBody LocationRequest request) {
        Operator operator = operatorService.updateLocation(auth.getName(), request);
        return ResponseEntity.ok(OperatorResponse.from(operator));
    }

    /**
     * Returns the authenticated operator's active ({@code ASSIGNED} or {@code ARRIVED}) incident, or 204 if idle.
     * Workflow role: allows operator apps to recover their current assignment on login or WebSocket reconnect.
     */
    @Operation(summary = "Get my current incident; 204 if I have none")
    @GetMapping("/assignment")
    public ResponseEntity<IncidentResponse> getAssignment(Authentication auth) {
        return operatorService.getAssignment(auth.getName())
                .map(incident -> ResponseEntity.ok(IncidentResponse.from(incident)))
                .orElseGet(() -> ResponseEntity.noContent().build());
    }
}
