package com.dispatch.common.config;

import jakarta.servlet.DispatcherType;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;

/**
 * Central Spring Security configuration enforcing stateless JWT authentication and role-based access control.
 * <p>
 * Workflow role: secures every HTTP endpoint by role ({@code ADMIN}, {@code CITIZEN}, {@code OPERATOR}),
 * enables CORS via {@link CorsConfig}, and permits {@code /ws} through the HTTP filter chain so
 * {@code JwtHandshakeInterceptor} can validate JWTs arriving via header or {@code ?token=} query param.
 */
@Configuration
public class SecurityConfig {
    /**
     * Configures the HTTP {@link SecurityFilterChain} with stateless sessions, CORS, route authorization,
     * and OAuth2 Resource Server JWT decoding.
     * Workflow role: gates REST API routes by role while allowing public auth, Swagger docs, and {@code /ws}
     * handshake upgrades.
     */
    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .cors(Customizer.withDefaults()) // uses CorsConfig#corsConfigurationSource
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers("/api/auth/**",
                                "/swagger-ui/**", "/swagger-ui.html", "/v3/api-docs/**").permitAll()
                        // Upgrade is authenticated by JwtHandshakeInterceptor (token may arrive as ?token=)
                        .requestMatchers("/ws").permitAll()
                        .requestMatchers("/api/admin/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/incidents").hasRole("CITIZEN")
                        .requestMatchers(HttpMethod.GET,  "/api/incidents/mine").hasRole("CITIZEN")
                        .requestMatchers(HttpMethod.POST, "/api/incidents/*/arrive", "/api/incidents/*/resolve").hasRole("OPERATOR")
                        .requestMatchers("/api/operators/**").hasRole("OPERATOR")
                        .anyRequest().authenticated()
                )
                .oauth2ResourceServer(oauth -> oauth
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter()))
                );

        return http.build();
    }

    /**
     * Maps the JWT {@code role} claim into Spring Security {@code ROLE_*} granted authorities.
     * Workflow role: connects tokens issued by {@code JwtService} to {@code hasRole(...)} rules in {@link #filterChain}.
     */
    @Bean
    public JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtGrantedAuthoritiesConverter authorities = new JwtGrantedAuthoritiesConverter();
        authorities.setAuthoritiesClaimName("role");
        authorities.setAuthorityPrefix("ROLE_");

        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(authorities);
        return converter;
    }


    /**
     * Provides the BCrypt {@link PasswordEncoder} bean.
     * Workflow role: hashes user passwords on registration and verifies credentials during login.
     */
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
