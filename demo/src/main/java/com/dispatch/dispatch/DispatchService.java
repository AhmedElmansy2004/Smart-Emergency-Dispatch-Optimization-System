package com.dispatch.dispatch;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class DispatchService {
    private final JdbcClient jdbc;

    public int assignAll() {
        int cnt = 0;
        while (true) {
            AssignmentResult result = jdbc.sql("CALL assign_next_incident()")
                    .query(AssignmentResult.class)
                    .single();

            if (!result.assigned()) {
                return cnt;
            }
            cnt++;
        }
    }
}
