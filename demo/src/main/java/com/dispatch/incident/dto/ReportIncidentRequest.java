package com.dispatch.incident.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record ReportIncidentRequest(
        @Schema(example = "31.2156")
        @NotNull
        @DecimalMin("-90")
        @DecimalMax("90")
        BigDecimal latitude,

        @Schema(example = "29.9553")
        @NotNull @DecimalMin("-180")
        @DecimalMax("180")
        BigDecimal longitude,

        @Schema(example = "4")
        @NotNull
        @Min(1)
        @Max(5)
        Integer severity,

        @Schema(example = "Car accident on the corniche")
        @NotBlank
        @Size(max = 500)
        String description
) {

}