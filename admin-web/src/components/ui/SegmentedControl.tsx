export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

/**
 * Concept 1 Concentric Segmented Control (12px track, 9px elevated active pill)
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
        gap: 4,
        height: 38,
        padding: 4,
        borderRadius: 'var(--radius-segment)',
        background: 'var(--bg-segment)'
      }}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: 30,
              padding: '0 8px',
              borderRadius: 'var(--radius-segment-item)',
              background: active ? 'var(--bg-elevated)' : 'transparent',
              color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
              boxShadow: active ? 'var(--shadow-card)' : 'none',
              fontSize: 12,
              fontWeight: active ? 600 : 500,
              whiteSpace: 'nowrap',
              transition: 'all 160ms var(--ease-apple)'
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
