package com.dispatch.dispatch;

import com.dispatch.incident.IncidentRepository;
import com.dispatch.realtime.RealtimeEvents;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

/**
 * Coordinates automated matching of pending incidents to available on-duty operators.
 * <p>
 * Workflow role: invoked by the dispatch worker/scheduler whenever an incident is reported,
 * resolved, or an operator goes on duty; drains assignable incidents via the MySQL stored
 * procedure {@code assign_next_incident()} and publishes post-commit {@link RealtimeEvents.IncidentAssigned}
 * events so WebSocket clients receive immediate assignment notifications.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class DispatchService {
    private final JdbcClient jdbc;
    private final IncidentRepository incidentRepository;
    private final ApplicationEventPublisher events;

    /**
     * Repeatedly invokes {@code CALL assign_next_incident()} until no more pairs can be matched,
     * publishing an {@link RealtimeEvents.IncidentAssigned} event after each committed assignment.
     * <p>
     * DO NOT annotate with {@code @Transactional}: {@code assign_next_incident()} runs its own
     * {@code START TRANSACTION ... COMMIT}, which would implicitly commit an outer Spring transaction
     * (and break the post-commit event guarantee). Each CALL is committed when it returns.
     *
     * @return the number of incidents assigned during this pass
     */
    public int assignAll() {
        int cnt = 0;
        while (true) {
            AssignmentResult result = jdbc.sql("CALL assign_next_incident()")
                    .query(AssignmentResult.class)
                    .single();

            if (!result.assigned()) {
                return cnt;
            }
            cnt++;

            // Post-commit: the procedure already COMMITted this assignment.
            incidentRepository.findById(result.incidentId())
                    .ifPresent(incident -> events.publishEvent(new RealtimeEvents.IncidentAssigned(incident)));
        }
    }
}
