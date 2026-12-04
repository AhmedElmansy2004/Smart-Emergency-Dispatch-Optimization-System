package com.dispatch.operator;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class OperatorRepository {
    private final JdbcClient jdbc;

    public void insert(Operator operator) {
        jdbc.sql("INSERT INTO operator (operator_id, status) VALUES (:operatorId, :status)")
                .param("operatorId", operator.operatorId())
                .param("status", operator.status().name())
                .update();
    }
}
