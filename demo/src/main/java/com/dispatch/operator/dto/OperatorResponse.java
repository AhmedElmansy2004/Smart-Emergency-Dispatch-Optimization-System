package com.dispatch.operator.dto;

import com.dispatch.operator.Operator;
import com.dispatch.operator.OperatorStatus;

import java.math.BigDecimal;

public record OperatorResponse(
        String operatorId,
        OperatorStatus status,
        BigDecimal latitude,
        BigDecimal longitude
) {
    public static OperatorResponse from(Operator operator) {
        return new OperatorResponse(
                operator.operatorId(),
                operator.status(),
                operator.currLocationLatitude(),
                operator.currLocationLongitude()
        );
    }
}