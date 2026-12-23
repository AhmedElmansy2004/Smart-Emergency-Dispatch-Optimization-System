export type IncidentStatus = 'PENDING' | 'ASSIGNED' | 'ARRIVED' | 'RESOLVED';
export type OperatorStatus = 'OFF_DUTY' | 'AVAILABLE' | 'BUSY';
export type SeverityLevel = 1 | 2 | 3 | 4 | 5;
export type SimulationProfile = 'baseline' | 'stress';

/** Mirrors demo/src/main/java/com/dispatch/incident/dto/IncidentResponse.java */
export interface IncidentResponse {
  incidentId: string;
  citizenId: string;
  operatorId: string | null;
  latitude: number;
  longitude: number;
  severity: SeverityLevel;
  description: string;
  status: IncidentStatus;
  reportedAt: string;
  assignedAt: string | null;
  arrivedAt: string | null;
  resolvedAt: string | null;
  /** Optional display metadata populated by admin snapshot or mock */
  district?: string;
  etaSeconds?: number;
}

/** Mirrors demo/src/main/java/com/dispatch/operator/dto/OperatorResponse.java */
export interface OperatorResponse {
  operatorId: string;
  status: OperatorStatus;
  latitude: number;
  longitude: number;
  /** Optional display metadata */
  callsign?: string;
  assignedIncidentId?: string | null;
}

/** Exact nested DTO returned by backend GET /api/admin/stats (AdminStats.java) */
export interface BackendAdminStatsResponse {
  generatedAt: string;
  windowHours: number;
  responseTimes: {
    arrivedCount: number | null;
    avgResponseSec: number | null;
    minResponseSec: number | null;
    maxResponseSec: number | null;
    assignedCount: number | null;
    avgDispatchSec: number | null;
    minDispatchSec: number | null;
    maxDispatchSec: number | null;
  } | null;
  fleet: {
    totalUnits: number | null;
    availableUnits: number | null;
    busyUnits: number | null;
    offDutyUnits: number | null;
  } | null;
  incidentsPerHour: Array<{
    hourBucket: string;
    reportedCount: number;
    resolvedCount: number;
  }>;
  unitUtilization: Array<{
    operatorId: string;
    name: string;
    currentStatus: OperatorStatus;
    busySec: number;
    onDutySec: number;
    utilization: number;
  }>;
  liveConnections: {
    total: number;
    operators: number;
    citizens: number;
    admins: number;
  } | null;
}

/** Exact DTO returned by backend GET /api/admin/live (LiveMapSnapshot.java) */
export interface BackendLiveMapSnapshot {
  generatedAt: string;
  activeOperators: Array<{
    operatorId: string;
    name: string;
    status: OperatorStatus;
    latitude: number | null;
    longitude: number | null;
    activeIncidentId: string | null;
    lastLocationAt: string | null;
  }>;
  openIncidents: Array<{
    incidentId: string;
    status: IncidentStatus;
    severity: number;
    description: string;
    latitude: number;
    longitude: number;
    assignedOperatorId: string | null;
    reportedAt: string;
    assignedAt: string | null;
    arrivedAt: string | null;
  }>;
}

/** Normalized KPI view model consumed by the Admin Web UI */
export interface AdminStats {
  avgResponseSec: number;
  minResponseSec: number;
  maxResponseSec: number;
  incidentsPerHour: number;
  incidentsPerHourDelta: string;
  unitUtilizationPct: number;
  availableUnits: number;
  busyUnits: number;
  offDutyUnits: number;
  totalUnits: number;
  activeIncidents: number;
  pendingIncidents: number;
  assignedIncidents: number;
  arrivedIncidents: number;
  resolvedLastHour: number;
  highSeverityCount: number;
  liveConnections?: {
    total: number;
    operators: number;
    citizens: number;
    admins: number;
  };
}

/** Exact raw-JSON WebSocket envelope from backend /ws (RealtimeEnvelope.java) */
export type RealtimeEventType =
  | 'incident_created'
  | 'incident_assigned'
  | 'incident_updated'
  | 'unit_location'
  | 'ping'
  | 'pong'
  | 'error';

export interface RealtimeEnvelope<T = unknown> {
  event: RealtimeEventType;
  timestamp: string;
  data: T;
}

export interface WsConnectionState {
  connected: boolean;
  reconnectingInSec: number | null;
  lastSyncIso: string;
  latencySec: number;
}

export interface AdminSnapshot {
  stats: AdminStats;
  incidents: IncidentResponse[];
  operators: OperatorResponse[];
  syncedAt: string;
}

/** Exact MySQL aging priority: severity weight + waiting_min * 0.5 */
export function computeAgingPriority(
  severity: SeverityLevel,
  reportedAtIso: string,
  nowMs: number = Date.now()
): { priority: number; waitMinutes: number; waitSeconds: number; agingBonus: number } {
  const elapsedSec = Math.max(0, Math.floor((nowMs - new Date(reportedAtIso).getTime()) / 1000));
  const waitMinutes = elapsedSec / 60;
  const agingBonus = Number((waitMinutes * 0.5).toFixed(2));
  const priority = Number((severity + agingBonus).toFixed(2));
  return { priority, waitMinutes, waitSeconds: elapsedSec, agingBonus };
}

export function formatDurationMmSs(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatCompactDuration(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  if (m === 0) return `${s}s`;
  return `${m}m${String(s).padStart(2, '0')}s`;
}

export function formatWaitClock(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

export function formatClockTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-GB', { hour12: false });
}
