import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, floatingShadow, radii, severities, sizes, tones, type, type Severity, type Tone } from '@/theme';

type ChipProps = {
  label: string;
  tone?: Tone;
  /** Monospace label, used for severity codes like "S4 High". */
  mono?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** 26px tinted pill with a colored dot, e.g. "En route", "Waiting for a unit". */
export function Chip({ label, tone = 'neutral', mono = false, style }: ChipProps) {
  const c = tones[tone];
  return (
    <View style={[styles.pill, { backgroundColor: c.tint }, style]}>
      <View style={[styles.dot, { backgroundColor: c.dot }]} />
      <Text style={[mono ? type.monoLabel : type.label, { color: c.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

type SeverityChipProps = {
  severity: Severity;
  /** "S4 High" when true, "S4" when false. */
  showLabel?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Severity pill in the severity's own colors. */
export function SeverityChip({ severity, showLabel = false, style }: SeverityChipProps) {
  const s = severities[severity];
  return (
    <View
      accessibilityLabel={`Severity ${severity}, ${s.label}`}
      style={[styles.pill, { backgroundColor: s.tint }, style]}>
      <View style={[styles.dot, { backgroundColor: s.dot }]} />
      <Text style={[type.monoLabel, { color: s.text }]}>
        S{severity}
        {showLabel ? ` ${s.label}` : ''}
      </Text>
    </View>
  );
}

type StatusChipProps = {
  label: string;
  dotColor: string;
  style?: StyleProp<ViewStyle>;
};

/** Floating white 36px chip on top of the operator map, e.g. "On duty · Live". */
export function StatusChip({ label, dotColor, style }: StatusChipProps) {
  return (
    <View accessibilityRole="text" style={[styles.status, style]}>
      <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
      <Text style={[type.monoStatus, { color: colors.ink }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: sizes.pill,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingLeft: 10,
    paddingRight: 12,
  },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  status: {
    height: sizes.statusChip,
    borderRadius: radii.statusChip,
    backgroundColor: colors.surface,
    boxShadow: floatingShadow,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    paddingHorizontal: 14,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
});
