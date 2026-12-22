import { StyleSheet, View } from 'react-native';

import { makeStyles, useTheme } from '@/theme';

/**
 * Penpot "unit / you": the operator's own position. Grey when off duty;
 * blue with a 50px accuracy halo when on duty. Penpot drops the halo while driving to an incident.
 */
export function UnitDot({ live, halo = live }: { live: boolean; halo?: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.container} pointerEvents="none">
      {halo && <View style={styles.halo} />}
      <View style={[styles.dot, { backgroundColor: live ? colors.blue : colors.textMuted }]} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { width: 50, height: 50, alignItems: 'center', justifyContent: 'center' },
  halo: { ...StyleSheet.absoluteFill, borderRadius: 25, backgroundColor: 'rgba(37, 99, 235, 0.15)' },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 3, borderColor: colors.white },
}));
