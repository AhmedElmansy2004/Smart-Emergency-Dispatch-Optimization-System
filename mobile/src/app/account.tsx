import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import type { Role } from '@/lib/types';
import { fonts, makeStyles, radii, spacing, type } from '@/theme';

const ROLE_LABEL: Record<Role, string> = { CITIZEN: 'Citizen', OPERATOR: 'Operator', ADMIN: 'Admin' };

/** "Roaa Ahmed" → "RA", "Omar" → "O" */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return letters.map((w) => w[0]?.toUpperCase() ?? '').join('');
}

/**
 * Penpot "Auth / 03 Account sheet". Presented as a form sheet (see the root layout).
 * Unit and Phone rows are left out: the backend has neither value.
 */
export default function AccountSheet() {
  const styles = useStyles();
  const { session, logout } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!session) return null;
  const isOperator = session.role === 'OPERATOR';

  const onLogout = async () => {
    setLoading(true);
    setError(null);
    try {
      await logout();
      // The root layout's guards close this sheet and show the log-in screen.
    } catch (e) {
      setError(errorMessage(e));
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* iOS draws its own grabber (sheetGrabberVisible); Android doesn't support it. */}
      {Platform.OS !== 'ios' && <View style={styles.grabber} />}

      <View style={styles.header}>
        <Text style={styles.headerTitle} accessibilityRole="header">
          Account
        </Text>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          style={({ pressed }) => [styles.done, pressed && styles.pressed]}>
          <Text style={styles.doneText}>Done</Text>
        </Pressable>
      </View>

      <View style={styles.profile}>
        <View style={styles.avatar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text style={styles.initials}>{initials(session.name)}</Text>
        </View>
        <View style={styles.profileText}>
          <Text style={styles.name} numberOfLines={1}>
            {session.name}
          </Text>
          <Text style={styles.email} numberOfLines={1}>
            {session.email}
          </Text>
        </View>
      </View>

      <View style={styles.details}>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Role</Text>
          <Text style={styles.rowValue}>{ROLE_LABEL[session.role]}</Text>
        </View>
      </View>

      <View style={styles.logout}>
        <Button label="Log out" variant="dangerSoft" loading={loading} onPress={onLogout} />
        {!!error && (
          <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {error}
          </Text>
        )}
        {isOperator && <Text style={styles.footnote}>Logging out also takes you off duty.</Text>}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { flex: 1, backgroundColor: colors.background, paddingHorizontal: spacing.xl },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
    marginTop: 8,
  },
  header: { height: 21, marginTop: 28, justifyContent: 'center' },
  headerTitle: { ...type.headline, color: colors.ink, textAlign: 'center' },
  done: { position: 'absolute', right: 8 },
  doneText: { ...type.headline, color: colors.blueDark },
  pressed: { opacity: 0.5 },

  profile: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 19 },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.blueTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontFamily: fonts.sans600, fontSize: 18, lineHeight: 22, color: colors.blueDark },
  profileText: { flex: 1, gap: 4 },
  name: { ...type.title4, color: colors.ink },
  email: { fontFamily: fonts.sans400, fontSize: 15, lineHeight: 18, color: colors.textSecondary },

  details: {
    marginTop: 24,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.card,
    borderCurve: 'continuous',
  },
  row: { flexDirection: 'row', alignItems: 'center', height: 50, paddingHorizontal: 16 },
  rowLabel: { ...type.body, color: colors.ink, flex: 1 },
  rowValue: { ...type.body, color: colors.textSecondary },

  logout: { marginTop: 32, gap: 10 },
  error: { ...type.footnote, color: colors.red, textAlign: 'center' },
  footnote: { ...type.footnote, color: colors.textMuted, textAlign: 'center' },
}));
