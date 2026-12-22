package com.dispatch.realtime;

import com.dispatch.auth.Role;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.PingMessage;
import org.springframework.web.socket.WebSocketMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator.OverflowStrategy;

import java.io.IOException;
import java.time.Instant;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

import static com.dispatch.realtime.JwtHandshakeInterceptor.*;

/**
 * Thread-safe registry of live sockets.
 * <ul>
 * <li>operators / citizens: principalId -> session (one live socket per user; a
 * new one replaces the old)</li>
 * <li>admins: set of sessions (many dashboards allowed)</li>
 * </ul>
 * Every stored session is a {@link ConcurrentWebSocketSessionDecorator}: sends
 * from any thread are
 * serialized per session and buffered while another thread is writing; a client
 * that falls more than
 * {@code bufferSizeLimit} bytes or {@code sendTimeLimit} ms behind is
 * terminated (it resyncs via REST).
 */
@Slf4j
@Component
public class SessionRegistry {
    public static final CloseStatus REPLACED = new CloseStatus(4000, "Replaced by a newer connection");
    public static final CloseStatus TOKEN_EXPIRED = new CloseStatus(4001, "Token expired");

    private final ConcurrentHashMap<String, WebSocketSession> operators = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, WebSocketSession> citizens = new ConcurrentHashMap<>();
    private final Set<WebSocketSession> admins = ConcurrentHashMap.newKeySet();
    /**
     * raw session id -> decorated session; the single source of truth for
     * "is this socket registered".
     */
    private final ConcurrentHashMap<String, WebSocketSession> byId = new ConcurrentHashMap<>();

    private final int sendTimeLimitMs;
    private final int bufferSizeLimitBytes;

    /**
     * Constructs the registry with per-session backpressure limits applied by
     * {@link ConcurrentWebSocketSessionDecorator}.
     */
    public SessionRegistry(@Value("${app.ws.send-time-limit-ms:5000}") int sendTimeLimitMs,
            @Value("${app.ws.send-buffer-limit-bytes:524288}") int bufferSizeLimitBytes) {
        this.sendTimeLimitMs = sendTimeLimitMs;
        this.bufferSizeLimitBytes = bufferSizeLimitBytes;
    }

    /**
     * Wraps a newly connected raw socket in a thread-safe decorator and indexes it by role and principal.
     * Workflow role: enables targeted pushes and broadcasts; for operators and citizens, enforces a
     * single active connection per user by closing any previous socket with {@link #REPLACED}.
     */
    public WebSocketSession register(WebSocketSession raw) {
        WebSocketSession session = new ConcurrentWebSocketSessionDecorator(
                raw, sendTimeLimitMs, bufferSizeLimitBytes, OverflowStrategy.TERMINATE);
        byId.put(raw.getId(), session);

        Role role = role(raw);
        String principalId = principalId(raw);
        switch (role) {
            case ADMIN -> admins.add(session);
            case OPERATOR -> replace(operators, principalId, session);
            case CITIZEN -> replace(citizens, principalId, session);
        }
        return session;
    }

    /**
     * Idempotent: safe to call from afterConnectionClosed, handleTransportError and
     * failed sends.
     */
    public void unregister(WebSocketSession anySession) {
        WebSocketSession session = byId.remove(anySession.getId());
        if (session == null) {
            return;
        }
        String principalId = principalId(session);
        admins.remove(session);
        // remove(key, value): never evict a newer socket that already replaced this one
        operators.remove(principalId, session);
        citizens.remove(principalId, session);
    }

    // sending

    /**
     * Sends a message to a specific operator's active WebSocket session, if connected.
     * Workflow role: used by {@link RealtimePublisher} to deliver {@code incident_assigned} alerts.
     */
    public boolean sendToOperator(String operatorId, WebSocketMessage<?> message) {
        return operatorId != null && send(operators.get(operatorId), message);
    }

    /**
     * Sends a message to a specific citizen's active WebSocket session, if connected.
     * Workflow role: used by {@link RealtimePublisher} to push {@code incident_updated} status changes.
     */
    public boolean sendToCitizen(String citizenId, WebSocketMessage<?> message) {
        return citizenId != null && send(citizens.get(citizenId), message);
    }

    /**
     * Broadcasts a message to every connected admin dashboard session and returns the count delivered.
     * Workflow role: powers live admin map updates for new incidents, status transitions, and unit locations.
     */
    public int broadcastToAdmins(WebSocketMessage<?> message) {
        int delivered = 0;
        for (WebSocketSession admin : admins) {
            if (send(admin, message)) {
                delivered++;
            }
        }
        return delivered;
    }

