export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');
export const WS_BASE_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:8080/ws';
export const IS_MOCK_MODE = (import.meta.env.VITE_DATA_MODE || 'mock').toLowerCase() !== 'live';

let currentAuthToken: string | null = null;
let authTokenProvider: () => string | null = () => currentAuthToken;
let onUnauthorizedHandler: () => void = () => {};

export function setAuthToken(token: string | null): void {
  currentAuthToken = token;
}

export function configureHttpClient(opts: {
  getToken: () => string | null;
  onUnauthorized: () => void;
}): void {
  authTokenProvider = opts.getToken;
  onUnauthorizedHandler = opts.onUnauthorized;
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  const token = currentAuthToken ?? authTokenProvider();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers
  });

  if (res.status === 401 && token) {
    onUnauthorizedHandler();
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const payload = (await res.json()) as { message?: string; error?: string };
      if (payload.message) message = payload.message;
      else if (payload.error) message = payload.error;
    } catch {
      // keep status fallback
    }
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}
