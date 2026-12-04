package com.dispatch.auth.service;

import com.dispatch.auth.Role;
import com.dispatch.auth.User;
import com.dispatch.auth.UserRepository;
import com.dispatch.auth.dto.AuthResponse;
import com.dispatch.auth.dto.LoginRequest;
import com.dispatch.auth.dto.SignupRequest;
import com.dispatch.common.exception.BadRequestException;
import com.dispatch.common.exception.ConflictException;
import com.dispatch.operator.Operator;
import com.dispatch.operator.OperatorRepository;
import com.dispatch.operator.OperatorStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthService {
    private final PasswordEncoder passwordEncoder;
    private final UserRepository userRepository;
    private final OperatorRepository operatorRepository;
    private final JwtService jwtService;

    @Transactional
    public AuthResponse signup(SignupRequest request) {
        if(request.role() == Role.ADMIN) {
            throw new BadRequestException("Admin accounts cannot be created through signup");
        }

        User user = new User(
                UUID.randomUUID().toString(),
                request.name().trim(),
                request.email().toLowerCase().trim(),
                passwordEncoder.encode(request.password()),
                request.role()
        );

        try {
            userRepository.insert(user);
        } catch (DuplicateKeyException e) {
            throw new ConflictException("Email already exists");
        }

        if(user.role() == Role.OPERATOR) {
            operatorRepository.insert(new Operator(user.userId(), OperatorStatus.OFF_DUTY, null, null));
        }
        return toResponse(user);
    }

    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByEmail(request.email().toLowerCase().trim())
                .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.password(), user.passwordHash())) {
            throw new BadCredentialsException("Invalid email or password");
        }

        return toResponse(user);
    }

    private AuthResponse toResponse(User user) {
        return new AuthResponse(jwtService.generateToken(user.userId(), user.role()),
                user.userId(), user.name(), user.role());
    }
}
