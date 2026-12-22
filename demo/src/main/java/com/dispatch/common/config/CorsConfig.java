package com.dispatch.common.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

/**
 * Cross-Origin Resource Sharing (CORS) configuration for REST endpoints.
 * <p>
 * Workflow role: allows browser clients (such as the Admin Map frontend) to call the REST API
 * using {@code Authorization: Bearer} headers (no cookies, so {@code allowCredentials=false}).
 * Shares the same {@code app.cors.allowed-origins} property used for {@code /ws} handshake origin
 * validation in {@code WebSocketConfig}.
 */
@Configuration
public class CorsConfig {
    /**
     * Registers a global {@link CorsConfigurationSource} applied by Spring Security's CORS filter.
     * Workflow role: whitelists configured origin patterns, standard REST methods, and auth/JSON headers.
     */
    @Bean
    public CorsConfigurationSource corsConfigurationSource(
            @Value("${app.cors.allowed-origins}") List<String> allowedOrigins) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOriginPatterns(allowedOrigins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        config.setAllowCredentials(false);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
