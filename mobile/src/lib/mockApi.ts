/**
 * In-memory stand-in for the Spring Boot backend, used when EXPO_PUBLIC_USE_MOCK=true.
 * The rules and error messages copy the services in demo/, so screens behave the same against both.
 * Screens import `api` from ./api, never this file.
 *
 * Mock accounts (password for all: password123):
 *   citizen@example.com   CITIZEN, has one incident in each status
 *   operator@example.com  OPERATOR, starts off duty
 */
import {
  ApiError,
  type AuthResponse,
  type Incident,
  type IncidentStatus,
  type Operator,
  type ReportIncidentRequest,
  type Role,
  type Severity,
  type SignupRequest,
} from './types';

// ---------------------------------------------------------------------------
// Auth token. The AuthProvider sets this after login, signup or restoring a session.

let authToken: string | null = null;

export function setMockToken(token: string | null) {
  authToken = token;
}

// ---------------------------------------------------------------------------
// Mock database

interface MockUser {
  userId: string;
  name: string;
  email: string;
  password: string;
  role: Role;
}

const SIDI_GABER = { latitude: 31.2156, longitude: 29.9553 };

const now = Date.now();
const minutesAgo = (m: number) => new Date(now - m * 60_000).toISOString();

const users: MockUser[] = [
  { userId: 'c-1', name: 'Sara Ahmed', email: 'citizen@example.com', password: 'password123', role: 'CITIZEN' },
  { userId: 'c-2', name: 'Mona Adel', email: 'mona@example.com', password: 'password123', role: 'CITIZEN' },
  { userId: 'o-1', name: 'Omar Hassan', email: 'operator@example.com', password: 'password123', role: 'OPERATOR' },
  { userId: 'o-2', name: 'Karim Fathy', email: 'karim@example.com', password: 'password123', role: 'OPERATOR' },
  { userId: 'o-3', name: 'Youssef Nabil', email: 'youssef@example.com', password: 'password123', role: 'OPERATOR' },
];

const operators = new Map<string, Operator>([
  ['o-1', { operatorId: 'o-1', status: 'OFF_DUTY', latitude: null, longitude: null }],
  ['o-2', { operatorId: 'o-2', status: 'BUSY', latitude: 31.2131, longitude: 29.9497 }],
  ['o-3', { operatorId: 'o-3', status: 'BUSY', latitude: 31.2189, longitude: 29.9611 }],
]);

/** Incidents as the database stores them: the operator's name is looked up when one is returned. */
type StoredIncident = Omit<Incident, 'operatorName'>;

const incidents: StoredIncident[] = [
  {
    incidentId: '4f2c8a10-4102-4c1e-9b7a-2d0f6e1a4102',
    citizenId: 'c-1',
    operatorId: null,
    latitude: 31.2171,
    longitude: 29.9524,
    severity: 2,
    description: 'Gas smell from a basement next to the Sidi Gaber station.',
    status: 'PENDING',
    reportedAt: minutesAgo(4),
    assignedAt: null,
    arrivedAt: null,
    resolvedAt: null,
  },
  {
    incidentId: '9a1e3b77-4091-4f6d-8c21-7b5e0c9d4091',
    citizenId: 'c-1',
    operatorId: 'o-2',
    latitude: SIDI_GABER.latitude,
    longitude: SIDI_GABER.longitude,
    severity: 4,
    description: 'Car overturned near the tram stop, one person trapped inside.',
    status: 'ASSIGNED',
    reportedAt: minutesAgo(18),
    assignedAt: minutesAgo(18),
    arrivedAt: null,
    resolvedAt: null,
  },
  {
    incidentId: 'c3d4e5f6-4095-4a2b-9e8d-1f2a3b4c4095',
    citizenId: 'c-1',
    operatorId: 'o-3',
    latitude: 31.2192,
    longitude: 29.9605,
    severity: 3,
    description: 'Smoke coming out of a shop on Abou Qir St, the alarm is going off.',
    status: 'ARRIVED',
    reportedAt: minutesAgo(35),
    assignedAt: minutesAgo(34),
    arrivedAt: minutesAgo(31),
    resolvedAt: null,
  },
  {
    incidentId: '7b8c9d0e-4088-4d3c-8b9a-5e6f7a8b4088',
    citizenId: 'c-1',
    operatorId: 'o-2',
    latitude: 31.2118,
    longitude: 29.9479,
    severity: 3,
    description: 'Fallen sign blocking Port Said St.',
    status: 'RESOLVED',
    reportedAt: minutesAgo(26 * 60),
    assignedAt: minutesAgo(26 * 60 - 1),
    arrivedAt: minutesAgo(26 * 60 - 4),
    resolvedAt: minutesAgo(26 * 60 - 6),
  },
  {
    incidentId: '1a2b3c4d-4061-4e5f-a6b7-c8d9e0f14061',
    citizenId: 'c-1',
    operatorId: 'o-3',
    latitude: 31.2143,
    longitude: 29.9586,
    severity: 1,
    description: 'Traffic light stuck on red at the Sporting junction.',
    status: 'RESOLVED',
    reportedAt: minutesAgo(5 * 24 * 60),
    assignedAt: minutesAgo(5 * 24 * 60 - 2),
    arrivedAt: minutesAgo(5 * 24 * 60 - 7),
    resolvedAt: minutesAgo(5 * 24 * 60 - 9),
  },
];

