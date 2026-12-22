import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles } from '@/theme';

/**
 * Penpot's drawn map (sea, corniche, a few streets). Shown while there is no position yet,
 * so the card doesn't flash an empty map.
 */
export function MapSketch({ style }: { style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return (
    <View style={[styles.land, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.sea} />
      <View style={styles.corniche} />
      <View style={styles.streetH} />
      <View style={[styles.streetV, { left: '26%' }]} />
      <View style={[styles.streetV, { left: '72.5%' }]} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  land: { ...StyleSheet.absoluteFill, backgroundColor: colors.mapLand, overflow: 'hidden' },
  sea: { position: 'absolute', top: 0, left: 0, right: 0, height: 34, backgroundColor: colors.mapWater },
  corniche: { position: 'absolute', top: 32, left: 0, right: 0, height: 8, backgroundColor: colors.mapStreet },
  streetH: { position: 'absolute', top: 96, left: 0, right: 0, height: 8, backgroundColor: colors.mapStreet },
  streetV: { position: 'absolute', top: 40, bottom: 0, width: 8, backgroundColor: colors.mapStreet },
}));
