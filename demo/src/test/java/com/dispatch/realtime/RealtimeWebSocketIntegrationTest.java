package com.dispatch.realtime;

import com.dispatch.auth.Role;
import com.dispatch.auth.service.JwtService;
import com.dispatch.incident.Incident;
import com.dispatch.incident.IncidentStatus;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.net.URI;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * End-to-end WebSocket integration tests over a real embedded Tomcat port.
 * <p>
 * Workflow role: validates the complete {@code /ws} stack ({@link WebSocketConfig},
 * {@link JwtHandshakeInterceptor}, {@link RealtimeWebSocketHandler}, {@link SessionRegistry},
 * and {@link RealtimePublisher}) without requiring MySQL by publishing {@link RealtimeEvents}
 * directly just as domain services do after committing.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "app.dispatch.sweep-ms=3600000")
class RealtimeWebSocketIntegrationTest {
    @LocalServerPort int port;
    @Autowired JwtService jwtService;
    @Autowired ApplicationEventPublisher events;
    @Autowired SessionRegistry registry;
    @Autowired JsonMapper json;

    private final StandardWebSocketClient client = new StandardWebSocketClient();
    private final List<WebSocketSession> opened = new ArrayList<>();

    /** Closes any WebSocket client sessions opened during a test to keep test state isolated. */
    @AfterEach
    void closeAll() throws Exception {
        for (WebSocketSession s : opened) {
            if (s.isOpen()) s.close();
        }
    }

    /** Verifies unauthenticated or invalid-token upgrade attempts fail with HTTP 401. */
    @Test
    void rejectsUpgradeWithoutValidToken() {
        assertThatThrownBy(() -> connect(null, new Inbox()))
                .hasStackTraceContaining("401");
        assertThatThrownBy(() -> connect("garbage", new Inbox()))
                .hasStackTraceContaining("401");
    }

    /**
     * Verifies role- and principal-scoped delivery across {@code IncidentCreated},
     * {@code IncidentAssigned}, and {@code IncidentUpdated} domain events.
     */
    @Test
    void routesEventsByRoleAndPrincipal() throws Exception {
        Inbox admin = new Inbox(), operator = new Inbox(), otherOperator = new Inbox(), citizen = new Inbox();
        connect(jwtService.generateToken("u-admin-1", Role.ADMIN), admin);
        connect(jwtService.generateToken("u-op-1", Role.OPERATOR), operator);
        connect(jwtService.generateToken("u-op-2", Role.OPERATOR), otherOperator);
        connect(jwtService.generateToken("u-cit-1", Role.CITIZEN), citizen);
        awaitRegistered(4);

        events.publishEvent(new RealtimeEvents.IncidentCreated(incident(IncidentStatus.PENDING, null)));
        JsonNode created = admin.next();
        assertThat(created.path("event").asString()).isEqualTo("incident_created");
        assertThat(created.path("timestamp").asString()).endsWith("Z");
        assertThat(created.path("data").path("incidentId").asString()).isEqualTo("inc-1");

        events.publishEvent(new RealtimeEvents.IncidentAssigned(incident(IncidentStatus.ASSIGNED, "u-op-1")));
        assertThat(operator.next().path("event").asString()).isEqualTo("incident_assigned");
        assertThat(admin.next().path("data").path("status").asString()).isEqualTo("ASSIGNED");
        assertThat(citizen.next().path("event").asString()).isEqualTo("incident_updated");
        assertThat(otherOperator.poll()).isNull(); // not broadcast to other operators

        events.publishEvent(new RealtimeEvents.IncidentUpdated(incident(IncidentStatus.ARRIVED, "u-op-1")));
        assertThat(admin.next().path("data").path("status").asString()).isEqualTo("ARRIVED");
        assertThat(citizen.next().path("data").path("status").asString()).isEqualTo("ARRIVED");
    }

