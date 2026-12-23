import { useState } from 'react';

interface LegendItem {
  label: string;
  color: string;
  kind?: 'dot' | 'line';
}

const UNIT_ITEMS: LegendItem[] = [
  { label: 'Available', color: 'var(--unit-available-solid)' },
  { label: 'Busy', color: 'var(--unit-busy-solid)' },
  { label: 'Off duty', color: 'var(--unit-offduty-solid)' }
];

const SEVERITY_ITEMS: LegendItem[] = [
  { label: 'S5 Critical', color: 'var(--sev-5-solid)' },
  { label: 'S4 High', color: 'var(--sev-4-solid)' },
  { label: 'S3 Med', color: 'var(--sev-3-solid)' },
  { label: 'S2 Low', color: 'var(--sev-2-solid)' },
  { label: 'S1 Minor', color: 'var(--sev-1-solid)' }
];

const ROUTE_ITEMS: LegendItem[] = [
  { label: 'Active route', color: 'var(--route-active)', kind: 'line' }
];

function Swatch({ color, kind = 'dot' }: { color: string; kind?: 'dot' | 'line' }) {
  if (kind === 'line') {
    return (
      <span
        aria-hidden="true"
        style={{
          width: 14,
          height: 3.5,
          borderRadius: 9999,
          background: color,
          flexShrink: 0
        }}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{
        width: 10,
        height: 10,
        borderRadius: '50%',
        background: color,
        border: '1.5px solid var(--bg-surface)',
        boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.08)',
        flexShrink: 0
      }}
    />
  );
}

function LegendGroup({ title, items }: { title: string; items: LegendItem[] }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>{title}</span>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        {items.map((item) => (
          <span
            key={item.label}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 11,
              fontWeight: 500,
              color: 'var(--text-primary)',
              whiteSpace: 'nowrap'
            }}
          >
            <Swatch color={item.color} kind={item.kind} />
            <span>{item.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * Floating Bottom Liquid Glass Color Code Legend (Concept 1)
 * Explains unit status pins, incident severity 1–5 beacons, and active road route colors.
 */
export function MapColorLegend() {
  const [collapsed, setCollapsed] = useState(false);

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        aria-label="Show map color legend"
        className="liquid-glass-strong"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          height: 36,
          padding: '0 14px',
          borderRadius: 'var(--radius-pill)',
          boxShadow: 'var(--shadow-pill)',
          fontSize: 12,
          fontWeight: 600,
          color: 'var(--text-primary)',
          whiteSpace: 'nowrap'
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }} aria-hidden="true">
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--unit-available-solid)' }} />
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--unit-busy-solid)' }} />
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--sev-5-solid)' }} />
        </span>
        <span>Color legend</span>
      </button>
    );
  }

  return (
    <section
      aria-label="Map color code legend"
      className="liquid-glass-strong"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexWrap: 'wrap',
        gap: '8px 14px',
        minHeight: 40,
        maxWidth: '100%',
        padding: '8px 16px',
        borderRadius: 20,
        boxShadow: 'var(--shadow-pill)'
      }}
    >
      <LegendGroup title="Units" items={UNIT_ITEMS} />
      <span aria-hidden="true" style={{ width: 1, height: 14, background: 'var(--border-default)' }} />
      <LegendGroup title="Incidents" items={SEVERITY_ITEMS} />
      <span aria-hidden="true" style={{ width: 1, height: 14, background: 'var(--border-default)' }} />
      <LegendGroup title="Route" items={ROUTE_ITEMS} />
      <span aria-hidden="true" style={{ width: 1, height: 14, background: 'var(--border-default)' }} />
      <button
        type="button"
        onClick={() => setCollapsed(true)}
        aria-label="Hide map color legend"
        style={{
          fontSize: 11,
          fontWeight: 600,
          color: 'var(--text-secondary)',
          padding: '2px 4px',
          whiteSpace: 'nowrap'
        }}
      >
        Hide
      </button>
    </section>
  );
}
