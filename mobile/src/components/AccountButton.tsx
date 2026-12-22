import { router } from 'expo-router';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { makeStyles, sizes, useTheme } from '@/theme';

type Props = {
  /** Over a map: drop shadow instead of a border (Penpot operator screens). */
  floating?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Penpot "account button": 44px white circle with a person icon. Opens the account sheet. */
export function AccountButton({ floating = false, style }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => router.push('/account')}
      accessibilityRole="button"
      accessibilityLabel="Account"
      style={({ pressed }) => [styles.button, floating ? styles.floating : styles.bordered, pressed && styles.pressed, style]}>
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Circle cx={12} cy={8} r={4} stroke={colors.ink} strokeWidth={2} />
        <Path d="M4 21c0-3.31 3.58-6 8-6s8 2.69 8 6" stroke={colors.ink} strokeWidth={2} strokeLinecap="round" />
      </Svg>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  button: {
    width: sizes.iconButton,
    height: sizes.iconButton,
    borderRadius: sizes.iconButton / 2,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bordered: { borderWidth: 1, borderColor: colors.border },
  floating: { boxShadow: colors.floatingShadow },
  pressed: { opacity: 0.7 },
}));
