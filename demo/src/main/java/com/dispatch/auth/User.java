package com.dispatch.auth;

public record User(
        String userId,
        String name,
        String email,
        String passwordHash,
        Role role
) {
}
