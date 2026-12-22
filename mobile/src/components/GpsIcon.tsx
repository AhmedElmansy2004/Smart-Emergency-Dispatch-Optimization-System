import type { StyleProp, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors } from '@/theme';

/** Penpot "icon / gps" and "icon / sharing": a navigation arrow. */
export function GpsIcon({ size = 20, color = colors.green, style }: { size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none" style={style}>
      <Path
        d="M17.083 2.917 L2.917 8.75 L9.167 10.833 L11.25 17.083 Z"
        stroke={color}
        strokeWidth={2 * (20 / size)}
        strokeLinejoin="round"
      />
    </Svg>
  );
}
