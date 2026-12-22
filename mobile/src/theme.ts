/**
 * Design tokens, taken from Penpot "01— Design System V2".
 * Where PROMPTS.md and Penpot disagree, Penpot wins.
 */
import type { TextStyle } from 'react-native';

import type { Severity } from '@/lib/types';

export const colors = {
  ink: '#141518',
  inkButton: '#181a1f', // primary (black) button fill
  background: '#faf9f6',
  surface: '#ffffff',
  border: '#e4e2dc',
  textSecondary: '#4b5059', // field labels, section labels, subtitles
  textMuted: '#636973', // meta text, counters, inactive tabs
  track: '#efeee9', // segmented control track

  red: '#dc2626',
  redTint: '#fef2f2',
  redDark: '#991b1b',

  blue: '#2563eb',
  blueTint: '#eff6ff',
  blueDark: '#1e40af', // links and blue text

  green: '#059669',
  greenTint: '#ecfdf5',
  greenDark: '#065f46',
  greenButton: '#047857', // "Mark resolved"

  amber: '#ca8a04',
  amberTint: '#fefce8',
  amberDark: '#854d0e',

  orange: '#ea580c',
  orangeTint: '#fff7ed',
  orangeDark: '#9a3412',

  mapWater: '#cfe0ea',
  mapLand: '#ece9e1',
  mapPark: '#dfe8d3',
  mapLabel: '#5b7a8c',

  white: '#ffffff',
} as const;

/** dot = marker color, tint = pill background, text = pill text */
export type Tone = 'neutral' | 'red' | 'amber' | 'orange' | 'blue' | 'green';

export const tones: Record<Tone, { dot: string; tint: string; text: string }> = {
  neutral: { dot: colors.textMuted, tint: colors.track, text: colors.textSecondary },
  red: { dot: colors.red, tint: colors.redTint, text: colors.redDark },
  amber: { dot: colors.amber, tint: colors.amberTint, text: colors.amberDark },
  orange: { dot: colors.orange, tint: colors.orangeTint, text: colors.orangeDark },
  blue: { dot: colors.blue, tint: colors.blueTint, text: colors.blueDark },
  green: { dot: colors.green, tint: colors.greenTint, text: colors.greenDark },
};

export type { Severity };

/** Dot colors from the Report screen's severity picker; pill colors from My reports. */
export const severities: Record<Severity, { label: string; dot: string; tint: string; text: string }> = {
  1: { label: 'Low', dot: colors.textMuted, tint: colors.track, text: colors.textSecondary },
  2: { label: 'Minor', dot: colors.amber, tint: colors.amberTint, text: colors.amberDark },
  3: { label: 'Moderate', dot: colors.orange, tint: colors.orangeTint, text: colors.orangeDark },
  4: { label: 'High', dot: colors.red, tint: colors.redTint, text: colors.redDark },
  5: { label: 'Critical', dot: colors.redDark, tint: colors.redTint, text: colors.redDark },
};

export const radii = {
  input: 12,
  severityCard: 14,
  button: 14,
  card: 16,
  tile: 16,
  statusChip: 18,
  banner: 20,
  sheet: 28,
  pill: 999,
} as const;

export const spacing = {
  xxs: 4,
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24, // screen side padding
  xxl: 32,
} as const;

/** Box shadow used on floating elements (status chip, sheet, account button, banner). */
export const floatingShadow = '0px 4px 16px rgba(0, 0, 0, 0.1)';

/** Family names registered with useFonts in src/app/_layout.tsx. Use these instead of fontWeight. */
export const fonts = {
  sans400: 'IBMPlexSans_400Regular',
  sans500: 'IBMPlexSans_500Medium',
  sans600: 'IBMPlexSans_600SemiBold',
  sans700: 'IBMPlexSans_700Bold',
  mono400: 'IBMPlexMono_400Regular',
  mono500: 'IBMPlexMono_500Medium',
  mono600: 'IBMPlexMono_600SemiBold',
  mono700: 'IBMPlexMono_700Bold',
} as const;

const t = (fontFamily: string, fontSize: number, lineHeight = 1.2): TextStyle => ({
  fontFamily,
  fontSize,
  lineHeight: Math.round(fontSize * lineHeight),
});

/** Type scale. Monospace is for IDs, coordinates, counters and times. */
export const type = {
  largeTitle: t(fonts.sans700, 34), // "Report", "Log in"
  title2: t(fonts.sans700, 28),
  title3: t(fonts.sans700, 24), // sheet titles: "You're off duty"
  title4: t(fonts.sans700, 20),
  incidentTitle: t(fonts.sans600, 20, 1.3), // description as a headline
  headline: t(fonts.sans600, 17), // button labels
  body: t(fonts.sans400, 17), // inputs
  bodyLoose: t(fonts.sans400, 17, 1.3), // multi-line text box
  subhead: t(fonts.sans400, 15, 1.35), // subtitles, explanations
  subheadStrong: t(fonts.sans600, 15),
  link: t(fonts.sans500, 15),
  label: t(fonts.sans500, 13), // field and section labels, pill labels
  footnote: t(fonts.sans400, 13),
  footnoteStrong: t(fonts.sans600, 13),
  caption: t(fonts.sans500, 12),
  tab: t(fonts.sans500, 11),
  tabActive: t(fonts.sans600, 11),

  brand: t(fonts.mono600, 15), // "Rapid Response"
  severityNumber: t(fonts.mono700, 20),
  monoStatus: t(fonts.mono500, 14), // floating status chip
  monoLabel: t(fonts.mono600, 13), // "S4 High", unit code
  mono: t(fonts.mono400, 13), // "GPS · ±8 m", times
  monoSmall: t(fonts.mono400, 12), // "61 / 280"
} as const;

export const sizes = {
  button: 52,
  input: 50,
  pill: 26,
  statusChip: 36,
  iconButton: 44,
  severityCard: 64,
} as const;
