/**
 * Design tokens, taken from Penpot "01— Design System V2".
 * Where PROMPTS.md and Penpot disagree, Penpot wins.
 *
 * Colors come in a light and a dark palette and follow the phone's appearance setting. Read them with
 * useTheme() inside components, or build a style sheet with makeStyles(); never at module level.
 */
import { StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

import type { Severity } from '@/lib/types';

const lightColors = {
  ink: '#141518',
  inkButton: '#181a1f', // primary (black) button fill
  onInkButton: '#ffffff', // text on the primary button
  background: '#faf9f6',
  surface: '#ffffff',
  border: '#e4e2dc',
  textSecondary: '#4b5059', // field labels, section labels, subtitles
  textMuted: '#636973', // meta text, counters, inactive tabs
  track: '#efeee9', // segmented control track

  red: '#dc2626',
  redTint: '#fef2f2',
  redDark: '#991b1b',
  critical: '#991b1b', // severity 5 dot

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
  mapStreet: '#ffffff',
  mapCredit: 'rgba(255, 255, 255, 0.7)', // behind "© OpenStreetMap"
  mapCreditText: '#4b5059',

  white: '#ffffff',

  /** Box shadow used on floating elements (status chip, sheet, account button, banner). */
  floatingShadow: '0px 4px 16px rgba(0, 0, 0, 0.1)',
};

export type Colors = typeof lightColors;

/**
 * Not in Penpot: the same hues on dark surfaces. "Dark" text colors (redDark, blueDark…) become light
 * ones, because they're the readable text color on their tint.
 */
const darkColors: Colors = {
  ink: '#f2f1ed',
  inkButton: '#f2f1ed',
  onInkButton: '#141518',
  background: '#111214',
  surface: '#1c1e22',
  border: '#30333a',
  textSecondary: '#b6bac2',
  textMuted: '#8f949d',
  track: '#25272c',

  red: '#ef4444',
  redTint: '#3b1618',
  redDark: '#fca5a5',
  critical: '#b91c1c',

  blue: '#3b82f6',
  blueTint: '#172340',
  blueDark: '#93c5fd',

  green: '#10b981',
  greenTint: '#0f2e25',
  greenDark: '#6ee7b7',
  greenButton: '#047857',

  amber: '#eab308',
  amberTint: '#33290c',
  amberDark: '#fde047',

  orange: '#f97316',
  orangeTint: '#38200e',
  orangeDark: '#fdba74',

  // Maps stay light in dark mode.
  mapWater: lightColors.mapWater,
  mapLand: lightColors.mapLand,
  mapPark: lightColors.mapPark,
  mapLabel: lightColors.mapLabel,
  mapStreet: lightColors.mapStreet,
  mapCredit: lightColors.mapCredit,
  mapCreditText: lightColors.mapCreditText,

  white: '#ffffff',

  floatingShadow: '0px 4px 16px rgba(0, 0, 0, 0.5)',
};

/** dot = marker color, tint = pill background, text = pill text */
export type Tone = 'neutral' | 'red' | 'amber' | 'orange' | 'blue' | 'green';
type Swatch = { dot: string; tint: string; text: string };

export type { Severity };

function buildTheme(colors: Colors, dark: boolean) {
  const tones: Record<Tone, Swatch> = {
    neutral: { dot: colors.textMuted, tint: colors.track, text: colors.textSecondary },
    red: { dot: colors.red, tint: colors.redTint, text: colors.redDark },
    amber: { dot: colors.amber, tint: colors.amberTint, text: colors.amberDark },
    orange: { dot: colors.orange, tint: colors.orangeTint, text: colors.orangeDark },
    blue: { dot: colors.blue, tint: colors.blueTint, text: colors.blueDark },
    green: { dot: colors.green, tint: colors.greenTint, text: colors.greenDark },
  };
  /** Dot colors from the Report screen's severity picker; pill colors from My reports. */
  const severities: Record<Severity, Swatch & { label: string }> = {
    1: { label: 'Low', ...tones.neutral },
    2: { label: 'Minor', ...tones.amber },
    3: { label: 'Moderate', ...tones.orange },
    4: { label: 'High', ...tones.red },
    5: { label: 'Critical', ...tones.red, dot: colors.critical },
  };
  return { dark, colors, tones, severities };
}

export type Theme = ReturnType<typeof buildTheme>;

const lightTheme = buildTheme(lightColors, false);
const darkTheme = buildTheme(darkColors, true);

/** The palette for the phone's current appearance; re-renders when it changes. */
export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? darkTheme : lightTheme;
}

/**
 * A style sheet that depends on the palette. Each palette's sheet is built once and reused.
 *
 *   const useStyles = makeStyles((colors) => ({ title: { color: colors.ink } }));
 *   function Screen() { const styles = useStyles(); … }
 */
export function makeStyles<T extends Record<string, ViewStyle | TextStyle | ImageStyle>>(build: (colors: Colors) => T) {
  const sheets = new Map<Theme, T>();
  return function useStyles(): T {
    const theme = useTheme();
    let sheet = sheets.get(theme);
    if (!sheet) {
      sheet = StyleSheet.create(build(theme.colors));
      sheets.set(theme, sheet);
    }
    return sheet;
  };
}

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
