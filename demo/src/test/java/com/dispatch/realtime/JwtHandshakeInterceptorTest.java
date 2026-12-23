package com.dispatch.realtime;

import com.dispatch.auth.Role;
import com.dispatch.auth.service.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.http.server.ServletServerHttpResponse;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import tools.jackson.databind.json.JsonMapper;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Unit tests for {@link JwtHandshakeInterceptor} covering WebSocket upgrade authentication.
 * <p>
 * Workflow role: verifies that {@code /ws} handshakes accept valid JWTs from either query params
 * or {@code Authorization: Bearer} headers, seed session attributes properly, and reject missing,
 * forged, expired, malformed, or unknown-role tokens with structured 401/403 JSON errors.
 */
class JwtHandshakeInterceptorTest {
    private static final SecretKey KEY =
            new SecretKeySpec("0123456789abcdef0123456789abcdef-test".getBytes(), "HmacSHA256");
    private static final SecretKey OTHER_KEY =
            new SecretKeySpec("ffffffffffffffffffffffffffffffff-evil".getBytes(), "HmacSHA256");

    private final JsonMapper jsonMapper = JsonMapper.builder().build();
    private final JwtHandshakeInterceptor interceptor =
            new JwtHandshakeInterceptor(NimbusJwtDecoder.withSecretKey(KEY).build(), jsonMapper);
    private final JwtService jwt = new JwtService(NimbusJwtEncoder.withSecretKey(KEY).build(), 60);

    /** Verifies browser-style {@code ?token=} query authentication succeeds and populates session attributes. */
    @Test
    void acceptsQueryTokenAndStoresAttributes() {
        Result r = handshake("token=" + jwt.generateToken("u-op-1", Role.OPERATOR), null);
        assertThat(r.accepted).isTrue();
        assertThat(r.attrs).containsEntry(JwtHandshakeInterceptor.ATTR_PRINCIPAL_ID, "u-op-1")
                .containsEntry(JwtHandshakeInterceptor.ATTR_ROLE, Role.OPERATOR)
                .containsKeys(JwtHandshakeInterceptor.ATTR_TOKEN_EXPIRES_AT, JwtHandshakeInterceptor.ATTR_LAST_SEEN);
    }

    /** Verifies native/CLI-style {@code Authorization: Bearer} header authentication succeeds. */
    @Test
    void acceptsBearerHeader() {
        Result r = handshake(null, "Bearer " + jwt.generateToken("u-admin-1", Role.ADMIN));
        assertThat(r.accepted).isTrue();
        assertThat(r.attrs).containsEntry(JwtHandshakeInterceptor.ATTR_ROLE, Role.ADMIN);
    }

    /** Verifies handshakes without any token fail with HTTP 401 and a {@code Bearer} challenge. */
    @Test
    void rejectsMissingToken() {
        Result r = handshake(null, null);
        assertThat(r.accepted).isFalse();
        assertThat(r.status).isEqualTo(HttpStatus.UNAUTHORIZED.value());
        assertThat(r.wwwAuthenticate).isEqualTo("Bearer");
        assertThat(r.contentType).startsWith(MediaType.APPLICATION_JSON_VALUE);
        assertThat(r.body).contains("\"message\":\"Missing authentication token\"", "\"status\":401");
    }

    /** Verifies tokens signed with an untrusted key fail with 401 without leaking decoder internals. */
    @Test
    void rejectsTokenSignedWithAnotherKey() {
        String forged = new JwtService(NimbusJwtEncoder.withSecretKey(OTHER_KEY).build(), 60)
                .generateToken("u-admin-1", Role.ADMIN);
        Result r = handshake("token=" + forged, null);
        assertThat(r.accepted).isFalse();
        assertThat(r.status).isEqualTo(401);
        assertThat(r.wwwAuthenticate).isEqualTo("Bearer error=\"invalid_token\"");
        assertThat(r.body).contains("\"message\":\"Invalid or expired token\"", "\"status\":401");
        assertThat(r.body).doesNotContain("Nimbus", "Signed JWT rejected");
    }

    /** Verifies expired JWTs are rejected with HTTP 401 {@code invalid_token}. */
    @Test
    void rejectsExpiredToken() {
        Instant past = Instant.now().minus(2, ChronoUnit.HOURS);
        JwtClaimsSet claims = JwtClaimsSet.builder().subject("u-op-1").claim("role", "OPERATOR")
                .issuedAt(past).expiresAt(past.plus(30, ChronoUnit.MINUTES)).build();
        String expired = NimbusJwtEncoder.withSecretKey(KEY).build()
                .encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
        Result r = handshake("token=" + expired, null);
        assertThat(r.accepted).isFalse();
        assertThat(r.status).isEqualTo(401);
        assertThat(r.wwwAuthenticate).isEqualTo("Bearer error=\"invalid_token\"");
        assertThat(r.body).contains("\"message\":\"Invalid or expired token\"", "\"status\":401");
    }

    /** Verifies validly signed tokens carrying an unrecognized role claim fail with HTTP 403. */
    @Test
    void rejectsTokenWithUnknownRole() {
        JwtClaimsSet claims = JwtClaimsSet.builder().subject("x").claim("role", "ROOT")
                .issuedAt(Instant.now()).expiresAt(Instant.now().plusSeconds(600)).build();
        String token = NimbusJwtEncoder.withSecretKey(KEY).build()
                .encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
        Result r = handshake("token=" + token, null);
        assertThat(r.accepted).isFalse();
        assertThat(r.status).isEqualTo(403);
        assertThat(r.wwwAuthenticate).isEqualTo("Bearer error=\"insufficient_scope\"");
        assertThat(r.body).contains("\"message\":\"Insufficient permissions\"", "\"status\":403");
    }

    /** Verifies syntactically invalid token strings fail with HTTP 401 {@code invalid_token}. */
    @Test
    void rejectsGarbage() {
        Result r = handshake("token=not-a-jwt", null);
        assertThat(r.status).isEqualTo(401);
        assertThat(r.wwwAuthenticate).isEqualTo("Bearer error=\"invalid_token\"");
        assertThat(r.body).contains("\"message\":\"Invalid or expired token\"");
    }

    /**
     * Simulates an HTTP-to-WebSocket handshake against {@link JwtHandshakeInterceptor#beforeHandshake}
     * using mock servlet request/response objects and captures the outcome in a {@link Result}.
     */
    private Result handshake(String query, String authHeader) {
        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/ws");
        if (query != null) {
            req.setQueryString(query);
        }
        if (authHeader != null) {
            req.addHeader("Authorization", authHeader);
        }
        MockHttpServletResponse res = new MockHttpServletResponse();
        Map<String, Object> attrs = new HashMap<>();
        boolean ok = interceptor.beforeHandshake(new ServletServerHttpRequest(req),
                new ServletServerHttpResponse(res), null, attrs);
        try {
            return new Result(ok, res.getStatus(), res.getHeader(HttpHeaders.WWW_AUTHENTICATE),
                    res.getContentType(), res.getContentAsString(), attrs);
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }

    /** Captures the handshake acceptance flag, HTTP response metadata/body, and populated session attributes. */
    private record Result(boolean accepted, int status, String wwwAuthenticate,
                          String contentType, String body, Map<String, Object> attrs) { }
}
