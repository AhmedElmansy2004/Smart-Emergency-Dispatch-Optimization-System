package com.dispatch.incident;

import java.math.BigDecimal;
import java.time.Instant;

public record Incident(
        String incidentId,
        String citizenId,
        String operatorId,

        BigDecimal locationLatitude,
        BigDecimal locationLongitude,

        int severity,
        String description,
        IncidentStatus status,
        Instant reportedAt,
        Instant assignedAt,
        Instant arrivedAt,
        Instant resolvedAt
) { }
