import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loginAdmin } from '../api/authApi';
import { configureHttpClient, setAuthToken } from '../api/httpClient';
import type { AdminSession, LoginRequest } from '../types/auth';

interface AuthContextValue {
  session: AdminSession | null;
  signIn: (req: LoginRequest) => Promise<void>;
  signOut: () => void;
}

const SESSION_KEY = 'dispatch-admin-session';
const AuthContext = createContext<AuthContextValue | null>(null);

function readInitialSession(): AdminSession | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdminSession;
    if (parsed.token && parsed.role === 'ADMIN') {
      // Seed httpClient synchronously before any child effects run on initial render
      setAuthToken(parsed.token);
      return parsed;
    }
  } catch {
    // ignore corrupt session
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AdminSession | null>(readInitialSession);

  const signOut = useCallback(() => {
    setAuthToken(null);
    setSession(null);
    try {
      window.sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  }, []);

  // Keep token synchronized even before child mount effects fire
  setAuthToken(session?.token ?? null);

  useEffect(() => {
    configureHttpClient({
      getToken: () => session?.token ?? null,
      onUnauthorized: signOut
    });
  }, [session, signOut]);

  const signIn = useCallback(async (req: LoginRequest) => {
    const res = await loginAdmin(req);
    const next: AdminSession = {
      token: res.token,
      userId: res.userId,
      name: res.name,
      email: req.email.trim(),
      role: 'ADMIN'
    };
    // Update httpClient token synchronously BEFORE setSession mounts CommandMapPage
    setAuthToken(next.token);
    setSession(next);
    try {
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const value = useMemo(() => ({ session, signIn, signOut }), [session, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
