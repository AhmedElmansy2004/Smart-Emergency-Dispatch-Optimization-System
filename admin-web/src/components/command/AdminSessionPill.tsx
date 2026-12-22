export function AdminSessionPill({
  name,
  onSignOut
}: {
  name: string;
  onSignOut: () => void;
}) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'AD';

  return (
    <div
      className="liquid-glass-strong"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        height: 40,
        padding: '0 14px 0 6px',
        borderRadius: 'var(--radius-pill)',
        boxShadow: 'var(--shadow-pill)',
        whiteSpace: 'nowrap'
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 28,
          height: 28,
          borderRadius: '50%',
          background: 'var(--action-primary-bg)',
          color: 'var(--action-primary-fg)',
          display: 'grid',
          placeItems: 'center',
          fontSize: 11,
          fontWeight: 700
        }}
      >
        {initials}
      </span>
      <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>Admin</span>
      <span aria-hidden="true" style={{ width: 1, height: 14, background: 'var(--border-default)' }} />
      <button
        type="button"
        onClick={onSignOut}
        style={{
          fontSize: 12,
          fontWeight: 500,
          color: 'var(--text-secondary)',
          height: 28,
          padding: '0 2px'
        }}
      >
        Sign out
      </button>
    </div>
  );
}