/** Used by mockAssignIncident() to make up a new incident. */
const MOCK_INCIDENT_TEMPLATES: { severity: Severity; description: string }[] = [
  { severity: 4, description: 'Car overturned near the tram stop, one person trapped inside.' },
  { severity: 5, description: 'Armed robbery in progress at a pharmacy on Syria St.' },
  { severity: 3, description: 'Two cars collided at the Sidi Gaber roundabout, no injuries.' },
  { severity: 2, description: 'Man collapsed on the platform, conscious and breathing.' },
];

// ---------------------------------------------------------------------------
// Helpers

const wait = (ms = 300 + Math.random() * 300) => new Promise((resolve) => setTimeout(resolve, ms));

/** Dev-only: when true every mock call fails the way fetch does with no connection. */
let mockOffline = false;

/** Fake network latency; fails like fetch while the dev "offline" switch is on. */
async function delay(ms?: number) {
  await wait(ms);
  if (mockOffline) throw new TypeError('Network request failed');
}

const nowIso = () => new Date().toISOString();

const tokenFor = (userId: string) => `mock.${userId}`;

/** Same check the backend's JWT filter + role rules do: 401 without a valid token, 403 for the wrong role. */
function currentUser(role?: Role): MockUser {
  const userId = authToken?.startsWith('mock.') ? authToken.slice(5) : null;
  const user = users.find((u) => u.userId === userId);
  if (!user) throw new ApiError('Unauthorized', 401);
  if (role && user.role !== role) throw new ApiError('Forbidden', 403);
  return user;
}

function currentOperator(): Operator {
  const user = currentUser('OPERATOR');
  const operator = operators.get(user.userId);
  if (!operator) throw new ApiError('Operator not found', 404);
  return operator;
}

function authResponse(user: MockUser): AuthResponse {
  return { token: tokenFor(user.userId), userId: user.userId, name: user.name, role: user.role };
}

function checkCoordinates(latitude: unknown, longitude: unknown) {
  const errors: string[] = [];
  if (typeof latitude !== 'number' || latitude < -90 || latitude > 90) errors.push('latitude: must be between -90 and 90');
  if (typeof longitude !== 'number' || longitude < -180 || longitude > 180)
    errors.push('longitude: must be between -180 and 180');
  return errors;
}

function throwIfInvalid(errors: string[]) {
  if (errors.length) throw new ApiError(errors.join('; '), 400);
}

const ACTIVE: IncidentStatus[] = ['ASSIGNED', 'ARRIVED'];

const copy = <T extends object>(value: T): T => ({ ...value });

/** Like the server's LEFT JOIN users: adds the operator's name (null while PENDING). */
const toIncident = (incident: StoredIncident): Incident => ({
  ...incident,
  operatorName: users.find((u) => u.userId === incident.operatorId)?.name ?? null,
});

// ---------------------------------------------------------------------------
// API

