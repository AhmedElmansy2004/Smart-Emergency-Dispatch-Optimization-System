import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';

import { makeStyles, useTheme } from '@/theme';

type Props = { color?: string };

/**
 * Penpot "gps / accuracy" + "gps / pin": a 22px dot with a white ring on a 52px tinted halo.
 * The halo pulses outward unless the user has asked for reduced motion.
 */
export function PulsingPin({ color: colorProp }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const color = colorProp ?? colors.red;
  const [pulse] = useState(() => new Animated.Value(0));
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.out(Easing.ease), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduceMotion]);

  return (
    <View style={styles.container} pointerEvents="none">
      <View style={[styles.halo, { backgroundColor: color, opacity: 0.15 }]} />
      {!reduceMotion && (
        <Animated.View
          style={[
            styles.halo,
            {
              backgroundColor: color,
              opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0] }),
              transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.6] }) }],
            },
          ]}
        />
      )}
      <View style={[styles.dot, { backgroundColor: color }]} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  halo: { ...StyleSheet.absoluteFill, borderRadius: 26 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 3, borderColor: colors.white },
}));
