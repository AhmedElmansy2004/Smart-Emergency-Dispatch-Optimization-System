package com.dispatch.realtime;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.concurrent.Executor;

/**
 * Scheduled maintenance job that keeps live WebSocket connections healthy and reaps dead ones.
 * <p>
 * Workflow role: periodically dispatches {@link SessionRegistry#heartbeat(long)} onto the
 * bounded {@link RealtimeConfig#REALTIME_EXECUTOR} pool (off Spring's shared scheduler thread)
 * to send protocol pings, close sessions with expired JWTs, and evict half-open/stale sockets.
 */
@Slf4j
@Component
public class WebSocketHeartbeat {
    private final SessionRegistry registry;
    private final Executor executor;
    private final long staleAfterMs;

    /**
     * Constructs the heartbeat scheduler with the session registry, push executor, and stale threshold.
     */
    public WebSocketHeartbeat(SessionRegistry registry,
                              @Qualifier(RealtimeConfig.REALTIME_EXECUTOR) Executor executor,
                              @Value("${app.ws.stale-after-ms:75000}") long staleAfterMs) {
        this.registry = registry;
        this.executor = executor;
        this.staleAfterMs = staleAfterMs;
    }

    /**
     * Triggered on a fixed delay to enqueue a heartbeat sweep across all registered sessions.
     * Workflow role: executes {@link SessionRegistry#heartbeat(long)} asynchronously and logs
     * current session counts; safely skips a beat if the push queue is saturated.
     */
    @Scheduled(fixedDelayString = "${app.ws.heartbeat-ms:25000}")
    public void beat() {
        try {
            executor.execute(() -> {
                registry.heartbeat(staleAfterMs);
                log.debug("WS sessions: total={} operators={} citizens={} admins={}",
                        registry.totalCount(), registry.operatorCount(),
                        registry.citizenCount(), registry.adminCount());
            });
        } catch (TaskRejectedException e) {
            log.warn("Skipped WebSocket heartbeat: push queue full");
        }
    }
}
