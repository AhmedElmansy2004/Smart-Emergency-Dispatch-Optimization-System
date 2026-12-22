import { ActivityIndicator, Pressable, StyleSheet, Text, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { radii, sizes, type, useTheme, type Colors } from '@/theme';

type Variant = 'primary' | 'danger' | 'dangerSoft' | 'success' | 'secondary';

const variants = (colors: Colors): Record<Variant, { bg: string; fg: string; border?: string }> => ({
  primary: { bg: colors.inkButton, fg: colors.onInkButton },
  danger: { bg: colors.red, fg: colors.white },
  success: { bg: colors.greenButton, fg: colors.white }, // "Mark resolved"
  dangerSoft: { bg: colors.redTint, fg: colors.redDark }, // "Log out"
  secondary: { bg: colors.surface, fg: colors.ink, border: colors.border },
});

type Props = Omit<PressableProps, 'style' | 'children'> & {
  label: string;
  variant?: Variant;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Full-width 52px button. primary = black, danger = red, dangerSoft = pale red, secondary = white with a hairline border. */
export function Button({ label, variant = 'primary', loading = false, disabled, style, ...rest }: Props) {
  const v = variants(useTheme().colors)[variant];
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: loading }}
      disabled={inactive}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: v.bg },
        v.border && { borderWidth: 1, borderColor: v.border },
        pressed && styles.pressed,
        disabled && !loading && styles.disabled,
        style,
      ]}
      {...rest}>
      {loading ? <ActivityIndicator color={v.fg} /> : <Text style={[type.headline, { color: v.fg }]}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: sizes.button,
    borderRadius: radii.button,
    borderCurve: 'continuous',
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.4 },
});
