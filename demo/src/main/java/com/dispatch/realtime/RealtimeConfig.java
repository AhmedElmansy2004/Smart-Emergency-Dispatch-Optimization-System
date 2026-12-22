package com.dispatch.realtime;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.concurrent.ThreadPoolExecutor;

/**
 * Spring configuration for the asynchronous real-time WebSocket execution infrastructure.
 * <p>
 * Workflow role: defines the dedicated bounded thread pool ({@value #REALTIME_EXECUTOR})
 * shared by {@link RealtimePublisher} and {@link WebSocketHeartbeat} so network I/O on
 * WebSocket sockets is isolated from Tomcat HTTP request threads, the dispatch loop, and
 * Spring's shared scheduler thread.
 */
@Configuration
public class RealtimeConfig {
    public static final String REALTIME_EXECUTOR = "realtimeExecutor";

    /**
     * Fan-out pool for WebSocket pushes. Keeps Tomcat request threads and the dispatch thread
     * from ever blocking on a slow socket. Bounded queue; overflow is rejected and logged
     * (clients resync via REST), never run on the caller thread.
     */
    @Bean(name = REALTIME_EXECUTOR)
    public ThreadPoolTaskExecutor realtimeExecutor(
            @Value("${app.ws.push-threads:4}") int threads,
            @Value("${app.ws.push-queue-capacity:10000}") int queueCapacity) {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setThreadNamePrefix("ws-push-");
        executor.setCorePoolSize(threads);
        executor.setMaxPoolSize(threads);
        executor.setQueueCapacity(queueCapacity);
        executor.setRejectedExecutionHandler(new ThreadPoolExecutor.AbortPolicy());
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(5);
        executor.initialize();
        return executor;
    }
}