    /** Verifies upstream {@code ping}/{@code pong}, role enforcement on {@code unit_location}, and malformed JSON errors. */
    @Test
    void pingPongAndUnsupportedEvent() throws Exception {
        Inbox inbox = new Inbox();
        WebSocketSession s = connect(jwtService.generateToken("u-cit-9", Role.CITIZEN), inbox);
        s.sendMessage(new TextMessage("{\"event\":\"ping\"}"));
        assertThat(inbox.next().path("event").asString()).isEqualTo("pong");

        s.sendMessage(new TextMessage("{\"event\":\"unit_location\",\"data\":{\"latitude\":1,\"longitude\":2}}"));
        assertThat(inbox.next().path("data").path("message").asString()).contains("Only operators");

        s.sendMessage(new TextMessage("not json"));
        assertThat(inbox.next().path("event").asString()).isEqualTo("error");
    }

    /** Verifies a second connection for the same operator closes the first with code 4000 and takes over routing. */
    @Test
    void secondOperatorConnectionReplacesFirst() throws Exception {
        Inbox first = new Inbox(), second = new Inbox();
        connect(jwtService.generateToken("u-op-7", Role.OPERATOR), first);
        awaitRegistered(1);
        connect(jwtService.generateToken("u-op-7", Role.OPERATOR), second);
        assertThat(first.closed.get(5, TimeUnit.SECONDS).getCode()).isEqualTo(4000);

        events.publishEvent(new RealtimeEvents.IncidentAssigned(incident(IncidentStatus.ASSIGNED, "u-op-7")));
        assertThat(second.next().path("event").asString()).isEqualTo("incident_assigned");
        awaitRegistered(1);
    }

    // ---------------------------------------------------------------- helpers

    /** Opens a real WebSocket client connection to {@code /ws} with an optional {@code ?token=} query param. */
    private WebSocketSession connect(String token, Inbox inbox) throws Exception {
        String q = token == null ? "" : "?token=" + token;
        WebSocketSession s = client.execute(inbox, new WebSocketHttpHeaders(),
                URI.create("ws://localhost:" + port + "/ws" + q)).get(5, TimeUnit.SECONDS);
        opened.add(s);
        return s;
    }

    /** Polls {@link SessionRegistry#totalCount()} until {@code n} sessions are registered or times out. */
    private void awaitRegistered(int n) throws InterruptedException {
        long deadline = System.currentTimeMillis() + 5000;
        while (registry.totalCount() != n && System.currentTimeMillis() < deadline) {
            Thread.sleep(20);
        }
        assertThat(registry.totalCount()).isEqualTo(n);
    }

    /** Builds a synthetic {@link Incident} snapshot for publishing domain events in tests. */
    private static Incident incident(IncidentStatus status, String operatorId) {
        LocalDateTime now = LocalDateTime.now();
        return new Incident("inc-1", "u-cit-1", operatorId, operatorId == null ? null : "Test Operator",
                new BigDecimal("31.2"), new BigDecimal("29.9"), 4, "test", status,
                now, operatorId == null ? null : now, status == IncidentStatus.ARRIVED ? now : null, null);
    }

    /**
     * Test client {@link TextWebSocketHandler} that queues incoming text frames and records close status.
     * Workflow role: lets integration tests assert exact frames delivered to each simulated role/user.
     */
    private class Inbox extends TextWebSocketHandler {
        final BlockingQueue<String> messages = new LinkedBlockingQueue<>();
        final CompletableFuture<CloseStatus> closed = new CompletableFuture<>();

        /** Enqueues each received text message payload for test assertions. */
        @Override protected void handleTextMessage(WebSocketSession s, TextMessage m) { messages.add(m.getPayload()); }
        /** Completes {@link #closed} with the server's close status when the socket disconnects. */
        @Override public void afterConnectionClosed(WebSocketSession s, CloseStatus st) { closed.complete(st); }

        /** Blocks up to 5 seconds for the next JSON frame and parses it into a {@link JsonNode}. */
        JsonNode next() throws InterruptedException {
            String m = messages.poll(5, TimeUnit.SECONDS);
            assertThat(m).as("expected a message").isNotNull();
            return json.readTree(m);
        }

        /** Briefly polls for an unexpected message, returning {@code null} if nothing arrives within 300 ms. */
        String poll() throws InterruptedException { return messages.poll(300, TimeUnit.MILLISECONDS); }
    }
}
