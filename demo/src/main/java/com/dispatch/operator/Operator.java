package com.dispatch.operator;

import java.math.BigDecimal;

public record Operator(
        String operatorId,
        OperatorStatus status,
        BigDecimal currLocationLatitude,
        BigDecimal currLocationLongitude
) {

}