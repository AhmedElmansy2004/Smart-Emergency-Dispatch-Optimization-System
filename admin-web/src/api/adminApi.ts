import type { AdminSnapshot, AdminStats, IncidentResponse, OperatorResponse } from '../types/dispatch';
import { apiRequest } from './httpClient';

/**
 * Planned Spring Boot Admin REST endpoints (wired and typed for immediate drop-in once backend is implemented):
 *  - GET /api/admin/stats
 *  - GET /api/admin/incidents
 *  - GET /api/admin/operators
 */
export function fetchAdminStats(): Promise<AdminStats> {
  return apiRequest<AdminStats>('/api/admin/stats');
}

export function fetchAdminIncidents(): Promise<IncidentResponse[]> {
  return apiRequest<IncidentResponse[]>('/api/admin/incidents');
}

export function fetchAdminOperators(): Promise<OperatorResponse[]> {
  return apiRequest<OperatorResponse[]>('/api/admin/operators');
}

export async function fetchAdminSnapshot(): Promise<AdminSnapshot> {
  const [stats, incidents, operators] = await Promise.all([
    fetchAdminStats(),
    fetchAdminIncidents(),
    fetchAdminOperators()
  ]);
  return {
    stats,
    incidents,
    operators,
    syncedAt: new Date().toISOString()
  };
}
