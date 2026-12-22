package com.dispatch.incident.dto;

import com.dispatch.incident.Incident;
import com.dispatch.incident.IncidentStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

public record IncidentResponse(
        String incidentId,
        String citizenId,
        String operatorId,
        String operatorName,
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
                incident.operatorName(),
                incident.locationLatitude(),
                incident.locationLongitude(),
                incident.severity(),
                incident.description(),
                incident.status(),
                utc(incident.reportedAt()),
                utc(incident.assignedAt()),
                utc(incident.arrivedAt()),
                utc(incident.resolvedAt())
        );
    }

    private static Instant utc(LocalDateTime time) {
        return time == null ? null : time.toInstant(ZoneOffset.UTC);
    }

}