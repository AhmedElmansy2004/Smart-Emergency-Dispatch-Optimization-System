/**
 * Bottom-right 14px Floating Liquid Glass Zoom Pill (ASCII + / - / 1:1)
 */
export function ZoomControls({
  onZoomIn,
  onZoomOut,
  onReset
}: {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
}) {
  return (
    <div
      className="liquid-glass-strong"
      role="group"
      aria-label="Map zoom controls"
      style={{
        position: 'absolute',
        right: 20,
        bottom: 24,
        zIndex: 10,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        width: 44,
        padding: '4px 0',
        borderRadius: 'var(--radius-row)',
        boxShadow: 'var(--shadow-pill)'
      }}
    >
      <button
        type="button"
        onClick={onZoomIn}
        aria-label="Zoom in"
        className="mono"
        style={{
          width: 44,
          height: 36,
          display: 'grid',
          placeItems: 'center',
          fontSize: 16,
          fontWeight: 600,
          color: 'var(--text-primary)'
        }}
      >
        +
      </button>
      <span aria-hidden="true" style={{ width: 26, height: 1, background: 'var(--border-default)' }} />
      <button
        type="button"
        onClick={onZoomOut}
        aria-label="Zoom out"
        className="mono"
        style={{
          width: 44,
          height: 36,
          display: 'grid',
          placeItems: 'center',
          fontSize: 16,
          fontWeight: 600,
          color: 'var(--text-primary)'
        }}
      >
        -
      </button>
      <span aria-hidden="true" style={{ width: 26, height: 1, background: 'var(--border-default)' }} />
      <button
        type="button"
        onClick={onReset}
        aria-label="Reset view to Alexandria operational zone"
        className="mono"
        style={{
          width: 44,
          height: 36,
          display: 'grid',
          placeItems: 'center',
          fontSize: 11,
          fontWeight: 600,
          color: 'var(--text-primary)'
        }}
      >
        1:1
      </button>
    </div>
  );
}