export const mockApi = {
  /** POST /api/auth/login */
  async login(email: string, password: string): Promise<AuthResponse> {
    await delay();
    const user = users.find((u) => u.email === email.toLowerCase().trim());
    if (!user || user.password !== password) throw new ApiError('Invalid email or password', 401);
    return authResponse(user);
  },

  /** POST /api/auth/signup */
  async signup(req: SignupRequest): Promise<AuthResponse> {
    await delay();
    const errors: string[] = [];
    if (!req.name?.trim()) errors.push('name: must not be blank');
    else if (req.name.length > 100) errors.push('name: size must be between 0 and 100');
    if (!req.email?.trim()) errors.push('email: must not be blank');
    else if (!/^[^\s@]+@[^\s@]+$/.test(req.email.trim())) errors.push('email: must be a well-formed email address');
    if (!req.password || req.password.length < 8 || req.password.length > 72)
      errors.push('password: size must be between 8 and 72');
    throwIfInvalid(errors);
    if (req.role === 'ADMIN') throw new ApiError('Admin accounts cannot be created through signup', 400);

    const email = req.email.toLowerCase().trim();
    if (users.some((u) => u.email === email)) throw new ApiError('Email already exists', 409);

    const user: MockUser = {
      userId: `u-${Date.now().toString(36)}`,
      name: req.name.trim(),
      email,
      password: req.password,
      role: req.role,
    };
    users.push(user);
    if (user.role === 'OPERATOR') {
      operators.set(user.userId, { operatorId: user.userId, status: 'OFF_DUTY', latitude: null, longitude: null });
    }
    return authResponse(user);
  },

  /** POST /api/incidents (citizen) */
  async reportIncident(req: ReportIncidentRequest): Promise<Incident> {
    await delay();
    const user = currentUser('CITIZEN');
    const errors = checkCoordinates(req.latitude, req.longitude);
    if (!Number.isInteger(req.severity) || req.severity < 1 || req.severity > 5)
      errors.push('severity: must be between 1 and 5');
    if (!req.description?.trim()) errors.push('description: must not be blank');
    else if (req.description.length > 500) errors.push('description: size must be between 0 and 500');
    throwIfInvalid(errors);

    const incident: StoredIncident = {
      incidentId: globalThis.crypto?.randomUUID?.() ?? `inc-${Date.now().toString(36)}`,
      citizenId: user.userId,
      operatorId: null,
      latitude: req.latitude,
      longitude: req.longitude,
      severity: req.severity,
      description: req.description,
      status: 'PENDING',
      reportedAt: nowIso(),
      assignedAt: null,
      arrivedAt: null,
      resolvedAt: null,
    };
    incidents.push(incident);
    return toIncident(incident);
  },

  /** GET /api/incidents/mine (citizen), newest first */
  async getMyIncidents(): Promise<Incident[]> {
    await delay();
    const user = currentUser('CITIZEN');
    return incidents
      .filter((i) => i.citizenId === user.userId)
      .sort((a, b) => b.reportedAt.localeCompare(a.reportedAt))
      .map(toIncident);
  },

  /** GET /api/operators/me */
  async getMe(): Promise<Operator> {
    await delay();
    return copy(currentOperator());
  },

  /** PUT /api/operators/me/duty. Location is required to go on duty; going off duty while BUSY fails. */
  async setDuty(onDuty: boolean, latitude?: number, longitude?: number): Promise<Operator> {
    await delay();
    const operator = currentOperator();
    if (onDuty) {
      if (latitude == null || longitude == null) throw new ApiError('Location is required to go on duty', 400);
      throwIfInvalid(checkCoordinates(latitude, longitude));
      if (operator.status !== 'OFF_DUTY') throw new ApiError('Already on duty', 409);
      Object.assign(operator, { status: 'AVAILABLE', latitude, longitude });
    } else {
      if (operator.status === 'BUSY') throw new ApiError('Cannot go off duty while handling an incident', 409);
      if (operator.status === 'OFF_DUTY') throw new ApiError('Already off duty', 409);
      operator.status = 'OFF_DUTY';
    }
    return copy(operator);
  },

  /** PUT /api/operators/me/location (only while on duty) */
  async updateLocation(latitude: number, longitude: number): Promise<Operator> {
    await delay(150);
    const operator = currentOperator();
    throwIfInvalid(checkCoordinates(latitude, longitude));
    if (operator.status === 'OFF_DUTY') throw new ApiError('Go on duty before updating your location', 409);
    Object.assign(operator, { latitude, longitude });
    return copy(operator);
  },

  /** GET /api/operators/me/assignment. The server answers 204 when there is none; that becomes null. */
  async getAssignment(): Promise<Incident | null> {
    await delay(200);
    const operator = currentOperator();
    const active = incidents.find((i) => i.operatorId === operator.operatorId && ACTIVE.includes(i.status));
    return active ? toIncident(active) : null;
  },

  /** POST /api/incidents/{id}/arrive */
  async arrive(incidentId: string): Promise<Incident> {
    await delay();
    const operator = currentOperator();
    const incident = incidents.find((i) => i.incidentId === incidentId);
    if (!incident || incident.operatorId !== operator.operatorId) throw new ApiError('Incident not found', 404);
    if (incident.status !== 'ASSIGNED')
      throw new ApiError(`Cannot arrive at an incident that is ${incident.status} (must be ASSIGNED)`, 409);
    Object.assign(incident, { status: 'ARRIVED', arrivedAt: nowIso() });
    return toIncident(incident);
  },

  /** POST /api/incidents/{id}/resolve. The operator becomes AVAILABLE again, or OFF_DUTY with goOffDuty. */
  async resolve(incidentId: string, { goOffDuty = false } = {}): Promise<Incident> {
    await delay();
    const operator = currentOperator();
    const incident = incidents.find((i) => i.incidentId === incidentId);
    if (!incident || incident.operatorId !== operator.operatorId) throw new ApiError('Incident not found', 404);
    if (incident.status !== 'ARRIVED') throw new ApiError('Cannot resolve an incident that is not ARRIVED', 409);
    Object.assign(incident, { status: 'RESOLVED', resolvedAt: nowIso() });
    operator.status = goOffDuty ? 'OFF_DUTY' : 'AVAILABLE';
    return toIncident(incident);
  },
};