    /**
     * Reply on the serialized (decorated) session matching a raw handler-callback
     * session.
     */
    public boolean reply(WebSocketSession raw, WebSocketMessage<?> message) {
        return send(byId.get(raw.getId()), message);
    }

    /**
     * Delivers a message on a decorated session, unregistering and closing it on any send failure.
     * Workflow role: centralizes safe frame transmission and automatic eviction of dead or slow clients.
     */
    private boolean send(WebSocketSession session, WebSocketMessage<?> message) {
        if (session == null) {
            return false;
        }
        if (!session.isOpen()) {
            unregister(session);
            return false;
        }
        try {
            session.sendMessage(message);
            return true;
        } catch (IOException | RuntimeException e) {
            // SessionLimitExceededException (decorator already closed it), broken pipe, or
            // closed mid-send
            log.debug("Dropping WebSocket session {} after failed send: {}", session.getId(), e.toString());
            closeQuietly(session, CloseStatus.SESSION_NOT_RELIABLE);
            unregister(session);
            return false;
        }
    }

    // heartbeat / reaping

    /**
     * Closes sockets whose JWT expired or that have not been heard from (pong/text)
     * within staleAfterMs, and pings the rest.
     * Catches half-open TCP connections that never deliver a close frame.
     */
    public void heartbeat(long staleAfterMs) {
        long now = System.currentTimeMillis();
        Instant nowInstant = Instant.ofEpochMilli(now);
        PingMessage ping = new PingMessage();
        for (WebSocketSession session : byId.values()) {
            Instant expiresAt = (Instant) session.getAttributes().get(ATTR_TOKEN_EXPIRES_AT);
            AtomicLong lastSeen = (AtomicLong) session.getAttributes().get(ATTR_LAST_SEEN);
            if (expiresAt != null && expiresAt.isBefore(nowInstant)) {
                closeQuietly(session, TOKEN_EXPIRED);
                unregister(session);
            } else if (lastSeen != null && now - lastSeen.get() > staleAfterMs) {
                closeQuietly(session, CloseStatus.SESSION_NOT_RELIABLE);
                unregister(session);
            } else {
                send(session, ping);
            }
        }
    }

    // introspection

    /** Returns the number of currently connected operator sessions (used in admin stats and heartbeat logs). */
    public int operatorCount() {
        return operators.size();
    }

    /** Returns the number of currently connected citizen sessions (used in admin stats and heartbeat logs). */
    public int citizenCount() {
        return citizens.size();
    }

    /** Returns the number of currently connected admin dashboard sessions (used in admin stats and heartbeat logs). */
    public int adminCount() {
        return admins.size();
    }

    /** Returns the total number of live WebSocket sessions across all roles. */
    public int totalCount() {
        return byId.size();
    }

    /** Returns {@code true} if the given operator currently holds an active WebSocket session. */
    public boolean isOperatorConnected(String operatorId) {
        return operators.containsKey(operatorId);
    }

    // helpers

    /**
     * Atomically replaces an existing single-session mapping (operator or citizen) with a newer socket.
     * Workflow role: closes the superseded socket with {@link #REPLACED} while preventing its delayed
     * close callback from evicting the new session.
     */
    private void replace(ConcurrentHashMap<String, WebSocketSession> map, String principalId,
            WebSocketSession session) {
        WebSocketSession previous = map.put(principalId, session);
        if (previous != null && previous != session) {
            // Its afterConnectionClosed -> unregister() will not touch the map entry
            // (remove(key, value)).
            byId.remove(previous.getId());
            closeQuietly(previous, REPLACED);
        }
    }

    /** Best-effort close of a WebSocket session, suppressing I/O errors if already closed. */
    private static void closeQuietly(WebSocketSession session, CloseStatus status) {
        try {
            if (session.isOpen()) {
                session.close(status);
            }
        } catch (IOException | RuntimeException ignored) {
            // already gone
        }
    }

    /** Extracts the authenticated {@link Role} stored during handshake from session attributes. */
    private static Role role(WebSocketSession s) {
        return (Role) s.getAttributes().get(ATTR_ROLE);
    }

    /** Extracts the authenticated principal ID stored during handshake from session attributes. */
    private static String principalId(WebSocketSession s) {
        return (String) s.getAttributes().get(ATTR_PRINCIPAL_ID);
    }
}
