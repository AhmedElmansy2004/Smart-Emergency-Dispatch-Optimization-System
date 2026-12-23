import { IS_MOCK_MODE } from '../../api/httpClient';
import type { AdminStats, SimulationProfile } from '../../types/dispatch';
import { formatCompactDuration, formatDurationMmSs } from '../../types/dispatch';

interface SqlStatsViewProps {
  stats: AdminStats;
  profile: SimulationProfile;
  onProfileChange: (next: SimulationProfile) => void;
  wsOfflineSim: boolean;
  onToggleWsOffline: () => void;
}

function MetricRow({
  label,
  value,
  highlight = false
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '9px 0',
        borderBottom: '1px solid var(--border-default)'
      }}
    >
      <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{label}</span>
      <span
        className="mono"
        style={{
          fontSize: 12,
          fontWeight: 600,
          color: highlight ? 'var(--sev-5-fg)' : 'var(--text-primary)'
        }}
      >
        {value}
      </span>
    </div>
  );
}

export function SqlStatsView({
  stats,
  profile,
  onProfileChange,
  wsOfflineSim,
  onToggleWsOffline
}: SqlStatsViewProps) {
  return (
    <div className="sheet-scroll" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 16, paddingRight: 2 }}>
      <section aria-label="Response time metrics">
        <h2 style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
          Response time (SQL aggregation)
        </h2>
        <MetricRow label="Average assignment latency" value={formatDurationMmSs(stats.avgResponseSec)} />
        <MetricRow label="Fastest response (Min)" value={formatCompactDuration(stats.minResponseSec)} />
        <MetricRow label="Slowest response (Max)" value={formatCompactDuration(stats.maxResponseSec)} />
        <MetricRow label="Throughput (Incidents / hr)" value={stats.incidentsPerHour.toLocaleString()} />
      </section>

      <section aria-label="Fleet utilization breakdown">
        <h2 style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
          Fleet utilization ({stats.totalUnits} units)
        </h2>
        <MetricRow
          label="Active utilization"
          value={`${stats.unitUtilizationPct.toFixed(1)}%`}
          highlight={stats.unitUtilizationPct >= 95}
        />
        <MetricRow label="Available (ready for dispatch)" value={stats.availableUnits.toLocaleString()} />
        <MetricRow label="Busy (assigned / en route)" value={stats.busyUnits.toLocaleString()} />
        <MetricRow label="Off duty" value={stats.offDutyUnits.toLocaleString()} />
      </section>

      <section aria-label="Incident lifecycle breakdown">
        <h2 style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
          Incident lifecycle
        </h2>
        <MetricRow label="Pending in aging queue" value={stats.pendingIncidents.toLocaleString()} highlight={stats.pendingIncidents > 100} />
        <MetricRow label="Assigned (active route)" value={stats.assignedIncidents.toLocaleString()} />
        <MetricRow label="Arrived on scene" value={stats.arrivedIncidents.toLocaleString()} />
        <MetricRow label="Resolved (last hour)" value={stats.resolvedLastHour.toLocaleString()} />
      </section>

      {stats.liveConnections && (
        <section aria-label="Live WebSocket connections">
          <h2 style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
            Live WebSocket sessions (/ws)
          </h2>
          <MetricRow label="Total connected sockets" value={stats.liveConnections.total.toLocaleString()} />
          <MetricRow label="Connected operators" value={stats.liveConnections.operators.toLocaleString()} />
          <MetricRow label="Connected citizens" value={stats.liveConnections.citizens.toLocaleString()} />
          <MetricRow label="Connected admins" value={stats.liveConnections.admins.toLocaleString()} />
        </section>
      )}

      {IS_MOCK_MODE && (
        <section
          aria-label="Frontend simulation controls"
          style={{
            padding: 12,
            borderRadius: 'var(--radius-card)',
            background: 'var(--bg-input)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>
              Dev telemetry simulator
            </span>
            <span className="mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
              VITE_DATA_MODE=mock
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              type="button"
              onClick={() => onProfileChange('baseline')}
              style={{
                height: 32,
                borderRadius: 'var(--radius-segment-item)',
                background: profile === 'baseline' ? 'var(--action-primary-bg)' : 'var(--bg-segment)',
                color: profile === 'baseline' ? 'var(--action-primary-fg)' : 'var(--text-secondary)',
                fontSize: 11,
                fontWeight: 600
              }}
            >
              Baseline (100 ops)
            </button>
            <button
              type="button"
              onClick={() => onProfileChange('stress')}
              style={{
                height: 32,
                borderRadius: 'var(--radius-segment-item)',
                background: profile === 'stress' ? 'var(--sev-5-solid)' : 'var(--bg-segment)',
                color: profile === 'stress' ? '#FFFFFF' : 'var(--text-secondary)',
                fontSize: 11,
                fontWeight: 600
              }}
            >
              Stress (500 / 5k)
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleWsOffline}
            style={{
              height: 32,
              borderRadius: 'var(--radius-segment-item)',
              background: wsOfflineSim ? 'var(--alert-error-bg)' : 'var(--bg-segment)',
              color: wsOfflineSim ? 'var(--alert-error-fg)' : 'var(--text-secondary)',
              fontSize: 11,
              fontWeight: 600
            }}
          >
            {wsOfflineSim ? 'Restore WebSocket connection' : 'Simulate WebSocket disconnect'}
          </button>
        </section>
      )}
    </div>
  );
}
