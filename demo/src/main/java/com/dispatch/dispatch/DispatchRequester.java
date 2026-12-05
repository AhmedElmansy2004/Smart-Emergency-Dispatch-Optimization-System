package com.dispatch.dispatch;

import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@Slf4j
@Component
@RequiredArgsConstructor
public class DispatchRequester {
    private final DispatchService dispatchService;

    private final ExecutorService executorService = Executors.newSingleThreadExecutor();

    public void requestDispatch() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    runDispatch();
                }
            });
        } else {
            runDispatch();
        }
    }

    private void runDispatch() {
        executorService.submit(() -> {
            try {
                dispatchService.assignAll();
            } catch(Exception e) {
                log.warn("Dispatch run failed, will retry on next sweep", e);
            }
        });
    }

    @PreDestroy
    public void shutdown() {
        executorService.shutdown();
    }
}
