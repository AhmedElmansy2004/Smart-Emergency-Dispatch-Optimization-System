import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, radii, spacing } from '@/theme';

/**
 * Penpot "sheet": the white panel docked at the bottom of the operator map,
 * with 28px top corners, a grabber and a soft shadow.
 */
export function MapSheet({ children }: { children: ReactNode }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    // Penpot leaves 42px above the home indicator; phones without one (iPhone SE) get a plain 24px margin.
    <View style={[styles.sheet, { paddingBottom: insets.bottom ? insets.bottom + 42 : spacing.xl }]}>
      <View style={styles.grabber} />
      {children}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    boxShadow: colors.floatingShadow,
    paddingHorizontal: spacing.xl,
    paddingTop: 26,
  },
  grabber: {
    position: 'absolute',
    top: 8,
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
  },
}));
