package com.dispatch.realtime;

import jakarta.servlet.ServletContext;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;
import org.springframework.web.socket.server.standard.ServletServerContainerFactoryBean;

/**
 * Configures the raw JSON WebSocket endpoint on {@code /ws} (no STOMP, no SockJS)
 * and tunes the underlying Tomcat (JSR-356) WebSocket container.
 * <p>
 * Workflow role: wires {@link RealtimeWebSocketHandler}, {@link JwtHandshakeInterceptor},
 * and CORS origin checks together so clients can upgrade to live real-time connections.
 */
@Configuration
@EnableWebSocket
@RequiredArgsConstructor
public class WebSocketConfig implements WebSocketConfigurer {
    private final RealtimeWebSocketHandler handler;
    private final JwtHandshakeInterceptor jwtHandshakeInterceptor;

    @Value("${app.cors.allowed-origins}")
    private String[] allowedOrigins;

    /**
     * Registers {@link RealtimeWebSocketHandler} at {@code /ws} with JWT handshake
     * authentication and configured allowed origin patterns.
     * Workflow role: exposes the single WebSocket entrypoint for admins, operators, and citizens.
     */
    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(handler, "/ws")
                .addInterceptors(jwtHandshakeInterceptor)
                // Browsers send Origin and get checked; native/mobile/load-test clients send none and pass.
                .setAllowedOriginPatterns(allowedOrigins);
    }

    /**
     * Configures Tomcat (JSR-356) WebSocket container buffer sizes and timeout limits.
     * Workflow role: bounds memory per connection and provides a container-level idle backstop
     * behind the application-level {@link WebSocketHeartbeat}.
     */
    @Bean
    public ServletServerContainerFactoryBean createWebSocketContainer(
            @Value("${app.ws.max-text-message-bytes:16384}") int maxTextBytes,
            @Value("${app.ws.max-idle-ms:120000}") long maxIdleMs,
            @Value("${app.ws.async-send-timeout-ms:10000}") long asyncSendTimeoutMs) {
        ServletServerContainerFactoryBean container = new LenientServerContainerFactoryBean();
        container.setMaxTextMessageBufferSize(maxTextBytes); // clients only send small pings/locations
        container.setMaxBinaryMessageBufferSize(1024);       // binary frames are not part of the protocol
        container.setMaxSessionIdleTimeout(maxIdleMs);       // backstop; app-level heartbeat is primary
        container.setAsyncSendTimeout(asyncSendTimeoutMs);
        return container;
    }

    /**
     * Subclass of {@link ServletServerContainerFactoryBean} that skips JSR-356 initialization
     * when no real WebSocket container is present (e.g., MockMvc / MOCK {@code @SpringBootTest}).
     * Workflow role: allows non-server Spring test slices to load {@link WebSocketConfig} without failing.
     */
    static class LenientServerContainerFactoryBean extends ServletServerContainerFactoryBean {
        private ServletContext servletContext;

        /** Captures the {@link ServletContext} so {@link #afterPropertiesSet()} can check for a real container. */
        @Override
        public void setServletContext(ServletContext servletContext) {
            this.servletContext = servletContext;
            super.setServletContext(servletContext);
        }

        /** Delegates to Spring's container setup only when a JSR-356 {@code ServerContainer} is available. */
        @Override
        public void afterPropertiesSet() {
            if (servletContext != null
                    && servletContext.getAttribute("jakarta.websocket.server.ServerContainer") != null) {
                super.afterPropertiesSet();
            }
        }
    }
}
