/**
 * Mirrors the Spring Boot DTOs in demo/src/main/java/com/dispatch/.
 * Timestamps are ISO-8601 strings in UTC. Coordinates are plain numbers (BigDecimal on the server).
 */

export type Role = 'CITIZEN' | 'OPERATOR' | 'ADMIN';

/** auth/dto/AuthResponse */
export interface AuthResponse {
  token: string;
  userId: string;
  name: string;
  role: Role;
}

/** auth/dto/LoginRequest */
export interface LoginRequest {
  email: string;
  password: string;
}

/** auth/dto/SignupRequest. Password is 8–72 characters; ADMIN is rejected by the server. */
export interface SignupRequest {
  name: string;
  email: string;
  password: string;
  role: Role;
}

export type IncidentStatus = 'PENDING' | 'ASSIGNED' | 'ARRIVED' | 'RESOLVED';

export type Severity = 1 | 2 | 3 | 4 | 5;

/** incident/dto/IncidentResponse */
export interface Incident {
  incidentId: string;
  citizenId: string;
  operatorId: string | null;
  /** The assigned operator's name; null while PENDING. */
  operatorName: string | null;
  latitude: number;
  longitude: number;
  severity: Severity;
  /** At most 500 characters. */
  description: string;
  status: IncidentStatus;
  reportedAt: string;
  assignedAt: string | null;
  arrivedAt: string | null;
  resolvedAt: string | null;
}

/** incident/dto/ReportIncidentRequest */
export interface ReportIncidentRequest {
  latitude: number;
  longitude: number;
  severity: Severity;
  description: string;
}

export type OperatorStatus = 'OFF_DUTY' | 'AVAILABLE' | 'BUSY';

/** operator/dto/OperatorResponse. operatorId is the operator's userId. */
export interface Operator {
  operatorId: string;
  status: OperatorStatus;
  latitude: number | null;
  longitude: number | null;
}

export interface LatLng {
  latitude: number;
  longitude: number;
}

/** common/exception/ErrorResponse, thrown by every api.ts function on failure. */
export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}
