package com.dispatch.incident;

import com.dispatch.common.exception.ConflictException;
import com.dispatch.common.exception.NotFoundException;
import com.dispatch.dispatch.DispatchRequester;
import com.dispatch.incident.dto.ReportIncidentRequest;
import com.dispatch.realtime.RealtimeEvents;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

/**
 * Domain service managing the full incident lifecycle: citizen reporting, operator arrival,
 * incident resolution, and citizen history lookup.
 * <p>
 * Workflow role: persists state transitions through {@link IncidentRepository}, publishes
 * post-commit {@link RealtimeEvents} for WebSocket fan-out (strictly before requesting async
 * dispatch so {@code incident_created}/{@code RESOLVED} precede any resulting {@code incident_assigned}),
 * and wakes the dispatcher via {@link DispatchRequester} when new work or freed capacity appears.
 */
@Service
@RequiredArgsConstructor
public class IncidentService {
    private final  IncidentRepository incidentRepository;
    private final DispatchRequester dispatchRequester;
    private final ApplicationEventPublisher events;

    // Phase 1 runs these in autocommit (no @Transactional): each repository call has committed when it
    // returns, so events are published after the write. Publish BEFORE requestDispatch() so that
    // incident_created / RESOLVED always precede any incident_assigned the async dispatch produces.

    /**
     * Persists a newly reported incident for a citizen, broadcasts {@link RealtimeEvents.IncidentCreated},
     * and triggers asynchronous dispatch matching.
     * Workflow role: entry point of the incident workflow; creates a {@code PENDING} incident and
     * notifies admins before attempting immediate unit assignment.
     */
    public Incident report(String citizenId, ReportIncidentRequest request) {
        String id = UUID.randomUUID().toString();
        incidentRepository.insertIncident(id, citizenId,
                request.latitude(), request.longitude(),
                request.severity(), request.description());

        Incident incident = incidentRepository.findById(id).orElseThrow();
        events.publishEvent(new RealtimeEvents.IncidentCreated(incident));

        dispatchRequester.requestDispatch();
        return incident;
    }

    /**
     * Retrieves all incidents previously reported by the given citizen.
     * Workflow role: backs {@code GET /api/incidents/mine} for citizen status tracking and REST resync.
     */
    public List<Incident> getMine(String citizenId) {
        return incidentRepository.findByCitizen(citizenId);
    }

    /**
     * Transitions an {@code ASSIGNED} incident to {@code ARRIVED} when its assigned operator reaches the scene.
     * Workflow role: updates the incident row and publishes {@link RealtimeEvents.IncidentUpdated}
     * so admins and the reporting citizen see the on-scene status in real time.
     */
    public Incident arrive(String operatorId, String incidentId) {
        int changed = incidentRepository.markArrived(incidentId, operatorId);

        if (changed == 0) {
            throw explainFailure(incidentId, operatorId, IncidentStatus.ASSIGNED, "arrive at");
        }
        Incident incident = incidentRepository.findById(incidentId).orElseThrow();
        events.publishEvent(new RealtimeEvents.IncidentUpdated(incident));
        return incident;
    }

    /**
     * Resolves an {@code ARRIVED} incident via the {@code resolve_incident()} stored procedure,
     * publishes {@link RealtimeEvents.IncidentUpdated}, and triggers dispatch for the newly freed operator.
     * With {@code goOffDuty} the operator becomes {@code OFF_DUTY} in the same transaction instead of
     * {@code AVAILABLE}, so the dispatcher never sees them as free.
     * Workflow role: completes the incident lifecycle and immediately recycles the operator into the dispatch queue.
     */
    public Incident resolve(String operatorId, String incidentId, boolean goOffDuty) {
        try {
            incidentRepository.markResolved(incidentId, operatorId, goOffDuty);
        } catch (DataAccessException e) {
            throw translateResolveError(e);
        }
        // resolve_incident() COMMITs inside the procedure
        Incident incident = incidentRepository.findById(incidentId).orElseThrow();
        events.publishEvent(new RealtimeEvents.IncidentUpdated(incident));

        dispatchRequester.requestDispatch();
        return incident;
    }

    /**
     * Diagnoses why an atomic status update affected zero rows and returns the appropriate HTTP exception.
     * Workflow role: distinguishes {@link NotFoundException} (missing or not owned by this operator)
     * from {@link ConflictException} (invalid state transition).
     */
    private RuntimeException explainFailure(String incidentId, String operatorId, IncidentStatus stat, String action) {
        Incident incident = incidentRepository.findById(incidentId).orElse(null);
        if (incident == null || !operatorId.equals(incident.operatorId())) {
            return new NotFoundException("Incident not found");
        }
        return new ConflictException("Cannot " + action + " an incident that is "
                + incident.status() + " (must be " + stat + ")");
    }

    /**
     * Translates MySQL stored-procedure {@code SIGNAL} errors from {@code resolve_incident()} into domain exceptions.
     * Workflow role: maps SQL error messages to 404 ({@link NotFoundException}) or 409 ({@link ConflictException}).
     */
    private RuntimeException translateResolveError(DataAccessException e) {
        String message = e.getMostSpecificCause().getMessage();
        if (message.contains("Incident not found") || message.contains("not assigned to this operator")) {
            return new NotFoundException("Incident not found");
        }
        if (message.contains("must be ARRIVED")) {
            return new ConflictException("Cannot resolve an incident that is not ARRIVED");
        }
        return e;
    }
}
