package com.dispatch.realtime;

import com.dispatch.auth.Role;
import com.dispatch.common.exception.ErrorResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;
import org.springframework.web.util.UriComponentsBuilder;
import org.springframework.web.util.UriUtils;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Authenticates incoming WebSocket upgrade requests using Phase 1 JWTs before
 * the HTTP connection is promoted to a WebSocket session.
 * <p>
 * Workflow role: acts as the security gate on {@code /ws} (which is permitted
 * through Spring Security's HTTP filter chain so query-param tokens work for
 * browsers). Extracts the token from the {@code Authorization: Bearer} header
 * first and falls back to the {@code ?token=} query parameter, validates it
 * with the shared {@link JwtDecoder}, and seeds the WebSocket session attribute
 * map with principal identity, role, expiration, and activity timestamps used
 * downstream by {@link SessionRegistry} and {@link RealtimeWebSocketHandler}.
 * Rejects with 401 (missing/invalid/expired token) or 403 (unknown role).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class JwtHandshakeInterceptor implements HandshakeInterceptor {

    public static final String ATTR_PRINCIPAL_ID = "principalId";
    public static final String ATTR_ROLE = "role";
    public static final String ATTR_TOKEN_EXPIRES_AT = "tokenExpiresAt";
    /**
     * AtomicLong epoch-millis; mutated in place so the (non-concurrent) attribute
     * map is only written here.
     */
    public static final String ATTR_LAST_SEEN = "lastSeen";
    /** AtomicLong epoch-millis of the last accepted upstream location ping. */
    public static final String ATTR_LAST_LOCATION = "lastLocation";

    private final JwtDecoder jwtDecoder;
    private final JsonMapper jsonMapper;

    /**
     * Validates the handshake request's JWT and populates session attributes before upgrade.
     * Workflow role: runs during the HTTP-to-WebSocket handshake; returns {@code true} to
     * allow the upgrade with populated identity/liveness attributes, or writes a JSON
     * 401/403 error response and returns {@code false} to abort the connection.
     */
    @Override
    public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response,
            WebSocketHandler wsHandler, Map<String, Object> attributes) {
        String token = extractToken(request);
        if (token == null) {
            return reject(response, HttpStatus.UNAUTHORIZED, "Missing authentication token",
                    "Bearer", "missing token");
        }

        Jwt jwt;
        try {
            jwt = jwtDecoder.decode(token); // signature + exp/nbf, same decoder as the REST filter chain
        } catch (JwtException e) {
            return reject(response, HttpStatus.UNAUTHORIZED, "Invalid or expired token",
                    "Bearer error=\"invalid_token\"", "invalid token: " + e.getMessage());
        }

        String principalId = jwt.getSubject();
        if (principalId == null || principalId.isBlank()) {
            return reject(response, HttpStatus.UNAUTHORIZED, "Invalid or expired token",
                    "Bearer error=\"invalid_token\"", "token has no subject");
        }

        Role role;
        try {
            role = Role.valueOf(jwt.getClaimAsString("role"));
        } catch (IllegalArgumentException | NullPointerException e) {
            return reject(response, HttpStatus.FORBIDDEN, "Insufficient permissions",
                    "Bearer error=\"insufficient_scope\"", "token has no valid role");
        }

        attributes.put(ATTR_PRINCIPAL_ID, principalId);
        attributes.put(ATTR_ROLE, role);
        attributes.put(ATTR_TOKEN_EXPIRES_AT, jwt.getExpiresAt() != null ? jwt.getExpiresAt() : Instant.MAX);
        attributes.put(ATTR_LAST_SEEN, new AtomicLong(System.currentTimeMillis()));
        attributes.put(ATTR_LAST_LOCATION, new AtomicLong(0));
        return true;
    }

    /**
     * Post-handshake hook required by {@link HandshakeInterceptor}.
     * Workflow role: no-op because session registration is deferred to
     * {@link RealtimeWebSocketHandler#afterConnectionEstablished}.
     */
    @Override
    public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response,
            WebSocketHandler wsHandler, Exception exception) {
        // nothing to do
    }

    /**
     * Extracts a raw JWT string from the handshake request.
     * Workflow role: checks the {@code Authorization: Bearer <token>} header first (used by
     * native/load-test clients) and falls back to URL-decoding the {@code token} query
     * parameter (used by browser WebSocket clients that cannot set custom headers).
     */
    static String extractToken(ServerHttpRequest request) {
        String header = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (header != null && header.regionMatches(true, 0, "Bearer ", 0, 7)) {
            String value = header.substring(7).trim();
            if (!value.isEmpty()) {
                return value;
            }
        }
        String query = UriComponentsBuilder.fromUri(request.getURI()).build()
                .getQueryParams().getFirst("token");
        if (query != null && !query.isBlank()) {
            return UriUtils.decode(query, StandardCharsets.UTF_8);
        }
        return null;
    }

    /**
     * Aborts the WebSocket handshake with a structured JSON error response.
     * Workflow role: sets the HTTP status, {@code WWW-Authenticate} challenge header, and
     * serialized {@link ErrorResponse} body so rejected clients get consistent auth feedback.
     */
    private boolean reject(ServerHttpResponse response, HttpStatus status, String clientMessage,
            String wwwAuthenticate, String logReason) {
        log.debug("WebSocket handshake rejected ({}): {}", status.value(), logReason);
        response.setStatusCode(status);
        response.getHeaders().set(HttpHeaders.WWW_AUTHENTICATE, wwwAuthenticate);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        try {
            response.getBody().write(jsonMapper.writeValueAsBytes(new ErrorResponse(clientMessage, status.value())));
        } catch (IOException e) {
            log.debug("Failed to write WebSocket handshake rejection body: {}", e.toString());
        }
        return false;
    }
}
