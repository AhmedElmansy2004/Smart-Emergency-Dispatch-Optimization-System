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
                        SELECT incident_id, citizen_id, operator_id,
                                location_latitude, location_longitude,
                                severity, description, status,
                                reported_at, assigned_at, arrived_at, resolved_at
                        FROM incident
                        WHERE incident_id = :id
                        """)
                .param("id", incidentId)
                .query(Incident.class)
                .optional();
    }

    public List<Incident> findByCitizen(String citizenId){
        return jdbc.sql("""
                        SELECT incident_id, citizen_id, operator_id,
                                location_latitude, location_longitude,
                                severity, description, status,
                                reported_at, assigned_at, arrived_at, resolved_at
                        FROM incident
                        WHERE citizen_id = :citizenId
                        ORDER BY reported_at DESC
                        """)
                .param("citizenId", citizenId)
                .query(Incident.class)
                .list();
    }

    public Optional<Incident> findActiveByOperator(String operatorId){
        return jdbc.sql("""
                        SELECT incident_id, citizen_id, operator_id,
                                location_latitude, location_longitude,
                                severity, description, status,
                                reported_at, assigned_at, arrived_at, resolved_at
                        FROM incident
                        WHERE operator_id = :operatorId AND status IN ('ASSIGNED', 'ARRIVED')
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

    public int markResolved(String incidentId, String operatorId) {
        return jdbc.sql("""
                    UPDATE incident
                    SET status = 'RESOLVED', resolved_at = NOW(3)
                    WHERE incident_id = :id AND operator_id = :operatorId AND status = 'ARRIVED'
                    """)
                .param("id", incidentId)
                .param("operatorId", operatorId)
                .update();
    }
}
