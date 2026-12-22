import type { ColorValue } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/theme';

/**
 * Penpot "tab icon / Report" and "tab icon / My reports", drawn on a 26px grid so they look the same
 * on iOS and Android. Active icons are filled in the tint color with a white glyph; inactive ones are outlined.
 */
export type IconName = 'report' | 'reports';

type Props = {
  name: IconName;
  focused: boolean;
  color: ColorValue;
  size?: number;
};

export function Icon({ name, focused, color, size = 26 }: Props) {
  const { colors } = useTheme();
  const glyph = focused ? colors.white : color;
  return (
    <Svg width={size} height={size} viewBox="0 0 26 26" fill="none">
      {name === 'report' ? (
        <>
          <Path
            d="M13 4 L23.3 21.9 H2.7 Z"
            fill={focused ? color : 'none'}
            stroke={color}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <Path d="M13 10.5 V15.4" stroke={glyph} strokeWidth={2} strokeLinecap="round" />
          <Circle cx={13} cy={18.5} r={1.3} fill={glyph} />
        </>
      ) : (
        <>
          <Rect x={3} y={3} width={20} height={20} rx={4} fill={focused ? color : 'none'} stroke={color} strokeWidth={2} />
          <Path
            d="M8.7 9.2 H17.3 M8.7 13 H17.3 M8.7 16.8 H14.1"
            stroke={glyph}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </>
      )}
    </Svg>
  );
}
