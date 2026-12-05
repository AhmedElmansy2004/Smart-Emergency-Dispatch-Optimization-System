package com.dispatch.auth.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record LoginRequest(
        @Schema(example = "sara@example.com")
        @NotBlank
        @Email
        String email,

        @Schema(example = "Secret123!")
        @NotBlank
        String password
) {
}
