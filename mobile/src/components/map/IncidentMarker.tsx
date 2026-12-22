import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { makeStyles, useTheme } from '@/theme';

/**
 * Penpot "incident / marker": a 28px red dot with a white ring and a warning glyph,
 * on a 48px tinted halo. Its center is the incident's position.
 */
export function IncidentMarker() {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.halo} pointerEvents="none">
      <View style={styles.marker}>
        <Svg width={14} height={14} viewBox="0 0 14 14" fill="none">
          <Path d="M7 2.2 L12.5 12 H1.5 Z" stroke={colors.white} strokeWidth={2} strokeLinejoin="round" />
          <Path d="M7 6 V8.6" stroke={colors.white} strokeWidth={2} strokeLinecap="round" />
          <Circle cx={7} cy={10.4} r={0.6} fill={colors.white} />
        </Svg>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  halo: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(220, 38, 38, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  marker: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.red,
    borderWidth: 3,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
