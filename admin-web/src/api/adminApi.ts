import type {
  AdminSnapshot,
  AdminStats,
  BackendAdminStatsResponse,
  IncidentResponse,
  OperatorResponse
} from '../types/dispatch';
import { ApiError, apiRequest } from './httpClient';

/**
 * Maps backend GET /api/admin/stats (nested AdminStats.java record) into the flat UI AdminStats shape.
 * Safely handles null SQL aggregates on a fresh/empty database.
 */
export function mapBackendAdminStats(
  raw: BackendAdminStatsResponse,
  incidents: IncidentResponse[] = []
): AdminStats {
  const rt = raw.responseTimes;
  const fl = raw.fleet;

  const avgResponseSec = Math.round(rt?.avgResponseSec ?? rt?.avgDispatchSec ?? 0);
  const minResponseSec = Math.round(rt?.minResponseSec ?? rt?.minDispatchSec ?? 0);
  const maxResponseSec = Math.round(rt?.maxResponseSec ?? rt?.maxDispatchSec ?? 0);

  const buckets = raw.incidentsPerHour ?? [];
  const latestBucket = buckets.length > 0 ? buckets[buckets.length - 1] : null;
  const prevBucket = buckets.length > 1 ? buckets[buckets.length - 2] : null;
  const incidentsPerHour = latestBucket?.reportedCount ?? 0;
  const resolvedLastHour = latestBucket?.resolvedCount ?? 0;

  let incidentsPerHourDelta = `${raw.windowHours}h SQL window`;
  if (latestBucket && prevBucket) {
    const diff = latestBucket.reportedCount - prevBucket.reportedCount;
    incidentsPerHourDelta = `${diff >= 0 ? '+' : ''}${diff} vs prior hr`;
  }

  const totalUnits = fl?.totalUnits ?? raw.unitUtilization?.length ?? 0;
  const availableUnits = fl?.availableUnits ?? 0;
  const busyUnits = fl?.busyUnits ?? 0;
  const offDutyUnits = fl?.offDutyUnits ?? Math.max(0, totalUnits - availableUnits - busyUnits);

  // Aggregate utilization from SQL view v_unit_utilization (busy_sec / on_duty_sec), falling back to live fleet ratio
  const utilRows = raw.unitUtilization ?? [];
  const totalBusySec = utilRows.reduce((sum, u) => sum + (u.busySec || 0), 0);
  const totalOnDutySec = utilRows.reduce((sum, u) => sum + (u.onDutySec || 0), 0);
  let unitUtilizationPct = 0;
  if (totalOnDutySec > 0) {
    unitUtilizationPct = Number(((totalBusySec / totalOnDutySec) * 100).toFixed(1));
  } else if (availableUnits + busyUnits > 0) {
    unitUtilizationPct = Number(((busyUnits / (availableUnits + busyUnits)) * 100).toFixed(1));
  }

  const activeList = incidents.filter((i) => i.status !== 'RESOLVED');

  return {
    avgResponseSec,
    minResponseSec,
    maxResponseSec,
    incidentsPerHour,
    incidentsPerHourDelta,
    unitUtilizationPct,
    availableUnits,
    busyUnits,
    offDutyUnits,
    totalUnits,
    activeIncidents: activeList.length,
    pendingIncidents: activeList.filter((i) => i.status === 'PENDING').length,
    assignedIncidents: activeList.filter((i) => i.status === 'ASSIGNED').length,
    arrivedIncidents: activeList.filter((i) => i.status === 'ARRIVED').length,
    resolvedLastHour,
    highSeverityCount: activeList.filter((i) => i.severity >= 4).length,
    liveConnections: raw.liveConnections ?? undefined
  };
}

export function fetchBackendAdminStats(hours = 24): Promise<BackendAdminStatsResponse> {
  return apiRequest<BackendAdminStatsResponse>(`/api/admin/stats?hours=${hours}`);
}

export async function fetchAdminStats(hours = 24, incidents: IncidentResponse[] = []): Promise<AdminStats> {
  const raw = await fetchBackendAdminStats(hours);
  return mapBackendAdminStats(raw, incidents);
}

/** Optional initial-load endpoint — returns [] gracefully if not yet exposed on AdminController (404). */
export async function fetchAdminIncidents(): Promise<IncidentResponse[]> {
  try {
    return await apiRequest<IncidentResponse[]>('/api/admin/incidents');
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 405)) {
      return [];
    }
    throw err;
  }
}

/** Optional initial-load endpoint — returns [] gracefully if not yet exposed on AdminController (404). */
export async function fetchAdminOperators(): Promise<OperatorResponse[]> {
  try {
    return await apiRequest<OperatorResponse[]>('/api/admin/operators');
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 405)) {
      return [];
    }
    throw err;
  }
}

export async function fetchAdminSnapshot(hours = 24): Promise<AdminSnapshot> {
  const [rawStats, incidents, operators] = await Promise.all([
    fetchBackendAdminStats(hours),
    fetchAdminIncidents(),
    fetchAdminOperators()
  ]);

  // Enrich operator callsigns with names from SQL view v_unit_utilization when present
  const nameByOpId = new Map((rawStats.unitUtilization ?? []).map((u) => [u.operatorId, u.name]));
  const enrichedOperators = operators.map((op) => ({
    ...op,
    callsign: op.callsign ?? nameByOpId.get(op.operatorId) ?? op.operatorId
  }));

  return {
    stats: mapBackendAdminStats(rawStats, incidents),
    incidents,
    operators: enrichedOperators,
    syncedAt: rawStats.generatedAt || new Date().toISOString()
  };
}
