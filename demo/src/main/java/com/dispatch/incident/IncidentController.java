package com.dispatch.incident;

import com.dispatch.incident.dto.IncidentResponse;
import com.dispatch.incident.dto.ReportIncidentRequest;
import com.dispatch.incident.dto.ResolveRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/incidents")
@RequiredArgsConstructor
@Tag(name = "Incidents", description = "Report incidents and track their status")
public class IncidentController {
    private final IncidentService incidentService;

    @Operation(summary = "Report a new incident (citizen)")
    @PostMapping
    public ResponseEntity<IncidentResponse> report(Authentication auth,
                                                   @Valid @RequestBody ReportIncidentRequest request) {
        Incident incident = incidentService.report(auth.getName(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(IncidentResponse.from(incident));
    }

    @Operation(summary = "List my reported incidents, newest first (citizen)")
    @GetMapping("/mine")
    public ResponseEntity<List<IncidentResponse>> mine(Authentication auth) {
        List<IncidentResponse> incidents = incidentService.getMine(auth.getName()).stream()
                .map(IncidentResponse::from)
                .toList();
        return ResponseEntity.ok(incidents);
    }

    @Operation(summary = "Mark my assigned incident as arrived (operator)")
    @PostMapping("/{id}/arrive")
    public ResponseEntity<IncidentResponse> arrive(Authentication auth, @PathVariable String id) {
        return ResponseEntity.ok(IncidentResponse.from(incidentService.arrive(auth.getName(), id)));
    }

    @Operation(summary = "Resolve my incident; I become available again, or off duty with goOffDuty (operator)")
    @PostMapping("/{id}/resolve")
    public ResponseEntity<IncidentResponse> resolve(Authentication auth, @PathVariable String id,
                                                    @RequestBody(required = false) ResolveRequest request) {
        boolean goOffDuty = request != null && Boolean.TRUE.equals(request.goOffDuty());
        return ResponseEntity.ok(IncidentResponse.from(incidentService.resolve(auth.getName(), id, goOffDuty)));
    }
}
