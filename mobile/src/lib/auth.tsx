/**
 * Who is logged in. Persists the session so the app reopens logged in.
 */
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { api, setAuthToken, setUnauthorizedHandler } from './api';
import { setRealtimeToken } from './realtime';
import { secureStorage } from './storage';
import { ApiError, type AuthResponse, type SignupRequest } from './types';

/**
 * The server's AuthResponse plus the email the user typed.
 * The server doesn't send the email back, but the account sheet shows it.
 */
export type Session = AuthResponse & { email: string };

interface AuthContextValue {
  session: Session | null;
  /** True while the saved session is being read on startup. */
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (req: SignupRequest) => Promise<void>;
  logout: () => Promise<void>;
}

const SESSION_KEY = 'session';

const AuthContext = createContext<AuthContextValue | null>(null);

/** Same normalization the backend applies before looking up the email. */
const normalizeEmail = (email: string) => email.toLowerCase().trim();

function isSession(value: unknown): value is Session {
  const v = value as Partial<Session> | null;
  return !!v && typeof v.token === 'string' && typeof v.userId === 'string' && typeof v.role === 'string';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await secureStorage.get(SESSION_KEY);
        const saved: unknown = raw ? JSON.parse(raw) : null;
        if (!cancelled && isSession(saved)) {
          setAuthToken(saved.token);
          setSession(saved);
        }
      } catch {
        // A corrupt or unreadable entry just means logged out.
        await secureStorage.remove(SESSION_KEY).catch(() => {});
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // A 401 from any call means the token is no longer accepted (expired, or the server's secret
  // changed): drop the session, and the root layout's guards show the log-in screen.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuthToken(null);
      setSession(null);
      secureStorage.remove(SESSION_KEY).catch(() => {});
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  // Live updates while logged in; logging out (or a 401) closes the socket.
  const token = session?.token ?? null;
  useEffect(() => {
    setRealtimeToken(token);
  }, [token]);

  const start = useCallback(async (res: AuthResponse, email: string) => {
    if (res.role === 'ADMIN') {
      throw new ApiError('Admin accounts use the web dashboard, not the mobile app.', 403);
    }
    const next: Session = { ...res, email: normalizeEmail(email) };
    setAuthToken(next.token);
    await secureStorage.set(SESSION_KEY, JSON.stringify(next));
    setSession(next);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => start(await api.login(email, password), email),
    [start],
  );

  const signup = useCallback(async (req: SignupRequest) => start(await api.signup(req), req.email), [start]);

  /**
   * Operators are taken off duty first, so dispatch stops sending them incidents.
   * Throws (and stays logged in) if the operator is handling an incident or the server can't be reached.
   */
  const logout = useCallback(async () => {
    if (session?.role === 'OPERATOR') {
      try {
        const me = await api.getMe();
        if (me.status === 'BUSY') {
          throw new ApiError("You can't log out during an incident. Mark it resolved first.", 409);
        }
        if (me.status === 'AVAILABLE') await api.setDuty(false);
      } catch (e) {
        // An expired or invalid token (401), or an account that no longer exists (404, e.g. after a
        // database reset), means the server has already forgotten us: just log out.
        if (!(e instanceof ApiError && (e.status === 401 || e.status === 404))) throw e;
      }
    }
    setAuthToken(null);
    setSession(null);
    await secureStorage.remove(SESSION_KEY);
  }, [session?.role]);

  const value = useMemo(
    () => ({ session, isLoading, login, signup, logout }),
    [session, isLoading, login, signup, logout],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
