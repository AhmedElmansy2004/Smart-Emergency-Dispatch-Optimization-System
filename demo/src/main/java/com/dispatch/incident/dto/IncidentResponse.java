package com.dispatch.incident.dto;

import com.dispatch.incident.Incident;
import com.dispatch.incident.IncidentStatus;

import java.math.BigDecimal;
import java.time.Instant;

public record IncidentResponse(
        String incidentId,
        String citizenId,
        String operatorId,
        BigDecimal latitude,
        BigDecimal longitude,
        int severity,
        String description,
        IncidentStatus status,
        Instant reportedAt,
        Instant assignedAt,
        Instant arrivedAt,
        Instant resolvedAt
) {
    public static IncidentResponse from(Incident incident) {
        return new IncidentResponse(
                incident.incidentId(),
                incident.citizenId(),
                incident.operatorId(),
                incident.locationLatitude(),
                incident.locationLongitude(),
                incident.severity(),
                incident.description(),
                incident.status(),
                incident.reportedAt(),
                incident.assignedAt(),
                incident.arrivedAt(),
                incident.resolvedAt()
        );
    }

}