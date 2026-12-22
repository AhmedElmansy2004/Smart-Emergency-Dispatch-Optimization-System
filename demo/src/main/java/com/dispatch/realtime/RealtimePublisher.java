package com.dispatch.realtime;

import com.dispatch.incident.Incident;
import com.dispatch.incident.dto.IncidentResponse;
import com.dispatch.operator.dto.OperatorResponse;
import com.dispatch.realtime.RealtimeEvents.IncidentAssigned;
import com.dispatch.realtime.RealtimeEvents.IncidentCreated;
import com.dispatch.realtime.RealtimeEvents.IncidentUpdated;
import com.dispatch.realtime.RealtimeEvents.UnitLocationChanged;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.socket.TextMessage;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.concurrent.Executor;

/**
 * Post-commit bridge from domain events to WebSocket frames.
 * <p>
 * {@code @TransactionalEventListener} (phase AFTER_COMMIT) guarantees nothing
 * is pushed for a rolled-back change.
 * Phase 1 services run in autocommit mode / inside stored procedures that
 * COMMIT themselves, so {@code fallbackExecution = true} fires immediately in
 * that case - which is still after the commit because the services publish only
 * after the JDBC call
 * has returned.
 * <p>
 * The listener itself only captures a timestamp and enqueues; serialization and
 * socket writes run
 * on the bounded realtime executor so Tomcat/dispatch threads never block on a
 * slow client.
 */
@Slf4j
@Component
public class RealtimePublisher {
    private final SessionRegistry registry;
    private final JsonMapper jsonMapper;
    private final Executor executor;

    /**
     * Constructs the publisher with the live session registry, JSON serializer, and bounded push executor.
     */
    public RealtimePublisher(SessionRegistry registry, JsonMapper jsonMapper,
            @Qualifier(RealtimeConfig.REALTIME_EXECUTOR) Executor executor) {
        this.registry = registry;
        this.jsonMapper = jsonMapper;
        this.executor = executor;
    }

    /**
     * Handles {@link IncidentCreated} events after DB commit.
     * Workflow role: broadcasts a new {@code incident_created} frame to all connected admin dashboards.
     */
    @TransactionalEventListener(fallbackExecution = true)
    public void on(IncidentCreated event) {
        Instant ts = Instant.now();
        submit(() -> registry.broadcastToAdmins(
                frame(RealtimeEnvelope.INCIDENT_CREATED, ts, IncidentResponse.from(event.incident()))));
    }

    /**
     * Handles {@link IncidentAssigned} events after DB commit.
     * Workflow role: fans out an {@code incident_assigned} frame directly to the assigned operator
     * and an {@code incident_updated} frame to all admins and the reporting citizen.
     */
    @TransactionalEventListener(fallbackExecution = true)
    public void on(IncidentAssigned event) {
        Instant ts = Instant.now();
        Incident incident = event.incident();
        submit(() -> {
            IncidentResponse dto = IncidentResponse.from(incident);
            TextMessage updated = frame(RealtimeEnvelope.INCIDENT_UPDATED, ts, dto);
            registry.sendToOperator(incident.operatorId(), frame(RealtimeEnvelope.INCIDENT_ASSIGNED, ts, dto));
            registry.broadcastToAdmins(updated);
            registry.sendToCitizen(incident.citizenId(), updated);
        });
    }

    /**
     * Handles {@link IncidentUpdated} ({@code ARRIVED} / {@code RESOLVED}) events after DB commit.
     * Workflow role: sends an {@code incident_updated} frame to all admins and the reporting citizen
     * to keep live incident tracking synchronized.
     */
    @TransactionalEventListener(fallbackExecution = true)
    public void on(IncidentUpdated event) {
        Instant ts = Instant.now();
        Incident incident = event.incident();
        submit(() -> {
            TextMessage updated = frame(RealtimeEnvelope.INCIDENT_UPDATED, ts, IncidentResponse.from(incident));
            registry.broadcastToAdmins(updated);
            registry.sendToCitizen(incident.citizenId(), updated);
        });
    }

    /**
     * Handles {@link UnitLocationChanged} events after DB commit.
     * Workflow role: broadcasts the operator's latest coordinates and duty status as a
     * {@code unit_location} frame to all connected admin map clients.
     */
    @TransactionalEventListener(fallbackExecution = true)
    public void on(UnitLocationChanged event) {
        Instant ts = Instant.now();
        submit(() -> registry.broadcastToAdmins(
                frame(RealtimeEnvelope.UNIT_LOCATION, ts, OperatorResponse.from(event.operator()))));
    }

    /**
     * Wraps a payload DTO and commit timestamp into a JSON {@link TextMessage} using {@link RealtimeEnvelope}.
     * Workflow role: standardizes the wire format before handing frames off to {@link SessionRegistry}.
     */
    private TextMessage frame(String event, Instant ts, Object data) {
        return new TextMessage(jsonMapper.writeValueAsString(new RealtimeEnvelope(event, ts, data)));
    }

    /**
     * Enqueues a push task onto the bounded {@link RealtimeConfig#REALTIME_EXECUTOR} pool.
     * Workflow role: isolates callers from socket I/O latency, logs unexpected push errors,
     * and safely drops events under queue saturation (relying on REST resync).
     */
    private void submit(Runnable task) {
        try {
            executor.execute(() -> {
                try {
                    task.run();
                } catch (RuntimeException e) {
                    log.warn("WebSocket push failed", e);
                }
            });
        } catch (TaskRejectedException e) {
            // Queue full: DB state is already committed and authoritative; clients resync
            // over REST.
            log.warn("Realtime push queue full, dropping event");
        }
    }
}
