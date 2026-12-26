import { useState } from 'react';
import type { AdminStats, IncidentResponse, OperatorResponse } from '../../types/dispatch';
import { computeAgingPriority, formatAssignment, formatIncidentCode } from '../../types/dispatch';

/**
 * Concentric 16px Pinned Read-Only MySQL TX Footer
 * Zero manual dispatch override buttons — strictly reflects atomic server assignment.
 */
export function PinnedTxFooter({
  incident,
  etaSeconds,
  operators,
  stats,
  nowMs
}: {
  incident: IncidentResponse | null;
  etaSeconds: number | null;
  operators: OperatorResponse[];
  stats: AdminStats;
  nowMs: number;
}) {
  const [expanded, setExpanded] = useState(false);

  if (!incident) {
    return (
      <div
        style={{
          padding: '12px 14px',
          borderRadius: 'var(--radius-card)',
          background: 'var(--bg-input)',
          fontSize: 11,
          color: 'var(--text-muted)'
        }}
      >
        Select an incident to inspect atomic MySQL dispatch metadata.
      </div>
    );
  }

  const aging = computeAgingPriority(incident.severity, incident.reportedAt, nowMs);
  const isPending = incident.status === 'PENDING' || !incident.operatorId;
  const isLongDesc = incident.description.length > 140;

  return (
    <footer
      aria-label="Selected incident inspector"
      style={{
        padding: '12px 14px',
        borderRadius: 'var(--radius-card)',
        background: 'var(--bg-input)',
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        flexShrink: 0
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span title={incident.incidentId} style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
          {formatIncidentCode(incident.incidentId)} · {incident.district ?? 'Alexandria'}
        </span>
        <span
          className="mono"
          title={incident.operatorId ?? undefined}
          style={{
            fontSize: 11,
            fontWeight: 600,
            color: isPending ? 'var(--sev-5-fg)' : 'var(--accent-text)',
            flexShrink: 0,
            maxWidth: 165,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}
        >
          {isPending
            ? `${stats.availableUnits} free ${stats.availableUnits === 1 ? 'unit' : 'units'}`
            : formatAssignment(incident, operators, etaSeconds)}
        </span>
      </div>

      <span className="mono" style={{ fontSize: 10, color: 'var(--text-secondary)' }}>
        {Number.isFinite(incident.latitude) && Number.isFinite(incident.longitude)
          ? `${incident.latitude.toFixed(4)} N, ${incident.longitude.toFixed(4)} E`
          : 'Location unavailable'}{' '}
        · Aging +{aging.agingBonus.toFixed(2)} · PRI {aging.priority.toFixed(2)}
      </span>

      {isLongDesc && expanded && (
        <p style={{ margin: '4px 0', fontSize: 11, lineHeight: 1.45, color: 'var(--text-primary)' }}>
          {incident.description}
        </p>
      )}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontSize: 10, fontWeight: 500, color: 'var(--text-muted)' }}>
          {isPending
            ? 'Awaiting next free unit via MySQL TX · Read-only'
            : 'Assigned by MySQL TX (uq_active_operator) · Read-only'}
        </span>
        {isLongDesc && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            style={{ fontSize: 10, fontWeight: 600, color: 'var(--accent-text)', flexShrink: 0 }}
          >
            {expanded ? 'Collapse' : 'Full report'}
          </button>
        )}
      </div>
    </footer>
  );
}
