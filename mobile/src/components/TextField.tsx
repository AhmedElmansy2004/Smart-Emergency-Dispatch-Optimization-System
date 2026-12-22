import { useState, type ComponentRef, type Ref } from 'react';
import { StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { colors, radii, sizes, spacing, type } from '@/theme';

/** What a ref on TextField points to (the inner TextInput), e.g. for .focus(). */
export type TextFieldHandle = ComponentRef<typeof TextInput>;

type Props = TextInputProps & {
  label: string;
  error?: string | null;
  /** Shows "n / maxLength" in the bottom-right corner (used by the description box). */
  showCounter?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  ref?: Ref<TextFieldHandle>;
};

/** Label above a rounded white input. Border turns black on focus and red on error. */
export function TextField({ label, error, showCounter, containerStyle, multiline, maxLength, value, style, onFocus, onBlur, ...rest }: Props) {
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.red : focused ? colors.ink : colors.border;
  const borderWidth = error || focused ? 1.5 : 1;

  return (
    <View style={[styles.container, containerStyle]}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, multiline && styles.boxMultiline, { borderColor, borderWidth }]}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.ink}
          multiline={multiline}
          maxLength={maxLength}
          value={value}
          textAlignVertical={multiline ? 'top' : 'center'}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[multiline ? styles.inputMultiline : styles.input, style]}
          {...rest}
        />
        {showCounter && maxLength != null && (
          <Text style={styles.counter}>
            {value?.length ?? 0} / {maxLength}
          </Text>
        )}
      </View>
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignSelf: 'stretch', gap: spacing.xs },
  label: { ...type.label, color: colors.textSecondary },
  box: {
    minHeight: sizes.input,
    borderRadius: radii.input,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  boxMultiline: { minHeight: 104 },
  input: {
    ...type.body,
    color: colors.ink,
    height: sizes.input - 2,
    paddingHorizontal: 16,
    paddingVertical: 0,
  },
  inputMultiline: {
    ...type.bodyLoose,
    color: colors.ink,
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 13,
    paddingBottom: 30,
  },
  counter: {
    ...type.monoSmall,
    color: colors.textMuted,
    position: 'absolute',
    right: 12,
    bottom: 9,
  },
  error: { ...type.footnote, color: colors.red },
});
