package com.dispatch.dispatch;

public record AssignmentResult(String incidentId, String operatorId) {
    public boolean assigned() {
        return incidentId != null && operatorId != null;
    }
}
