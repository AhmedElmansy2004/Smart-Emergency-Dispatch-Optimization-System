import type { CSSProperties } from 'react';
import type { IncidentStatus, OperatorStatus, SeverityLevel } from '../../types/dispatch';

const SEV_META: Record<SeverityLevel, { label: string; dot: string; fg: string; bg?: string }> = {
  5: { label: 'S5 Crit', dot: 'var(--sev-5-solid)', fg: 'var(--sev-5-fg)', bg: 'var(--sev-5-bg)' },
  4: { label: 'S4 High', dot: 'var(--sev-4-solid)', fg: 'var(--sev-4-fg)', bg: 'var(--sev-4-bg)' },
  3: { label: 'S3 Elev', dot: 'var(--sev-3-solid)', fg: 'var(--sev-3-fg)' },
  2: { label: 'S2 Mod', dot: 'var(--sev-2-solid)', fg: 'var(--sev-2-fg)' },
  1: { label: 'S1 Low', dot: 'var(--sev-1-solid)', fg: 'var(--sev-1-fg)' }
};

export function SeverityBadge({ severity }: { severity: SeverityLevel }) {
  const m = SEV_META[severity];
  const filled = Boolean(m.bg);
  const style: CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 22,
    padding: filled ? '0 9px' : '0 4px',
    borderRadius: 'var(--radius-pill)',
    background: m.bg ?? 'transparent',
    color: m.fg,
    fontSize: 11,
    fontWeight: filled ? 600 : 500,
    whiteSpace: 'nowrap',
    flexShrink: 0
  };
  return (
    <span style={style}>
      <span
        aria-hidden="true"
        style={{ width: 6, height: 6, borderRadius: '50%', background: m.dot, flexShrink: 0 }}
      />
      {m.label}
    </span>
  );
}

const INC_STATUS_META: Record<IncidentStatus, { label: string; dot: string; fg: string }> = {
  PENDING: { label: 'Pending', dot: 'var(--status-pending-solid)', fg: 'var(--status-pending-fg)' },
  ASSIGNED: { label: 'Assigned', dot: 'var(--status-assigned-solid)', fg: 'var(--status-assigned-fg)' },
  ARRIVED: { label: 'Arrived', dot: 'var(--status-arrived-solid)', fg: 'var(--status-arrived-fg)' },
  RESOLVED: { label: 'Resolved', dot: 'var(--status-resolved-solid)', fg: 'var(--status-resolved-fg)' }
};

export function IncidentStatusDot({ status }: { status: IncidentStatus }) {
  const m = INC_STATUS_META[status];
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        height: 22,
        padding: '0 4px',
        color: m.fg,
        fontSize: 11,
        fontWeight: 500,
        whiteSpace: 'nowrap'
      }}
    >
      <span
        aria-hidden="true"
        style={{ width: 6, height: 6, borderRadius: '50%', background: m.dot, flexShrink: 0 }}
      />
      {m.label}
    </span>
  );
}

const UNIT_STATUS_META: Record<OperatorStatus, { label: string; dot: string; fg: string }> = {
  AVAILABLE: { label: 'Available', dot: 'var(--unit-available-solid)', fg: 'var(--unit-available-fg)' },
  BUSY: { label: 'Busy', dot: 'var(--unit-busy-solid)', fg: 'var(--unit-busy-fg)' },
  OFF_DUTY: { label: 'Off duty', dot: 'var(--unit-offduty-solid)', fg: 'var(--unit-offduty-fg)' }
};

export function UnitStatusDot({ status }: { status: OperatorStatus }) {
  const m = UNIT_STATUS_META[status];
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        height: 22,
        color: m.fg,
        fontSize: 11,
        fontWeight: 500,
        whiteSpace: 'nowrap'
      }}
    >
      <span
        aria-hidden="true"
        style={{ width: 6, height: 6, borderRadius: '50%', background: m.dot, flexShrink: 0 }}
      />
      {m.label}
    </span>
  );
}

export function FilterChip({
  label,
  active,
  onClick
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: 26,
        padding: '0 11px',
        borderRadius: 'var(--radius-pill)',
        background: active ? 'var(--bg-active)' : 'var(--bg-segment)',
        color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
        fontSize: 11,
        fontWeight: active ? 600 : 500,
        whiteSpace: 'nowrap',
        transition: 'background 140ms var(--ease-apple), color 140ms var(--ease-apple)'
      }}
    >
      {label}
    </button>
  );
}
