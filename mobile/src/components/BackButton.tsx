import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { fonts, useTheme } from '@/theme';

type Props = {
  onPress: () => void;
  /** With a label ("My reports"), it's the blue iOS-style back link; without, a black chevron. */
  label?: string;
  style?: StyleProp<ViewStyle>;
};

/** Penpot "nav / back". */
export function BackButton({ onPress, label, style }: Props) {
  const { colors } = useTheme();
  const color = label ? colors.blueDark : colors.ink;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label ? `Back to ${label}` : 'Back'}
      hitSlop={10}
      style={({ pressed }) => [label ? styles.withLabel : styles.button, pressed && styles.pressed, style]}>
      {label ? (
        <>
          <Svg width={22} height={22} viewBox="0 0 22 22">
            <Path d="M13 4 L6 11.5 L13 19" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
          <Text style={[styles.label, { color }]}>{label}</Text>
        </>
      ) : (
        <Svg width={28} height={28} viewBox="0 0 28 28">
          <Path d="M17 5 L8 14.5 L17 24" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 28, height: 28, marginLeft: -8 },
  withLabel: { flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: -10, alignSelf: 'flex-start' },
  label: { fontFamily: fonts.sans500, fontSize: 17, lineHeight: 21 },
  pressed: { opacity: 0.5 },
});
