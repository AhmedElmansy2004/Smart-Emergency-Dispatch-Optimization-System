import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { IS_MOCK_MODE } from '../api/httpClient';
import { fetchRoadRoute, type LngLat } from '../api/routingApi';
import { AlexandriaMap } from '../components/map/AlexandriaMap';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { buildAlexandriaSnapshot } from '../mocks/alexandriaData';

/**
 * Screen A — Admin Login (Concept 1 — Apple Maps Floating Liquid Glass)
 * Strictly Sign-In ONLY for seeded ADMIN accounts (no signup links or user CRUD).
 */
export function LoginPage() {
  const { theme } = useTheme();
  const { signIn } = useAuth();

  const [email, setEmail] = useState(IS_MOCK_MODE ? 'sara.admin@crovia.test' : '');
  const [password, setPassword] = useState(IS_MOCK_MODE ? 'Admin123!' : '');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Calm peripheral live route backdrop on Alexandria map (snapped to real streets via OSRM)
  const backdropData = useMemo(() => buildAlexandriaSnapshot('baseline'), []);
  const [backdropRoad, setBackdropRoad] = useState<LngLat[] | null>(null);

  useEffect(() => {
    const inc = backdropData.incidents[0];
    const op = backdropData.operators[0];
    if (!inc || !op) return;
    let cancelled = false;
    fetchRoadRoute([op.longitude, op.latitude], [inc.longitude, inc.latitude], 'login-backdrop').then((r) => {
      if (!cancelled) setBackdropRoad(r.coordinates);
    });
    return () => {
      cancelled = true;
    };
  }, [backdropData]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signIn({ email, password });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in with these credentials.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      {/* Full-bleed live Alexandria map backdrop */}
      <div style={{ position: 'absolute', inset: 0 }}>
        <AlexandriaMap
          theme={theme}
          incidents={backdropData.incidents.slice(0, 1)}
          operators={backdropData.operators.slice(0, 4)}
          selectedIncidentId="INC-4091"
          activeRoadCoords={backdropRoad}
          interactive={false}
          showCallout={false}
        />
      </div>

      {/* Top-center floating zone status pill */}
      <div
        className="liquid-glass-strong"
        style={{
          position: 'absolute',
          top: 24,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 10,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 10,
          height: 38,
          padding: '0 18px',
          borderRadius: 'var(--radius-pill)',
          boxShadow: 'var(--shadow-pill)',
          whiteSpace: 'nowrap'
        }}
      >
        <span
          aria-hidden="true"
          style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--unit-available-solid)' }}
        />
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
          Alexandria · 2 × 2 km
        </span>
        <span aria-hidden="true" style={{ width: 1, height: 14, background: 'var(--border-default)' }} />
        <span className="mono" style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-secondary)' }}>
          Dispatch API online
        </span>
      </div>

      {/* Top-right floating Light | Dark Theme Toggle */}
      <div style={{ position: 'absolute', top: 24, right: 20, zIndex: 10 }}>
        <ThemeToggle />
      </div>

      {/* Centered 22px Floating Liquid Glass Sign-In Sheet */}
      <section
        aria-label="Administrator sign in"
        className="liquid-glass-strong"
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          zIndex: 10,
          width: 424,
          maxWidth: 'calc(100vw - 40px)',
          padding: 32,
          borderRadius: 'var(--radius-sheet)',
          boxShadow: 'var(--shadow-glass)',
          display: 'flex',
          flexDirection: 'column',
          gap: 18
        }}
      >
        {/* Brand header */}
        <header style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              aria-hidden="true"
              style={{
                width: 28,
                height: 28,
                borderRadius: 'var(--radius-segment-item)',
                background: 'var(--action-primary-bg)',
                display: 'grid',
                placeItems: 'center'
              }}
            >
              <span
                style={{ width: 9, height: 9, borderRadius: '50%', background: 'var(--unit-available-solid)' }}
              />
            </span>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
              Dispatch Command
            </h1>
          </div>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
            Sign in with a seeded administrator account.
          </p>
        </header>

        {/* Soft-wash error banner (shown only on failed auth) */}
        {error && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '11px 14px',
              borderRadius: 'var(--radius-control)',
              background: 'var(--alert-error-bg)',
              color: 'var(--alert-error-fg)',
              fontSize: 12,
              fontWeight: 500
            }}
          >
            <span
              aria-hidden="true"
              style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--sev-5-solid)', flexShrink: 0 }}
            />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Email input (44px) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="admin-email" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
              Admin email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="sara.admin@crovia.test"
              style={{
                height: 44,
                padding: '0 14px',
                borderRadius: 'var(--radius-control)',
                border: '1.5px solid transparent',
                background: 'var(--bg-input)',
                color: 'var(--text-primary)',
                fontSize: 14,
                fontWeight: 500,
                transition: 'border-color 140ms var(--ease-apple)'
              }}
            />
          </div>

          {/* Password input (44px) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="admin-password" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
              Password
            </label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                style={{
                  width: '100%',
                  height: 44,
                  padding: '0 58px 0 14px',
                  borderRadius: 'var(--radius-control)',
                  border: error ? '1.5px solid var(--alert-error-border)' : '1.5px solid transparent',
                  background: error ? 'var(--alert-error-bg)' : 'var(--bg-input)',
                  color: 'var(--text-primary)',
                  fontSize: 14,
                  fontWeight: 500,
                  transition: 'border-color 140ms var(--ease-apple), background 140ms var(--ease-apple)'
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                style={{
                  position: 'absolute',
                  right: 12,
                  fontSize: 12,
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  padding: '4px 6px'
                }}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            {error && (
              <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--alert-error-fg)' }}>
                Verify seeded ADMIN credentials and retry.
              </span>
            )}
          </div>

          {/* 44px Primary CTA */}
          <button
            type="submit"
            disabled={submitting}
            style={{
              height: 44,
              marginTop: 2,
              borderRadius: 'var(--radius-control)',
              background: 'var(--action-primary-bg)',
              color: 'var(--action-primary-fg)',
              fontSize: 14,
              fontWeight: 600,
              boxShadow: 'var(--shadow-card)',
              opacity: submitting ? 0.65 : 1,
              transition: 'opacity 140ms var(--ease-apple), transform 120ms var(--ease-apple)'
            }}
          >
            {submitting ? 'Signing in…' : 'Sign in to dispatch'}
          </button>
        </form>

        {/* Quiet hairline divider & seeded-admin policy note (ZERO signup links) */}
        <div style={{ height: 1, background: 'var(--border-default)' }} />

        <footer style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>
            Seeded ADMIN accounts only · Self-registration disabled
          </span>
          <span className="mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
            POST /api/auth/login · Citizens & Operators use the mobile app
          </span>
        </footer>
      </section>
    </main>
  );
}
