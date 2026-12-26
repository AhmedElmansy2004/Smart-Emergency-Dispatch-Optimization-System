import type { AdminStats, IncidentResponse, OperatorResponse, SimulationProfile } from '../../types/dispatch';
import { SegmentedControl } from '../ui/SegmentedControl';
import { IncidentQueue, type QueueFilter } from './IncidentQueue';
import { InlineKpiStrip } from './InlineKpiStrip';
import { PinnedTxFooter } from './PinnedTxFooter';
import { SqlStatsView } from './SqlStatsView';
import { UnitsListView } from './UnitsListView';

export type SheetTab = 'queue' | 'stats' | 'units';

interface LeftCommandSheetProps {
  activeTab: SheetTab;
  onTabChange: (tab: SheetTab) => void;
  stats: AdminStats;
  incidents: IncidentResponse[];
  operators: OperatorResponse[];
  queueFilter: QueueFilter;
  onQueueFilterChange: (next: QueueFilter) => void;
  selectedIncident: IncidentResponse | null;
  selectedEtaSeconds: number | null;
  onSelectIncident: (inc: IncidentResponse) => void;
  onFocusUnit: (op: OperatorResponse) => void;
  nowMs: number;
  profile: SimulationProfile;
  onProfileChange: (next: SimulationProfile) => void;
  wsOfflineSim: boolean;
  onToggleWsOffline: () => void;
}

/**
 * Floating 22px Left Liquid Glass Command Sheet (368px wide, inset 20px from map edges)
 */
export function LeftCommandSheet({
  activeTab,
  onTabChange,
  stats,
  incidents,
  operators,
  queueFilter,
  onQueueFilterChange,
  selectedIncident,
  selectedEtaSeconds,
  onSelectIncident,
  onFocusUnit,
  nowMs,
  profile,
  onProfileChange,
  wsOfflineSim,
  onToggleWsOffline
}: LeftCommandSheetProps) {
  return (
    <aside
      aria-label="Dispatch Command panel"
      className="liquid-glass-strong"
      style={{
        position: 'absolute',
        top: 20,
        left: 20,
        bottom: 20,
        zIndex: 10,
        width: 368,
        padding: 18,
        borderRadius: 'var(--radius-sheet)',
        boxShadow: 'var(--shadow-glass)',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        overflow: 'hidden'
      }}
    >
      {/* Sheet title row */}
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <h1 style={{ margin: 0, fontSize: 17, fontWeight: 700, letterSpacing: '-0.015em', color: 'var(--text-primary)' }}>
          Dispatch Command
        </h1>
        <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
          Alexandria · 2×2 km
        </span>
      </header>

      {/* Concentric segmented control */}
      <div style={{ flexShrink: 0 }}>
        <SegmentedControl<SheetTab>
          ariaLabel="Command sheet sections"
          value={activeTab}
          onChange={onTabChange}
          options={[
            { value: 'queue', label: `Queue (${stats.activeIncidents.toLocaleString()})` },
            { value: 'stats', label: 'SQL Stats' },
            { value: 'units', label: `Units (${stats.totalUnits})` }
          ]}
        />
      </div>

      {/* Inline borderless 3-KPI strip */}
      <div style={{ flexShrink: 0 }}>
        <InlineKpiStrip stats={stats} />
      </div>

      {/* Active tab body */}
      {activeTab === 'queue' && (
        <IncidentQueue
          incidents={incidents}
          operators={operators}
          filter={queueFilter}
          onFilterChange={onQueueFilterChange}
          selectedIncidentId={selectedIncident?.incidentId ?? null}
          onSelectIncident={onSelectIncident}
          nowMs={nowMs}
        />
      )}

      {activeTab === 'stats' && (
        <SqlStatsView
          stats={stats}
          profile={profile}
          onProfileChange={onProfileChange}
          wsOfflineSim={wsOfflineSim}
          onToggleWsOffline={onToggleWsOffline}
        />
      )}

      {activeTab === 'units' && (
        <UnitsListView operators={operators} onFocusUnit={onFocusUnit} />
      )}

      {/* Pinned 16px concentric MySQL TX read-only footer */}
      <PinnedTxFooter
        incident={selectedIncident}
        etaSeconds={selectedEtaSeconds}
        operators={operators}
        stats={stats}
        nowMs={nowMs}
      />
    </aside>
  );
}
