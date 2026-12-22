import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/theme';

/** White check mark from Penpot's step dots (12px) and the resolved badge (24px). */
export function CheckIcon({ size }: { size: 12 | 24 }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 12.5 L9.5 17 L19 7"
        stroke={colors.white}
        strokeWidth={size === 12 ? 5.2 : 2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
