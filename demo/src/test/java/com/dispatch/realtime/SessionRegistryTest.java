package com.dispatch.realtime;

import com.dispatch.auth.Role;
import org.junit.jupiter.api.Test;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

import java.io.IOException;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * Unit tests for {@link SessionRegistry} covering socket lifecycle, replacement, error eviction,
 * heartbeat reaping, and high-concurrency thread safety.
 * <p>
 * Workflow role: verifies that the central WebSocket routing table never leaks sessions,
 * safely handles out-of-order close callbacks, and reaps expired/stale connections.
 */
class SessionRegistryTest {
    private final SessionRegistry registry = new SessionRegistry(1000, 64 * 1024);

    /** Verifies registering a second socket for the same operator closes the old one and ignores its late unregister. */
    @Test
    void newerOperatorSocketReplacesOlderAndOldCleanupDoesNotEvictNew() throws Exception {
        WebSocketSession first = session(Role.OPERATOR, "op-1");
        WebSocketSession second = session(Role.OPERATOR, "op-1");

        registry.register(first);
        registry.register(second);
        verify(first).close(SessionRegistry.REPLACED);

        // Container later fires afterConnectionClosed for the old socket
        registry.unregister(first);

        assertThat(registry.isOperatorConnected("op-1")).isTrue();
        assertThat(registry.sendToOperator("op-1", new TextMessage("x"))).isTrue();
        verify(second).sendMessage(any());
        verify(first, never()).sendMessage(any());
        assertThat(registry.totalCount()).isEqualTo(1);
    }

    /** Verifies repeated {@code unregister} calls (transport error + connection closed) are idempotent. */
    @Test
    void unregisterIsIdempotentAcrossClosedAndTransportError() {
        WebSocketSession admin = session(Role.ADMIN, "a-1");
        registry.register(admin);
        registry.unregister(admin); // handleTransportError
        registry.unregister(admin); // afterConnectionClosed
        assertThat(registry.adminCount()).isZero();
        assertThat(registry.totalCount()).isZero();
    }

    /** Verifies a broken socket that throws on {@code sendMessage} is automatically evicted from the registry. */
    @Test
    void failedSendRemovesSession() throws Exception {
        WebSocketSession admin = session(Role.ADMIN, "a-1");
        doThrow(new IOException("broken pipe")).when(admin).sendMessage(any());
        registry.register(admin);

        assertThat(registry.broadcastToAdmins(new TextMessage("x"))).isZero();
        assertThat(registry.adminCount()).isZero();
        assertThat(registry.totalCount()).isZero();
    }

    /** Verifies {@link SessionRegistry#heartbeat(long)} closes expired/stale sessions and pings healthy ones. */
    @Test
    void heartbeatReapsExpiredAndStaleSessions() throws Exception {
        WebSocketSession expired = session(Role.CITIZEN, "c-1");
        expired.getAttributes().put(JwtHandshakeInterceptor.ATTR_TOKEN_EXPIRES_AT, Instant.now().minusSeconds(1));
        WebSocketSession stale = session(Role.OPERATOR, "op-2");
        ((AtomicLong) stale.getAttributes().get(JwtHandshakeInterceptor.ATTR_LAST_SEEN)).set(0);
        WebSocketSession healthy = session(Role.ADMIN, "a-1");
        registry.register(expired);
        registry.register(stale);
        registry.register(healthy);

        registry.heartbeat(60_000);

        verify(expired).close(SessionRegistry.TOKEN_EXPIRED);
        verify(stale).close(CloseStatus.SESSION_NOT_RELIABLE);
        verify(healthy).sendMessage(any()); // ping
        assertThat(registry.totalCount()).isEqualTo(1);
    }

    /** Stress-tests concurrent register, broadcast, and unregister calls across 32 threads to confirm zero leaks. */
    @Test
    void concurrentConnectDisconnectLeavesNoLeaks() throws Exception {
        int n = 1000;
        ExecutorService pool = Executors.newFixedThreadPool(32);
        CountDownLatch done = new CountDownLatch(n);
        for (int i = 0; i < n; i++) {
            final int k = i;
            pool.execute(() -> {
                Role role = Role.values()[k % 3];
                WebSocketSession s = session(role, "p-" + (k % 50)); // heavy principal collisions
                registry.register(s);
                registry.broadcastToAdmins(new TextMessage("x"));
                registry.unregister(s);
                registry.unregister(s);
                done.countDown();
            });
        }
        assertThat(done.await(10, TimeUnit.SECONDS)).isTrue();
        pool.shutdown();
        assertThat(registry.totalCount()).isZero();
        assertThat(registry.operatorCount()).isZero();
        assertThat(registry.citizenCount()).isZero();
        assertThat(registry.adminCount()).isZero();
    }

    /** Creates a Mockito {@link WebSocketSession} stub pre-populated with handshake identity and liveness attributes. */
    private static WebSocketSession session(Role role, String principalId) {
        WebSocketSession s = mock(WebSocketSession.class);
        Map<String, Object> attrs = new HashMap<>();
        attrs.put(JwtHandshakeInterceptor.ATTR_ROLE, role);
        attrs.put(JwtHandshakeInterceptor.ATTR_PRINCIPAL_ID, principalId);
        attrs.put(JwtHandshakeInterceptor.ATTR_TOKEN_EXPIRES_AT, Instant.now().plusSeconds(3600));
        attrs.put(JwtHandshakeInterceptor.ATTR_LAST_SEEN, new AtomicLong(System.currentTimeMillis()));
        when(s.getId()).thenReturn(UUID.randomUUID().toString());
        when(s.getAttributes()).thenReturn(attrs);
        when(s.isOpen()).thenReturn(true);
        return s;
    }
}
