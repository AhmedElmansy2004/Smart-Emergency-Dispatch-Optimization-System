import { Pressable, Text, View } from 'react-native';

import { fonts, makeStyles } from '@/theme';

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
  disabled?: boolean;
};

/** Penpot "role / segmented track": grey 40px track, selected option on a white pill. */
export function SegmentedControl<T extends string>({ options, value, onChange, accessibilityLabel, disabled }: Props<T>) {
  const styles = useStyles();
  return (
    <View style={styles.track} accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled }}
            style={({ pressed }) => [styles.segment, selected && styles.selected, pressed && !selected && styles.pressed]}>
            <Text style={[styles.label, selected ? styles.labelSelected : styles.labelIdle]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  track: {
    flexDirection: 'row',
    height: 40,
    padding: 2,
    borderRadius: 12,
    borderCurve: 'continuous',
    backgroundColor: colors.track,
  },
  segment: { flex: 1, borderRadius: 10, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: colors.surface, boxShadow: colors.floatingShadow },
  pressed: { opacity: 0.6 },
  label: { fontSize: 15, lineHeight: 18 },
  labelSelected: { fontFamily: fonts.sans600, color: colors.ink },
  labelIdle: { fontFamily: fonts.sans500, color: colors.textSecondary },
}));
