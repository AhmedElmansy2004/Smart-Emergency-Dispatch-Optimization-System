package com.dispatch.auth.dto;

import com.dispatch.auth.Role;

public record AuthResponse(
        String token,
        String userId,
        String name,
        Role role
) {
}
