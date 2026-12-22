package com.dispatch.incident;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;

public record Incident(
        String incidentId,
        String citizenId,
        String operatorId,
        String operatorName,

        BigDecimal locationLatitude,
        BigDecimal locationLongitude,

        int severity,
        String description,
        IncidentStatus status,
        LocalDateTime reportedAt,
        LocalDateTime assignedAt,
        LocalDateTime arrivedAt,
        LocalDateTime resolvedAt
) { }
