import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { incidentCode } from '@/lib/format';
import type { Incident } from '@/lib/types';
import { makeStyles, radii, type, useTheme } from '@/theme';

type Props = {
  incident: Incident;
  /** "1.2 km", once the route is known. */
  distance: string | null;
  top: number;
  onDismiss: () => void;
};

/** Penpot "push banner": "New incident assigned · INC-4091 · S4 · 1.2 km away". Tap to hide. */
export function AssignmentBanner({ incident, distance, top, onDismiss }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [enter] = useState(() => new Animated.Value(0));
  const code = incidentCode(incident.incidentId);
  const body = [code, `S${incident.severity}`, distance && `${distance} away`].filter(Boolean).join(' · ');

  useEffect(() => {
    Animated.spring(enter, { toValue: 1, useNativeDriver: true, bounciness: 4 }).start();
    AccessibilityInfo.announceForAccessibility(`New incident assigned. ${body}`);
    // Announce once per incident, not on every distance update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incident.incidentId]);

  return (
    <Animated.View
      style={[
        styles.wrap,
        { top },
        { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }] },
      ]}>
      <Pressable
        onPress={onDismiss}
        style={({ pressed }) => [styles.banner, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityHint="Hides this banner">
        <View style={styles.iconTile}>
          <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
            <Path d="M12 4 L21 19.5 H3 Z" fill={colors.red} stroke={colors.red} strokeWidth={2} strokeLinejoin="round" />
            <Path d="M12 10 V14" stroke={colors.white} strokeWidth={2} strokeLinecap="round" />
            <Circle cx={12} cy={16.8} r={1} fill={colors.white} />
          </Svg>
        </View>
        <View style={styles.text}>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={1}>
              New incident assigned
            </Text>
            <Text style={styles.time}>now</Text>
          </View>
          <Text style={styles.body} numberOfLines={1}>
            {body}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { position: 'absolute', left: 16, right: 16 },
  banner: {
    height: 72,
    borderRadius: radii.banner,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    boxShadow: colors.floatingShadow,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
  },
  pressed: { opacity: 0.85 },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.redTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 6 },
  title: { ...type.subheadStrong, color: colors.ink, flex: 1 },
  time: { ...type.caption, fontFamily: type.footnote.fontFamily, color: colors.textMuted },
  body: { ...type.mono, color: colors.textSecondary },
}));
