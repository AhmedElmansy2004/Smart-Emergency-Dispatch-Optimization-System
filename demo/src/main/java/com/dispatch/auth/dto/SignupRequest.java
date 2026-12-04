package com.dispatch.auth.dto;

import com.dispatch.auth.Role;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record SignupRequest(
        @Schema(example = "Sara Ahmed")
        @NotBlank @Size(max = 100)
        String name,

        @Schema(example = "sara@example.com")
        @NotBlank @Email @Size(max = 255)
        String email,

        @Schema(example = "Secret123!")
        @NotBlank @Size(min = 8, max = 72)
        String password,

        @Schema(example = "CITIZEN", allowableValues = {"CITIZEN", "OPERATOR"})
        @NotNull
        Role role
) {
}
