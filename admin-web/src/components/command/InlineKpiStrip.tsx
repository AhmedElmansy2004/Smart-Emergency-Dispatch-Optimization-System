import type { AdminStats } from '../../types/dispatch';
import { formatCompactDuration, formatDurationMmSs } from '../../types/dispatch';

/**
 * Borderless 3-KPI Inline SQL Metrics Strip (ZERO boxed cards — hairline bottom divider only)
 */
export function InlineKpiStrip({ stats }: { stats: AdminStats }) {
  const isCriticalUtil = stats.unitUtilizationPct >= 95;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1.22fr 0.96fr 1fr',
          gap: 8,
          alignItems: 'start'
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-muted)' }}>Avg response</span>
          <span className="mono" style={{ fontSize: 18, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.25 }}>
            {formatDurationMmSs(stats.avgResponseSec)}
          </span>
          <span className="mono" style={{ fontSize: 10, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
            Min {formatCompactDuration(stats.minResponseSec)} · Max {formatCompactDuration(stats.maxResponseSec)}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-muted)' }}>Incidents / hr</span>
          <span className="mono" style={{ fontSize: 18, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.25 }}>
            {stats.incidentsPerHour.toLocaleString()}
          </span>
          <span className="mono" style={{ fontSize: 10, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
            {stats.incidentsPerHourDelta}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-muted)' }}>Utilization</span>
          <span
            className="mono"
            style={{
              fontSize: 18,
              fontWeight: 600,
              color: isCriticalUtil ? 'var(--sev-5-fg)' : 'var(--text-primary)',
              lineHeight: 1.25
            }}
          >
            {stats.unitUtilizationPct.toFixed(1)}%
          </span>
          <span
            className="mono"
            style={{
              fontSize: 10,
              color: isCriticalUtil ? 'var(--sev-5-fg)' : 'var(--text-secondary)',
              whiteSpace: 'nowrap'
            }}
          >
            {stats.availableUnits} free · {stats.busyUnits} busy
          </span>
        </div>
      </div>

      <div style={{ height: 1, background: 'var(--border-default)' }} />
    </div>
  );
}
