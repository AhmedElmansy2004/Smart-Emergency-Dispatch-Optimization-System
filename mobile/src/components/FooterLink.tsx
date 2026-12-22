import { Pressable, Text } from 'react-native';

import { fonts, makeStyles, type } from '@/theme';

type Props = { prompt: string; action: string; onPress: () => void };

/** Centered "Prompt?  Action" line under the auth buttons, e.g. "New here?  Create an account". */
export function FooterLink({ prompt, action, onPress }: Props) {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="link" accessibilityLabel={action} style={styles.container}>
      {({ pressed }) => (
        <Text style={[styles.prompt, pressed && styles.pressed]}>
          {prompt}
          {'  '}
          <Text style={styles.action}>{action}</Text>
        </Text>
      )}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { marginTop: 18, alignSelf: 'center' },
  prompt: { ...type.link, color: colors.textSecondary, textAlign: 'center' },
  action: { fontFamily: fonts.sans600, color: colors.blueDark },
  pressed: { opacity: 0.6 },
}));
