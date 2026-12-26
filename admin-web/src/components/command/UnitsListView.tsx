import { useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { OperatorResponse, OperatorStatus } from '../../types/dispatch';
import { formatIncidentCode, formatOperatorLabel } from '../../types/dispatch';
import { FilterChip, UnitStatusDot } from '../ui/Primitives';

export function UnitsListView({
  operators,
  onFocusUnit
}: {
  operators: OperatorResponse[];
  onFocusUnit: (op: OperatorResponse) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | OperatorStatus>('ALL');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const counts = useMemo(() => {
    let available = 0;
    let busy = 0;
    let off = 0;
    for (const o of operators) {
      if (o.status === 'AVAILABLE') available++;
      else if (o.status === 'BUSY') busy++;
      else off++;
    }
    return { all: operators.length, available, busy, off };
  }, [operators]);

  const filtered = useMemo(() => {
    if (statusFilter === 'ALL') return operators;
    return operators.filter((o) => o.status === statusFilter);
  }, [operators, statusFilter]);

  const virtualizer = useVirtualizer({
    count: filtered.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 58,
    overscan: 10
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, minHeight: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', flexShrink: 0 }}>
        <FilterChip label={`All (${counts.all})`} active={statusFilter === 'ALL'} onClick={() => setStatusFilter('ALL')} />
        <FilterChip label={`Free (${counts.available})`} active={statusFilter === 'AVAILABLE'} onClick={() => setStatusFilter('AVAILABLE')} />
        <FilterChip label={`Busy (${counts.busy})`} active={statusFilter === 'BUSY'} onClick={() => setStatusFilter('BUSY')} />
      </div>

      <div ref={scrollRef} className="sheet-scroll" style={{ flex: 1, minHeight: 0, paddingRight: 2 }}>
        <div style={{ height: virtualizer.getTotalSize(), width: '100%', position: 'relative' }}>
          {virtualizer.getVirtualItems().map((vRow) => {
            const op = filtered[vRow.index];
            return (
              <div
                key={op.operatorId}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  transform: `translateY(${vRow.start}px)`
                }}
              >
                <button
                  type="button"
                  onClick={() => onFocusUnit(op)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                    padding: '9px 8px',
                    borderBottom: '1px solid var(--border-default)',
                    textAlign: 'left'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className="mono" title={op.operatorId} style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                      {formatOperatorLabel(op.operatorId, [op])}
                    </span>
                    <UnitStatusDot status={op.status} />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className="mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                      {Number.isFinite(op.latitude) && Number.isFinite(op.longitude)
                        ? `${op.latitude.toFixed(4)} N, ${op.longitude.toFixed(4)} E`
                        : 'Location unavailable'}
                    </span>
                    <span
                      className="mono"
                      title={op.status === 'BUSY' ? op.assignedIncidentId ?? undefined : undefined}
                      style={{ fontSize: 10, fontWeight: 600, color: 'var(--accent-text)' }}
                    >
                      {op.status === 'BUSY'
                        ? op.assignedIncidentId
                          ? formatIncidentCode(op.assignedIncidentId)
                          : '—'
                        : op.status === 'AVAILABLE'
                          ? 'Standby'
                          : ''}
                    </span>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
