/**
 * HTTP client for the Spring Boot backend in demo/ (controllers in demo/src/main/java/com/dispatch/).
 * Screens import `api` from ./api, never this file.
 */
import {
  ApiError,
  type AuthResponse,
  type Incident,
  type Operator,
  type ReportIncidentRequest,
  type SignupRequest,
} from './types';

const BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');

/** Long enough for a slow network, short enough for the operator's OFFLINE state to kick in. */
const TIMEOUT_MS = 10_000;

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setHttpToken(token: string | null) {
  authToken = token;
}

/** Called when the server rejects our token (401), so the app can log out. */
export function setHttpUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

/** Shown when an error response has no { message } body (Spring Security's 401/403, unhandled 500s). */
function fallbackMessage(status: number): string {
  if (status === 401) return 'Your session has expired. Please log in again.';
  if (status === 403) return "You don't have access to this.";
  if (status === 404) return 'Not found.';
  if (status >= 500) return 'The server ran into a problem. Please try again.';
  return 'Something went wrong. Please try again.';
}

type Method = 'GET' | 'POST' | 'PUT';

/**
 * One request. Resolves to the parsed JSON body (or null for 204), throws ApiError for HTTP errors
 * and TypeError when the server can't be reached or doesn't answer in time, the same way fetch does.
 */
async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  if (!BASE_URL) throw new ApiError('EXPO_PUBLIC_API_URL is not set in mobile/.env', 0);
  const isAuthCall = path.startsWith('/api/auth/');

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (!isAuthCall && authToken) headers.Authorization = `Bearer ${authToken}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (e) {
    // A timeout is a connection problem too: report both as the TypeError fetch uses.
    if (controller.signal.aborted) throw new TypeError('Network request timed out');
    throw e;
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 204) return null as T;

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      // Not JSON (e.g. an HTML error page from a proxy): fall back to a generic message below.
    }
  }

  if (!res.ok) {
    // A wrong password on /api/auth/login is also a 401, but that's not an expired session.
    if (res.status === 401 && !isAuthCall) onUnauthorized?.();
    const message =
      data && typeof data === 'object' && typeof (data as { message?: unknown }).message === 'string'
        ? (data as { message: string }).message
        : fallbackMessage(res.status);
    throw new ApiError(message, res.status);
  }
  return data as T;
}

const incidentPath = (incidentId: string) => `/api/incidents/${encodeURIComponent(incidentId)}`;

export const httpApi = {
  login: (email: string, password: string) =>
    request<AuthResponse>('POST', '/api/auth/login', { email: email.trim(), password }),

  signup: (req: SignupRequest) => request<AuthResponse>('POST', '/api/auth/signup', { ...req, email: req.email.trim() }),

  /** 201 Created (citizen) */
  reportIncident: (req: ReportIncidentRequest) => request<Incident>('POST', '/api/incidents', req),

  /** Newest first (citizen) */
  getMyIncidents: () => request<Incident[]>('GET', '/api/incidents/mine'),

  getMe: () => request<Operator>('GET', '/api/operators/me'),

  /** Latitude and longitude are required to go on duty; going off duty while BUSY is a 409. */
  setDuty: (onDuty: boolean, latitude?: number, longitude?: number) =>
    request<Operator>('PUT', '/api/operators/me/duty', onDuty ? { onDuty, latitude, longitude } : { onDuty }),

  /** Only while on duty (409 otherwise). */
  updateLocation: (latitude: number, longitude: number) =>
    request<Operator>('PUT', '/api/operators/me/location', { latitude, longitude }),

  /** 200 with the incident, or 204 (null) when there is none. */
  getAssignment: () => request<Incident | null>('GET', '/api/operators/me/assignment'),

  arrive: (incidentId: string) => request<Incident>('POST', `${incidentPath(incidentId)}/arrive`),

  /** goOffDuty: the operator becomes OFF_DUTY instead of AVAILABLE, in the same transaction. */
  resolve: (incidentId: string, { goOffDuty = false } = {}) =>
    request<Incident>('POST', `${incidentPath(incidentId)}/resolve`, { goOffDuty }),
};
