package com.dispatch.operator;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.Optional;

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

    public Optional<Operator> findById(String id) {
        return jdbc.sql("""
                        SELECT operator_id, status, curr_location_latitude, curr_location_longitude
                        FROM operator
                        WHERE operator_id = :id
                        """)
                .param("id", id)
                .query(Operator.class)
                .optional();
    }

    public int goOnDuty(String operatorId, BigDecimal lat, BigDecimal lng) {
        return jdbc.sql("""
                        UPDATE operator
                        SET status = 'AVAILABLE',
                            curr_location_latitude = :lat,
                            curr_location_longitude = :lng
                        WHERE operator_id = :id AND status = 'OFF_DUTY'
                        """)
                .param("id", operatorId)
                .param("lat", lat)
                .param("lng", lng)
                .update();
    }

    public int goOffDuty(String operatorId) {
        return jdbc.sql("""
                        UPDATE operator
                        SET status = 'OFF_DUTY'
                        WHERE operator_id = :id AND status = 'AVAILABLE'
                        """)
                .param("id", operatorId)
                .update();
    }

    public int updateLocation(String operatorId, BigDecimal lat, BigDecimal lng) {
        return jdbc.sql("""
                        UPDATE operator
                        SET curr_location_latitude = :lat, curr_location_longitude = :lng
                        WHERE operator_id = :id AND status <> 'OFF_DUTY'
                        """)
                .param("id", operatorId)
                .param("lat", lat)
                .param("lng", lng)
                .update();
    }

    // when incident resolved
    public int setAvailable(String operatorId) {
        return jdbc.sql("""
                    UPDATE operator
                    SET status = 'AVAILABLE'
                    WHERE operator_id = :id AND status = 'BUSY'
                    """)
                .param("id", operatorId)
                .update();
    }
}
