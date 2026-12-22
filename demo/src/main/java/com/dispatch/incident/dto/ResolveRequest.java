package com.dispatch.incident.dto;

/** Optional body of POST /api/incidents/{id}/resolve. A missing body or field means false. */
public record ResolveRequest(Boolean goOffDuty) {
}
