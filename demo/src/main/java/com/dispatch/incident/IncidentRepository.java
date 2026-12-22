package com.dispatch.incident;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@Repository
@RequiredArgsConstructor
public class IncidentRepository {
    private final JdbcClient jdbc;

    public void insertIncident(String incidentId, String citizenId,
                               BigDecimal latitude, BigDecimal longitude,
                               int severity, String description){
        jdbc.sql("""
                INSERT INTO incident(incident_id, citizen_id, location_longitude, location_latitude, 
                                     severity, description, status, reported_at)
                VALUES (:id, :citizenId, :lng, :lat,
                        :severity, :description, 'PENDING', NOW(3))
                """)
                .param("id", incidentId)
                .param("citizenId", citizenId)
                .param("lng", longitude)
                .param("lat", latitude)
                .param("severity", severity)
                .param("description", description)
                .update();
    }

    public Optional<Incident> findById(String incidentId){
        return jdbc.sql("""
                        SELECT i.incident_id, i.citizen_id, i.operator_id,
                                u.name AS operator_name,
                                i.location_latitude, i.location_longitude,
                                i.severity, i.description, i.status,
                                i.reported_at, i.assigned_at, i.arrived_at, i.resolved_at
                        FROM incident i
                        LEFT JOIN users u ON u.user_id = i.operator_id
                        WHERE i.incident_id = :id
                        """)
                .param("id", incidentId)
                .query(Incident.class)
                .optional();
    }

    public List<Incident> findByCitizen(String citizenId){
        return jdbc.sql("""
                        SELECT i.incident_id, i.citizen_id, i.operator_id,
                                u.name AS operator_name,
                                i.location_latitude, i.location_longitude,
                                i.severity, i.description, i.status,
                                i.reported_at, i.assigned_at, i.arrived_at, i.resolved_at
                        FROM incident i
                        LEFT JOIN users u ON u.user_id = i.operator_id
                        WHERE i.citizen_id = :citizenId
                        ORDER BY i.reported_at DESC
                        """)
                .param("citizenId", citizenId)
                .query(Incident.class)
                .list();
    }

    public Optional<Incident> findActiveByOperator(String operatorId){
        return jdbc.sql("""
                        SELECT i.incident_id, i.citizen_id, i.operator_id,
                                u.name AS operator_name,
                                i.location_latitude, i.location_longitude,
                                i.severity, i.description, i.status,
                                i.reported_at, i.assigned_at, i.arrived_at, i.resolved_at
                        FROM incident i
                        LEFT JOIN users u ON u.user_id = i.operator_id
                        WHERE i.operator_id = :operatorId AND i.status IN ('ASSIGNED', 'ARRIVED')
                        """)
                .param("operatorId", operatorId)
                .query(Incident.class)
                .optional();
    }

    public int markArrived(String incidentId, String operatorId) {
        return jdbc.sql("""
                    UPDATE incident
                    SET status = 'ARRIVED', arrived_at = NOW(3)
                    WHERE incident_id = :id AND operator_id = :operatorId AND status = 'ASSIGNED'
                    """)
                .param("id", incidentId)
                .param("operatorId", operatorId)
                .update();
    }

    public ResolveResult markResolved(String incidentId, String operatorId, boolean goOffDuty) {
        return jdbc.sql("""
                    CALL resolve_incident(:incidentId, :operatorId, :goOffDuty)
                    """)
                .param("incidentId", incidentId)
                .param("operatorId", operatorId)
                .param("goOffDuty", goOffDuty)
                .query(ResolveResult.class)
                .single();
    }
}