// ---------------------------------------------------------------------------
// Dev helpers. The real server dispatches on its own; with the mock, the operator screen's
// DEV buttons call these instead (shown only when EXPO_PUBLIC_USE_MOCK=true).

/** Simulates losing (true) or getting back (false) the connection, to test the operator's OFFLINE state. */
export function mockSetOffline(offline: boolean) {
  if (__DEV__) mockOffline = offline;
}

export const mockIsOffline = () => mockOffline;

/**
 * Plays the server's dispatcher: creates an incident about 1 km from the logged-in operator
 * and assigns it to them, so the operator flow can be tested without a backend.
 */
export async function mockAssignIncident(): Promise<Incident> {
  if (!__DEV__) throw new ApiError('mockAssignIncident is only available in development', 400);
  await wait();
  const operator = currentOperator();
  if (operator.status !== 'AVAILABLE') throw new ApiError('Operator must be on duty and available', 409);

  const origin = {
    latitude: operator.latitude ?? SIDI_GABER.latitude,
    longitude: operator.longitude ?? SIDI_GABER.longitude,
  };
  const template = MOCK_INCIDENT_TEMPLATES[Math.floor(Math.random() * MOCK_INCIDENT_TEMPLATES.length)];
  const timestamp = nowIso();
  const incident: StoredIncident = {
    incidentId: globalThis.crypto?.randomUUID?.() ?? `inc-${Date.now().toString(36)}`,
    citizenId: 'c-2',
    operatorId: operator.operatorId,
    // ~0.6 km north, ~0.8 km east
    latitude: origin.latitude + 0.0055 * (Math.random() < 0.5 ? 1 : -1),
    longitude: origin.longitude + 0.0085 * (Math.random() < 0.5 ? 1 : -1),
    severity: template.severity,
    description: template.description,
    status: 'ASSIGNED',
    reportedAt: timestamp,
    assignedAt: timestamp,
    arrivedAt: null,
    resolvedAt: null,
  };
  incidents.push(incident);
  operator.status = 'BUSY';
  return toIncident(incident);
}
