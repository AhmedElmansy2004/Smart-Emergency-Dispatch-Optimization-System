package com.dispatch.realtime;

import com.dispatch.incident.Incident;
import com.dispatch.operator.Operator;

/**
 * Namespace holding in-process Spring application events representing committed domain state changes.
 * <p>
 * Workflow role: decouples core domain services ({@code IncidentService}, {@code DispatchService},
 * {@code OperatorService}) from WebSocket delivery. Services publish these immutable snapshots via
 * {@code ApplicationEventPublisher} after their DB write commits, and {@link RealtimePublisher}
 * translates them into WebSocket frames without performing any additional database queries on
 * push threads.
 */
public final class RealtimeEvents {
    private RealtimeEvents() { }

    /**
     * Published by {@code IncidentService#report} after a new incident is persisted.
     * Workflow role: triggers an {@code incident_created} broadcast to admin dashboards.
     */
    public record IncidentCreated(Incident incident) { }

    /**
     * Published by {@code DispatchService#assignAll} after the stored procedure assigns an operator.
     * Workflow role: notifies the assigned operator ({@code incident_assigned}) and updates
     * admins and the reporting citizen ({@code incident_updated}).
     */
    public record IncidentAssigned(Incident incident) { }

    /**
     * Published by {@code IncidentService#arrive} and {@code IncidentService#resolve} on
     * {@code ARRIVED} / {@code RESOLVED} transitions.
     * Workflow role: pushes {@code incident_updated} frames to admins and the reporting citizen.
     */
    public record IncidentUpdated(Incident incident) { }

    /**
     * Published by {@code OperatorService} after an operator location ping or duty-status change.
     * Workflow role: broadcasts {@code unit_location} (including current status) to admin maps
     * so live unit markers can move, appear, or hide.
     */
    public record UnitLocationChanged(Operator operator) { }
}
