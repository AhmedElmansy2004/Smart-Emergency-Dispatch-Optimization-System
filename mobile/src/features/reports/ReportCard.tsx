import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Chip, SeverityChip } from '@/components/Chip';
import { cardTime } from '@/lib/format';
import type { Incident } from '@/lib/types';
import { makeStyles, radii, spacing, type, useTheme } from '@/theme';

import { STATUS_PILL, statusLine } from './status';

type Props = { incident: Incident; now: number; onPress: () => void };

/** Penpot "report card": severity and status pills, time, description, status line, chevron. */
export function ReportCard({ incident, now, onPress }: Props) {
  const styles = useStyles();
  const { severities } = useTheme();
  const pill = STATUS_PILL[incident.status];
  const line = statusLine(incident, now);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Severity ${incident.severity}, ${severities[incident.severity].label}. ${pill.label}. ${incident.description}. ${line.text}.`}
      accessibilityHint="Opens the incident status"
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.top}>
        <SeverityChip severity={incident.severity} />
        <Chip label={pill.label} tone={pill.tone} style={styles.statusPill} />
        <Text style={styles.time}>{cardTime(incident.reportedAt, now)}</Text>
      </View>

      <View style={styles.body}>
        <View style={styles.bodyText}>
          <Text style={styles.description} numberOfLines={2}>
            {incident.description}
          </Text>
          <Text style={[styles.meta, line.highlight && styles.metaHighlight]}>{line.text}</Text>
        </View>
        <Chevron />
      </View>
    </Pressable>
  );
}

function Chevron() {
  const { colors } = useTheme();
  return (
    <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
      <Path d="M6 3 L11 8.5 L6 14" stroke={colors.textMuted} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderCurve: 'continuous',
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    paddingLeft: spacing.lg,
    paddingRight: 10,
  },
  pressed: { backgroundColor: colors.background },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingRight: 6 },
  statusPill: { flexShrink: 1 },
  time: { ...type.mono, color: colors.textMuted, marginLeft: 'auto' },
  body: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 12 },
  bodyText: { flex: 1, gap: 16 },
  description: { ...type.bodyLoose, color: colors.ink },
  meta: { ...type.label, color: colors.textSecondary },
  metaHighlight: { color: colors.blueDark },
}));
