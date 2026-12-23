package com.dispatch.admin.dto;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;

public record LiveMapSnapshot(
        Instant generatedAt,
        List<ActiveOperator> activeOperators,
        List<OpenIncident> openIncidents) {
    public record ActiveOperator(
            String operatorId,
            String name,
            String status,
            Double latitude,
            Double longitude,
            String activeIncidentId,
            LocalDateTime lastLocationAt) {
    }

    public record OpenIncident(
            String incidentId,
            String status,
            Integer severity,
            String description,
            Double latitude,
            Double longitude,
            String assignedOperatorId,
            LocalDateTime reportedAt,
            LocalDateTime assignedAt,
            LocalDateTime arrivedAt) {
    }
}
