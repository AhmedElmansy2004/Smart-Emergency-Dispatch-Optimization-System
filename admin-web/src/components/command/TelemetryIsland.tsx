import type { AdminStats, WsConnectionState } from '../../types/dispatch';
import { formatClockTime, formatDurationMmSs } from '../../types/dispatch';

/**
 * Floating Top-Center 9999px Liquid Glass Telemetry Pill Island
 * Swaps smoothly to soft-crimson Reconnecting outage pill when WebSocket drops.
 */
export function TelemetryIsland({
  stats,
  ws
}: {
  stats: AdminStats;
  ws: WsConnectionState;
}) {
  if (!ws.connected) {
    return (
      <div
        role="status"
        aria-live="assertive"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 10,
          height: 40,
          padding: '0 18px',
          borderRadius: 'var(--radius-pill)',
          background: 'var(--alert-error-glass)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          boxShadow: 'var(--shadow-pill)',
          color: 'var(--alert-error-fg)',
          whiteSpace: 'nowrap'
        }}
      >
        <span
          aria-hidden="true"
          style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--sev-5-solid)', flexShrink: 0 }}
        />
        <span className="mono" style={{ fontSize: 12, fontWeight: 600 }}>
          Reconnecting · {ws.reconnectingInSec ?? 4}s · Last sync {formatClockTime(ws.lastSyncIso)}
        </span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="liquid-glass-strong"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 14,
        height: 40,
        padding: '0 20px',
        borderRadius: 'var(--radius-pill)',
        boxShadow: 'var(--shadow-pill)',
        whiteSpace: 'nowrap'
      }}
    >
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        <span
          aria-hidden="true"
          style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--unit-available-solid)', flexShrink: 0 }}
        />
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
          Alexandria · Live
        </span>
      </span>

      <span aria-hidden="true" style={{ width: 1, height: 14, background: 'var(--border-default)' }} />

      <span className="mono" style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}>
        {stats.availableUnits} Free · {stats.busyUnits} Busy
      </span>

      <span aria-hidden="true" style={{ width: 1, height: 14, background: 'var(--border-default)' }} />

      <span
        className="mono"
        style={{
          fontSize: 12,
          fontWeight: 600,
          color: stats.unitUtilizationPct >= 95 ? 'var(--sev-5-fg)' : 'var(--text-primary)'
        }}
      >
        Avg {formatDurationMmSs(stats.avgResponseSec)} · {stats.unitUtilizationPct.toFixed(1)}% util
      </span>
    </div>
  );
}
