import { useMemo, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { IncidentResponse, OperatorResponse } from '../../types/dispatch';
import { computeAgingPriority, formatIncidentCode, formatOperatorLabel, formatWaitClock, isUuidLike } from '../../types/dispatch';
import { FilterChip, IncidentStatusDot, SeverityBadge } from '../ui/Primitives';

export type QueueFilter = 'all' | 'high' | 'pending';

interface IncidentQueueProps {
  incidents: IncidentResponse[];
  operators: OperatorResponse[];
  filter: QueueFilter;
  onFilterChange: (next: QueueFilter) => void;
  selectedIncidentId: string | null;
  onSelectIncident: (inc: IncidentResponse) => void;
  nowMs: number;
}

export function IncidentQueue({
  incidents,
  operators,
  filter,
  onFilterChange,
  selectedIncidentId,
  onSelectIncident,
  nowMs
}: IncidentQueueProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const operatorNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const op of operators) {
      const name = op.callsign?.trim();
      if (name && !isUuidLike(name)) {
        map.set(op.operatorId, name);
      }
    }
    return map;
  }, [operators]);

  const counts = useMemo(() => {
    let high = 0;
    let pending = 0;
    for (const i of incidents) {
      if (i.severity >= 4) high++;
      if (i.status === 'PENDING') pending++;
    }
    return { all: incidents.length, high, pending };
  }, [incidents]);

  const filtered = useMemo(() => {
    const base = incidents.filter((i) => {
      if (filter === 'high') return i.severity >= 4;
      if (filter === 'pending') return i.status === 'PENDING';
      return true;
    });
    return base
      .map((item) => ({ item, aging: computeAgingPriority(item.severity, item.reportedAt, nowMs) }))
      .sort((a, b) => b.aging.priority - a.aging.priority);
  }, [incidents, filter, nowMs]);

  const virtualizer = useVirtualizer({
    count: filtered.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 104,
    overscan: 8
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0, flex: 1 }}>
      {/* Quiet filter pills */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        <FilterChip
          label={`All (${counts.all.toLocaleString()})`}
          active={filter === 'all'}
          onClick={() => onFilterChange('all')}
        />
        <FilterChip
          label={`S4–S5 (${counts.high.toLocaleString()})`}
          active={filter === 'high'}
          onClick={() => onFilterChange('high')}
        />
        <FilterChip
          label={`Pending (${counts.pending.toLocaleString()})`}
          active={filter === 'pending'}
          onClick={() => onFilterChange('pending')}
        />
      </div>

      {/* Virtualized priority queue (60 FPS even with 1,428+ stress-test incidents) */}
      <div ref={scrollRef} className="sheet-scroll" style={{ flex: 1, minHeight: 0, paddingRight: 2 }}>
        <div
          style={{
            height: virtualizer.getTotalSize(),
            width: '100%',
            position: 'relative'
          }}
        >
          {virtualizer.getVirtualItems().map((vRow) => {
            const { item, aging } = filtered[vRow.index];
            const isSelected = item.incidentId === selectedIncidentId;
            const isCriticalPri = aging.priority >= 12;

            return (
              <div
                key={item.incidentId}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  transform: `translateY(${vRow.start}px)`,
                  paddingBottom: 4
                }}
              >
                <button
                  type="button"
                  onClick={() => onSelectIncident(item)}
                  aria-current={isSelected ? 'true' : undefined}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 5,
                    padding: '10px 12px',
                    borderRadius: isSelected ? 'var(--radius-row)' : 0,
                    background: isSelected ? 'var(--bg-active)' : 'transparent',
                    transition: 'background 140ms var(--ease-apple)'
                  }}
                >
                  {/* Top row: severity + status + right-aligned effective priority */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                      <SeverityBadge severity={item.severity} />
                      <IncidentStatusDot status={item.status} />
                    </div>
                    <span
                      className="mono"
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: isCriticalPri
                          ? 'var(--sev-5-fg)'
                          : isSelected
                            ? 'var(--accent-text)'
                            : 'var(--text-secondary)',
                        flexShrink: 0
                      }}
                    >
                      PRI {aging.priority.toFixed(2)}
                    </span>
                  </div>

                  {/* 2-line truncated description (handles 500-char stress payloads cleanly) */}
                  <p
                    style={{
                      margin: 0,
                      fontSize: 12,
                      lineHeight: 1.38,
                      fontWeight: isSelected ? 600 : 500,
                      color: 'var(--text-primary)',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden'
                    }}
                  >
                    {item.description}
                  </p>

                  {/* Bottom row: ID + Wait clock | Assigned unit or Queued */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span className="mono" title={item.incidentId} style={{ fontSize: 10, color: 'var(--text-secondary)' }}>
                      {formatIncidentCode(item.incidentId)} · Wait {formatWaitClock(aging.waitSeconds)}
                    </span>
                    <span
                      className="mono"
                      title={item.operatorId ?? undefined}
                      style={{
                        fontSize: 10,
                        fontWeight: 600,
                        color: !item.operatorId
                          ? isCriticalPri
                            ? 'var(--sev-5-fg)'
                            : 'var(--text-muted)'
                          : isSelected
                            ? 'var(--accent-text)'
                            : 'var(--text-secondary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        maxWidth: 140
                      }}
                    >
                      {item.operatorId
                        ? (operatorNameMap.get(item.operatorId) ?? formatOperatorLabel(item.operatorId))
                        : 'Queued'}
                    </span>
                  </div>
                </button>

                {!isSelected && vRow.index < filtered.length - 1 && (
                  <div style={{ height: 1, margin: '2px 12px 0', background: 'var(--border-default)' }} />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
