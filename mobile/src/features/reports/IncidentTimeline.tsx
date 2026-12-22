import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { clockTime } from '@/lib/format';
import type { Incident } from '@/lib/types';
import { fonts, makeStyles, radii, spacing, type, useTheme } from '@/theme';

type StepState = 'done' | 'current' | 'todo';

interface Step {
  label: string;
  state: StepState;
  /** A time for done steps, a short blue note for the current one. */
  meta: string | null;
}

/** Reported → Unit assigned → Unit arriving → Resolved, from the incident's timestamps. */
function steps(incident: Incident): Step[] {
  const { status, reportedAt, assignedAt, arrivedAt, resolvedAt, operatorName } = incident;
  const done = (iso: string | null) => (iso ? clockTime(iso) : null);

  return [
    { label: 'Reported', state: 'done', meta: done(reportedAt) },
    assignedAt
      ? // Penpot: "14:02 · SWAT-014", with the operator's name in place of the unit code
        { label: 'Unit assigned', state: 'done', meta: [done(assignedAt), operatorName].filter(Boolean).join(' · ') }
      : { label: 'Unit assigned', state: 'current', meta: 'Waiting for a free unit' },
    arrivedAt
      ? { label: 'Unit arrived', state: 'done', meta: done(arrivedAt) }
      : status === 'ASSIGNED'
        ? { label: 'Unit arriving', state: 'current', meta: 'On the way' }
        : { label: 'Unit arriving', state: 'todo', meta: null },
    resolvedAt
      ? { label: 'Resolved', state: 'done', meta: done(resolvedAt) }
      : status === 'ARRIVED'
        ? { label: 'Resolved', state: 'current', meta: 'Unit on scene' }
        : { label: 'Resolved', state: 'todo', meta: null },
  ];
}

/** Penpot "timeline card". */
export function IncidentTimeline({ incident }: { incident: Incident }) {
  const styles = useStyles();
  const list = steps(incident);

  return (
    <View style={styles.card}>
      {list.map((step, i) => {
        const next = list[i + 1];
        const isLast = !next;
        return (
          <View
            key={step.label}
            style={[styles.row, isLast && styles.lastRow]}
            accessible
            accessibilityLabel={`${step.label}${step.state === 'todo' ? ', not yet' : ''}${step.meta ? `, ${step.meta}` : ''}`}>
            <View style={styles.rail}>
              <Dot state={step.state} />
              {!isLast && <View style={[styles.line, next.state !== 'todo' && styles.lineDone]} />}
            </View>
            <View style={styles.text}>
              <Text style={step.state === 'todo' ? styles.labelTodo : styles.label}>{step.label}</Text>
              {!!step.meta && (
                <Text style={[styles.meta, step.state === 'current' && styles.metaCurrent]}>{step.meta}</Text>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Dot({ state }: { state: StepState }) {
  const styles = useStyles();
  const { colors } = useTheme();
  if (state === 'done') {
    return (
      <View style={[styles.dot, styles.dotDone]}>
        <Svg width={12} height={12} viewBox="0 0 12 12" fill="none">
          <Path d="M3 6.2 L5.2 8.3 L9.5 3.8" stroke={colors.white} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
    );
  }
  if (state === 'current') {
    return (
      <View style={styles.dot}>
        <View style={styles.ring} />
        <View style={styles.dotCurrent} />
      </View>
    );
  }
  return <View style={[styles.dot, styles.dotTodo]} />;
}

const DOT = 16;

const useStyles = makeStyles((colors) => ({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderCurve: 'continuous',
    paddingTop: 17,
    paddingBottom: 12,
    paddingLeft: 19,
    paddingRight: spacing.lg,
  },
  row: { flexDirection: 'row', gap: 16, minHeight: 46 },
  lastRow: { minHeight: 0, paddingBottom: spacing.lg },
  rail: { width: DOT, alignItems: 'center', paddingTop: 4 },
  line: { width: 2, flex: 1, backgroundColor: colors.border, marginTop: 2, marginBottom: -2 },
  lineDone: { backgroundColor: colors.green },
  text: { flex: 1, gap: 2, paddingBottom: 10 },
  label: { ...type.subheadStrong, color: colors.ink },
  labelTodo: { fontFamily: fonts.sans500, fontSize: 15, lineHeight: 18, color: colors.textMuted },
  meta: { ...type.monoSmall, color: colors.textMuted },
  metaCurrent: { color: colors.blueDark },

  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, alignItems: 'center', justifyContent: 'center' },
  dotDone: { backgroundColor: colors.green },
  dotTodo: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border },
  ring: { position: 'absolute', width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(37, 99, 235, 0.18)' },
  dotCurrent: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.blue },
}));
