import { Pressable, Text, View } from 'react-native';

import { makeStyles, radii, type Severity, sizes, type, useTheme } from '@/theme';

const LEVELS: Severity[] = [1, 2, 3, 4, 5];

type Props = {
  value: Severity | null;
  onChange: (severity: Severity) => void;
  disabled?: boolean;
};

/** The five severity cards from the Report screen. */
export function SeverityPicker({ value, onChange, disabled }: Props) {
  const styles = useStyles();
  const { colors, severities } = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={styles.row}>
      {LEVELS.map((level) => {
        const s = severities[level];
        const selected = value === level;
        return (
          <Pressable
            key={level}
            accessibilityRole="radio"
            accessibilityLabel={`${level}, ${s.label}`}
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(level)}
            style={({ pressed }) => [
              styles.card,
              selected && { backgroundColor: s.tint, borderColor: s.dot, borderWidth: 2, paddingTop: 9 },
              pressed && styles.pressed,
            ]}>
            <View style={[styles.dot, { backgroundColor: s.dot }]} />
            <Text style={[type.severityNumber, { color: selected ? s.text : colors.ink }]}>{level}</Text>
            <Text
              style={[selected ? type.tabActive : type.tab, { color: selected ? s.text : colors.textSecondary }]}
              numberOfLines={1}>
              {s.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', gap: 10 },
  card: {
    flex: 1,
    height: sizes.severityCard,
    borderRadius: radii.severityCard,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    paddingTop: 10,
  },
  dot: { width: 7, height: 7, borderRadius: 3.5, marginBottom: 2 },
  pressed: { opacity: 0.7 },
}));
