import { useTheme } from '../../context/ThemeContext';

/**
 * Concept 1 Floating Liquid Glass Theme Toggle (120×40 pill: Light | Dark)
 * Matches Penpot "Control / Theme Toggle" across Login & Command Map screens.
 */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <div
      role="group"
      aria-label="Color appearance"
      className="liquid-glass-strong"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 2,
        height: 40,
        padding: 4,
        borderRadius: 'var(--radius-pill)',
        boxShadow: 'var(--shadow-pill)'
      }}
    >
      <button
        type="button"
        aria-pressed={!isDark}
        onClick={() => setTheme('light')}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 5,
          height: 32,
          padding: '0 10px',
          borderRadius: 'var(--radius-pill)',
          background: !isDark ? 'var(--bg-segment)' : 'transparent',
          color: !isDark ? 'var(--text-primary)' : 'var(--text-muted)',
          boxShadow: !isDark ? 'var(--shadow-card)' : 'none',
          fontSize: 11,
          fontWeight: !isDark ? 600 : 500,
          transition: 'all 160ms var(--ease-apple)'
        }}
      >
        <span
          aria-hidden="true"
          style={{
            width: 7,
            height: 7,
            borderRadius: '50%',
            background: !isDark ? 'var(--sev-3-solid)' : 'var(--text-muted)'
          }}
        />
        Light
      </button>

      <button
        type="button"
        aria-pressed={isDark}
        onClick={() => setTheme('dark')}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 5,
          height: 32,
          padding: '0 10px',
          borderRadius: 'var(--radius-pill)',
          background: isDark ? 'var(--bg-elevated)' : 'transparent',
          color: isDark ? 'var(--text-primary)' : 'var(--text-muted)',
          boxShadow: isDark ? 'var(--shadow-card)' : 'none',
          fontSize: 11,
          fontWeight: isDark ? 600 : 500,
          transition: 'all 160ms var(--ease-apple)'
        }}
      >
        <span
          aria-hidden="true"
          style={{
            width: 7,
            height: 7,
            borderRadius: '50%',
            background: isDark ? 'var(--route-active)' : 'var(--text-muted)'
          }}
        />
        Dark
      </button>
    </div>
  );
}
