/**
 * The only module screens talk to for server data.
 *
 * Talks to the Spring Boot backend at EXPO_PUBLIC_API_URL, or to the in-memory mock when
 * EXPO_PUBLIC_USE_MOCK=true (restart `npx expo start` after changing .env).
 */
import { httpApi, setHttpToken, setHttpUnauthorizedHandler } from './httpApi';
import { mockApi, mockAssignIncident, mockIsOffline, mockSetOffline, setMockToken } from './mockApi';

export const USE_MOCK = process.env.EXPO_PUBLIC_USE_MOCK === 'true';

export const api: typeof httpApi = USE_MOCK ? mockApi : httpApi;

/** The AuthProvider sets this after login, signup or restoring a session. */
export function setAuthToken(token: string | null) {
  setHttpToken(token);
  setMockToken(token);
}

/** Called when the server says our token is no longer valid (expired, or signed with another secret). */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  setHttpUnauthorizedHandler(handler);
}

/**
 * Mock-only dev tools: the real server dispatches by itself and real connection loss is real,
 * so these are undefined unless the mock is in use.
 */
export const devTools =
  USE_MOCK && __DEV__ ? { assignIncident: mockAssignIncident, setOffline: mockSetOffline, isOffline: mockIsOffline } : undefined;
