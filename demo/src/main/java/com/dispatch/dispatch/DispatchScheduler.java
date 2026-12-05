package com.dispatch.dispatch;

import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class DispatchScheduler {
    private final DispatchRequester dispatchRequester;

    @Scheduled(fixedDelayString = "${app.dispatch.sweep-ms:10000}")
    public void sweep() {
        dispatchRequester.requestDispatch();
    }
}
