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

@RestController
@RequestMapping("/api/operators/me")
@RequiredArgsConstructor
@Tag(name = "Operators", description = "Duty status, location and current assignment (operator)")
public class OperatorController {
    private final OperatorService operatorService;

    @Operation(summary = "Get my status and location")
    @GetMapping
    public ResponseEntity<OperatorResponse> getMe(Authentication auth) {
        return ResponseEntity.ok(OperatorResponse.from(operatorService.getMe(auth.getName())));
    }

    @Operation(summary = "Go on duty (location required) or off duty (not while busy)")
    @PutMapping("/duty")
    public ResponseEntity<OperatorResponse> setDuty(Authentication auth,
                                                    @Valid @RequestBody DutyRequest request) {
        Operator operator = operatorService.setDuty(auth.getName(), request);
        return ResponseEntity.ok(OperatorResponse.from(operator));
    }

    @Operation(summary = "Update my location (only while on duty)")
    @PutMapping("/location")
    public ResponseEntity<OperatorResponse> updateLocation(Authentication auth,
                                                           @Valid @RequestBody LocationRequest request) {
        Operator operator = operatorService.updateLocation(auth.getName(), request);
        return ResponseEntity.ok(OperatorResponse.from(operator));
    }

    // 200 + the incident if they have one, 204 (empty body) if not
    @Operation(summary = "Get my current incident; 204 if I have none")
    @GetMapping("/assignment")
    public ResponseEntity<IncidentResponse> getAssignment(Authentication auth) {
        return operatorService.getAssignment(auth.getName())
                .map(incident -> ResponseEntity.ok(IncidentResponse.from(incident)))
                .orElseGet(() -> ResponseEntity.noContent().build());
    }
}
