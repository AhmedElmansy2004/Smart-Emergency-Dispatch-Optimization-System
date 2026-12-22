import { Text, View, type TextStyle } from 'react-native';

import { makeStyles, type } from '@/theme';

import { CheckIcon } from './CheckIcon';

const STEPS = ['Assigned', 'Arrived', 'Resolved'] as const;
const ALIGN: TextStyle['textAlign'][] = ['left', 'center', 'right'];

/**
 * Penpot "steps": Assigned → Arrived → Resolved. Steps before `current` are done (green check),
 * `current` is the next thing to do (blue), the rest are still to come (hollow).
 */
export function IncidentProgress({ current }: { current: 1 | 2 }) {
  const styles = useStyles();
  return (
    <View accessibilityLabel={`Progress: ${STEPS.slice(0, current).join(', ')} done. Next: ${STEPS[current]}.`}>
      <View style={styles.track}>
        <View style={[styles.done, { width: `${(current / 2) * 100}%` }]} />
      </View>
      <View style={styles.dots}>
        {STEPS.map((step, i) =>
          i < current ? (
            <View key={step} style={[styles.dot, styles.dotDone]}>
              <CheckIcon size={12} />
            </View>
          ) : (
            <View key={step} style={[styles.dot, i === current ? styles.dotCurrent : styles.dotTodo]} />
          ),
        )}
      </View>
      <View style={styles.labels}>
        {STEPS.map((step, i) => (
          <Text
            key={step}
            style={[
              styles.label,
              { textAlign: ALIGN[i] },
              i < current ? styles.labelDone : i === current ? styles.labelCurrent : styles.labelTodo,
            ]}>
            {step}
          </Text>
        ))}
      </View>
    </View>
  );
}

const DOT = 16;

const useStyles = makeStyles((colors) => ({
  track: {
    position: 'absolute',
    top: DOT / 2 - 1,
    left: DOT,
    right: DOT,
    height: 2,
    backgroundColor: colors.border,
  },
  done: { height: 2, backgroundColor: colors.green },
  dots: { flexDirection: 'row', justifyContent: 'space-between' },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, alignItems: 'center', justifyContent: 'center' },
  dotDone: { backgroundColor: colors.green },
  dotCurrent: { backgroundColor: colors.blue },
  dotTodo: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border },
  labels: { flexDirection: 'row', marginTop: 8 },
  label: { flex: 1 },
  labelDone: { ...type.footnoteStrong, color: colors.greenDark },
  labelCurrent: { ...type.footnoteStrong, color: colors.ink },
  labelTodo: { ...type.label, color: colors.textMuted },
}));
