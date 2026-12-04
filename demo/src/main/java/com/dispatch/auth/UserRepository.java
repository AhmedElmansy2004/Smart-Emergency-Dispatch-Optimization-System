package com.dispatch.auth;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
@RequiredArgsConstructor
public class UserRepository {
    private final JdbcClient jdbc;

    public boolean existsByEmail(String email) {
        return jdbc.sql("SELECT EXISTS (SELECT 1 FROM users WHERE email = :email)")
                .param("email", email)
                .query(Boolean.class)
                .single();
    }

    public Optional<User> findByEmail(String email) {
        return jdbc.sql("""
                        SELECT user_id, name, email, password AS password_hash, role 
                        FROM users 
                        WHERE email = :email
                        """)
                .param("email", email)
                .query(User.class)
                .optional();
    }

    public void insert(User user) {
        jdbc.sql("INSERT INTO users (user_id, name, email, password, role) VALUES (:userId, :name, :email, :password, :role) ")
                .param("userId", user.userId())
                .param("name", user.name())
                .param("email", user.email())
                .param("password", user.passwordHash())
                .param("role", user.role().name())
                .update();
    }
}
