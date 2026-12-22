package com.dispatch.realtime;

import java.time.Instant;

/**
 * Standard JSON wire envelope for every server-to-client and client-to-server message on {@code /ws}:
 * <pre>{ "event": "incident_assigned", "timestamp": "2026-12-21T19:50:55.123Z", "data": { ... } }</pre>
 * <p>
 * Workflow role: defines the shared WebSocket protocol contract (event type constants and
 * payload structure) produced by {@link RealtimePublisher} and parsed/replied by
 * {@link RealtimeWebSocketHandler}. {@code timestamp} is captured when the DB change was
 * committed (not when the frame was written) so clients can discard out-of-order updates
 * (e.g., an older {@code unit_location} for the same unit).
 */
public record RealtimeEnvelope(String event, Instant timestamp, Object data) {

    public static final String INCIDENT_CREATED = "incident_created";
    public static final String INCIDENT_ASSIGNED = "incident_assigned";
    public static final String INCIDENT_UPDATED = "incident_updated";
    public static final String UNIT_LOCATION = "unit_location";
    // protocol / control
    public static final String PING = "ping";
    public static final String PONG = "pong";
    public static final String ERROR = "error";

    /**
     * Payload structure for {@link #ERROR} control frames sent back to a client
     * when an upstream WebSocket message is malformed, unauthorized, or fails validation.
     */
    public record ErrorData(String message) { }
}
