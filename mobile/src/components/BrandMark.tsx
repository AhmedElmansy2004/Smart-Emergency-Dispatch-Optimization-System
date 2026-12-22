import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { makeStyles, radii, useTheme } from '@/theme';

/** Red shield with an exclamation mark in a tinted 56px tile (Penpot "brand / tile" + "brand / mark"). */
export function BrandMark() {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.tile} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={32} height={32} viewBox="0 0 32 32">
        <Path
          d="M16 3.333 L26.667 7.333 V15.333 C26.667 22 22 26.667 16 28.667 C10 26.667 5.333 22 5.333 15.333 V7.333 Z"
          fill={colors.red}
        />
        <Path d="M16 10 V16.667" stroke={colors.white} strokeWidth={2.2} strokeLinecap="round" />
        <Circle cx={16} cy={21.333} r={1.733} fill={colors.white} />
      </Svg>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  tile: {
    width: 56,
    height: 56,
    borderRadius: radii.tile,
    borderCurve: 'continuous',
    backgroundColor: colors.redTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
