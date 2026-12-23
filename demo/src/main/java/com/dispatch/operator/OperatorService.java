package com.dispatch.operator;

import com.dispatch.common.exception.BadRequestException;
import com.dispatch.common.exception.ConflictException;
import com.dispatch.common.exception.NotFoundException;
import com.dispatch.dispatch.DispatchRequester;
import com.dispatch.incident.Incident;
import com.dispatch.incident.IncidentRepository;
import com.dispatch.operator.dto.DutyRequest;
import com.dispatch.operator.dto.LocationRequest;
import com.dispatch.realtime.RealtimeEvents;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

import java.util.Optional;

/**
 * Domain service managing responder duty status, live location updates, and active assignment lookup.
 * <p>
 * Workflow role: shared by both {@link OperatorController} (REST) and {@code RealtimeWebSocketHandler}
 * (WebSocket {@code unit_location} pings). Persists operator changes, wakes {@link DispatchRequester}
 * when a unit becomes available, and emits post-commit {@link RealtimeEvents.UnitLocationChanged}
 * events so admin maps reflect live fleet positions and statuses.
 */
@Service
@RequiredArgsConstructor
public class OperatorService {
    private final OperatorRepository operatorRepository;
    private final IncidentRepository incidentRepository;
    private final DispatchRequester dispatchRequester;
    private final ApplicationEventPublisher events;

    /**
     * Switches an operator between on-duty ({@code AVAILABLE}) and {@code OFF_DUTY} states.
     * Workflow role: validates location on shift start, blocks going off duty while {@code BUSY},
     * requests dispatch when newly available, and broadcasts the status change to admin maps.
     */
    public Operator setDuty(String operatorId, DutyRequest request) {
        if (request.onDuty()) {
            if (request.latitude() == null || request.longitude() == null) {
                throw new BadRequestException("Location is required to go on duty");
            }
            int changed = operatorRepository.goOnDuty(operatorId, request.latitude(), request.longitude());
            if (changed == 0) {
                throw new ConflictException("Already on duty");
            }
            dispatchRequester.requestDispatch();
        } else {
            int changed = operatorRepository.goOffDuty(operatorId);
            if (changed == 0) {
                if (getMe(operatorId).status() == OperatorStatus.BUSY) {
                    throw new ConflictException("Cannot go off duty while handling an incident");
                }
                throw new ConflictException("Already off duty");
            }
        }
        return publishUnit(getMe(operatorId));
    }

    /**
     * Persists a new GPS coordinate pair for an on-duty operator and broadcasts the update.
     * Workflow role: single write path shared by REST {@code PUT/POST /api/operators/me/location}
     * and upstream WebSocket {@code unit_location} frames; rejects off-duty operators with 409.
     */
    public Operator updateLocation(String operatorId, LocationRequest request) {
        int changed = operatorRepository.updateLocation(operatorId, request.latitude(), request.longitude());
        if (changed == 0) {
            throw new ConflictException("Go on duty before updating your location");
        }
        return publishUnit(getMe(operatorId));
    }

    /**
     * Publishes {@link RealtimeEvents.UnitLocationChanged} after the autocommit DB update returns.
     * Workflow role: notifies {@code RealtimePublisher} post-commit so connected admin maps update live.
     */
    private Operator publishUnit(Operator operator) {
        events.publishEvent(new RealtimeEvents.UnitLocationChanged(operator));
        return operator;
    }

    /**
     * Loads the operator record by principal ID or throws {@link NotFoundException}.
     * Workflow role: supplies fresh post-write snapshots and backs {@code GET /api/operators/me}.
     */
    public Operator getMe(String operatorId) {
        return operatorRepository.findById(operatorId)
                .orElseThrow(() -> new NotFoundException("Operator not found"));
    }

    /**
     * Finds the operator's currently active incident, if any.
     * Workflow role: backs {@code GET /api/operators/me/assignment} for client startup/reconnect sync.
     */
    public Optional<Incident> getAssignment(String operatorId) {
        return incidentRepository.findActiveByOperator(operatorId);
    }
}
