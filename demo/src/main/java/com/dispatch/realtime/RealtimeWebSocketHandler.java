package com.dispatch.realtime;

import com.dispatch.auth.Role;
import com.dispatch.common.exception.ConflictException;
import com.dispatch.common.exception.NotFoundException;
import com.dispatch.operator.OperatorService;
import com.dispatch.operator.dto.LocationRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.PongMessage;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.Set;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.Collectors;

import static com.dispatch.realtime.JwtHandshakeInterceptor.*;

/**
 * Raw JSON handler for /ws. Server -> client pushes go through
 * {@link RealtimePublisher};
 * this class only handles lifecycle and the small upstream protocol:
 * <ul>
 * <li>{"event":"ping"} -> {"event":"pong"}</li>
 * <li>{"event":"unit_location","data":{"latitude":..,"longitude":..}}
 * (operators only) ->
 * same OperatorService path as REST PUT/POST /api/operators/me/location</li>
 * </ul>
 */
@Slf4j
@Component
public class RealtimeWebSocketHandler extends TextWebSocketHandler {
    private final SessionRegistry registry;
    private final OperatorService operatorService;
    private final JsonMapper jsonMapper;
    private final Validator validator;
    private final long minLocationIntervalMs;

    /**
     * Constructs the WebSocket handler with session management, operator business logic,
     * JSON serialization, Bean Validation, and the per-socket location throttle interval.
     */
    public RealtimeWebSocketHandler(SessionRegistry registry,
            OperatorService operatorService,
            JsonMapper jsonMapper,
            Validator validator,
            @Value("${app.ws.min-location-interval-ms:1000}") long minLocationIntervalMs) {
        this.registry = registry;
        this.operatorService = operatorService;
        this.jsonMapper = jsonMapper;
        this.validator = validator;
        this.minLocationIntervalMs = minLocationIntervalMs;
    }

    /**
     * Registers a newly upgraded WebSocket session in {@link SessionRegistry}.
     * Workflow role: transitions an authenticated client from handshake into the live
     * routing tables so it can receive real-time pushes and send upstream messages.
     */
    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        registry.register(session);
    }

    /**
     * Parses and dispatches an incoming JSON text frame from a connected client.
     * Workflow role: refreshes the session's liveness timestamp and routes supported
     * upstream events ({@code ping} -> {@code pong}, {@code unit_location} -> location update),
     * replying with an {@code error} frame for malformed JSON or unknown events.
     */
    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        touch(session);

        JsonNode root;
        try {
            root = jsonMapper.readTree(message.getPayload());
        } catch (JacksonException e) {
            replyError(session, "Malformed JSON");
            return;
        }
        String event = root.path("event").asString("");

        switch (event) {
            case RealtimeEnvelope.PING -> reply(session, RealtimeEnvelope.PONG, null);
            case RealtimeEnvelope.UNIT_LOCATION -> handleLocation(session, root.path("data"));
            default -> replyError(session, "Unsupported event: " + event);
        }
    }

    /**
     * Processes an upstream {@code unit_location} message from a connected operator.
     * Workflow role: enforces operator-only access, throttles high-frequency pings per socket,
     * deserializes and validates coordinates, and delegates to {@link OperatorService#updateLocation}
     * (which persists the update and triggers an admin {@code unit_location} broadcast).
     */
    private void handleLocation(WebSocketSession session, JsonNode data) {
        if (session.getAttributes().get(ATTR_ROLE) != Role.OPERATOR) {
            replyError(session, "Only operators can send unit_location");
            return;
        }
        // Throttle per socket so one chatty client cannot monopolise the Hikari pool.
        AtomicLong last = (AtomicLong) session.getAttributes().get(ATTR_LAST_LOCATION);
        long now = System.currentTimeMillis();
        long previous = last.get();
        if (now - previous < minLocationIntervalMs || !last.compareAndSet(previous, now)) {
            return; // silently drop; the next ping supersedes it anyway
        }

        LocationRequest request;
        try {
            request = jsonMapper.treeToValue(data, LocationRequest.class);
        } catch (JacksonException | IllegalArgumentException e) {
            replyError(session, "data must be {\"latitude\": number, \"longitude\": number}");
            return;
        }
        Set<ConstraintViolation<LocationRequest>> violations = validator.validate(request);
        if (!violations.isEmpty()) {
            replyError(session, violations.stream()
                    .map(v -> v.getPropertyPath() + ": " + v.getMessage())
                    .collect(Collectors.joining("; ")));
            return;
        }

        try {
            // Autocommit UPDATE; OperatorService publishes unit_location to admins after it
            // returns.
            operatorService.updateLocation((String) session.getAttributes().get(ATTR_PRINCIPAL_ID), request);
        } catch (ConflictException | NotFoundException e) {
            replyError(session, e.getMessage());
        } catch (DataAccessException e) {
            log.warn("Location update over WebSocket failed", e);
            replyError(session, "Location update failed, retry");
        }
    }

    /**
     * Handles WebSocket protocol-level pong frames sent in response to server pings.
     * Workflow role: updates {@code lastSeen} so {@link SessionRegistry#heartbeat} knows the
     * connection is still alive and does not reap it as stale.
     */
    @Override
    protected void handlePongMessage(WebSocketSession session, PongMessage message) {
        touch(session);
    }

    /**
     * Cleans up a session after an underlying I/O or protocol transport error.
     * Workflow role: immediately removes the broken socket from {@link SessionRegistry} and
     * attempts to close it with {@link CloseStatus#SERVER_ERROR} to avoid resource leaks.
     */
    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) {
        log.debug("Transport error on {}: {}", session.getId(), exception.toString());
        registry.unregister(session);
        try {
            if (session.isOpen()) {
                session.close(CloseStatus.SERVER_ERROR);
            }
        } catch (Exception ignored) {
            // already closed
        }
    }

    /**
     * Removes the session from {@link SessionRegistry} once the WebSocket connection closes.
     * Workflow role: ensures disconnected clients are no longer targeted by broadcasts or pushes.
     */
    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        registry.unregister(session);
    }

    /**
     * Declares that fragmented/partial WebSocket frames are not handled incrementally.
     * Workflow role: instructs the container to assemble complete JSON text messages before
     * invoking {@link #handleTextMessage}.
     */
    @Override
    public boolean supportsPartialMessages() {
        return false;
    }

    // Helpers

    /** Marks a session as active (called on receiving a message) to stay alive. */
    private static void touch(WebSocketSession session) {
        AtomicLong lastSeen = (AtomicLong) session.getAttributes().get(ATTR_LAST_SEEN);
        if (lastSeen != null) {
            lastSeen.set(System.currentTimeMillis());
        }
    }

    /**
     * Sends a structured {@code error} envelope back to the originating client socket.
     * Workflow role: reports validation, authorization, or parsing errors without closing the socket.
     */
    private void replyError(WebSocketSession session, String message) {
        reply(session, RealtimeEnvelope.ERROR, new RealtimeEnvelope.ErrorData(message));
    }

    /**
     * Serializes a {@link RealtimeEnvelope} and writes it back on the session's decorated socket.
     * Workflow role: ensures handler replies are serialized through {@link SessionRegistry#reply}
     * safely alongside concurrent server pushes.
     */
    private void reply(WebSocketSession session, String event, Object data) {
        String json = jsonMapper.writeValueAsString(new RealtimeEnvelope(event, Instant.now(), data));
        registry.reply(session, new TextMessage(json));
    }
}
