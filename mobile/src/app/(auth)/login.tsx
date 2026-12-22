import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/BrandMark';
import { Button } from '@/components/Button';
import { FooterLink } from '@/components/FooterLink';
import { TextField, type TextFieldHandle } from '@/components/TextField';
import { useAuth } from '@/lib/auth';
import { errorMessage, looksLikeEmail } from '@/lib/errors';
import { makeStyles, spacing, type } from '@/theme';

/** Penpot "Auth / 01 Log in". "Forgot password?" is left out: the backend has no reset flow. */
export default function LoginScreen() {
  const styles = useStyles();
  const { login } = useAuth();
  const insets = useSafeAreaInsets();
  const passwordRef = useRef<TextFieldHandle>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (loading) return;
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    if (!looksLikeEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      // On success the root layout switches to the citizen or operator screens.
    } catch (e) {
      setError(errorMessage(e));
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding">
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 58, paddingBottom: insets.bottom + 50 }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive">
        <BrandMark />
        <Text style={styles.brand}>Rapid Response</Text>
        <Text style={styles.title} accessibilityRole="header">
          Log in
        </Text>
        <Text style={styles.subtitle}>Report an emergency or take on missions as an operator.</Text>

        <View style={styles.fields}>
          <TextField
            label="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="username"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
            editable={!loading}
          />
          <TextField
            ref={passwordRef}
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={submit}
            editable={!loading}
          />
          {!!error && (
            <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
              {error}
            </Text>
          )}
        </View>

        <View style={styles.spacer} />

        <Button label="Log in" loading={loading} onPress={submit} />
        <FooterLink prompt="New here?" action="Create an account" onPress={() => router.push('/signup')} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, paddingHorizontal: spacing.xl },
  brand: { ...type.brand, color: colors.redDark, marginTop: 20 },
  title: { ...type.largeTitle, color: colors.ink, marginTop: 8 },
  subtitle: { ...type.subhead, color: colors.textSecondary, marginTop: 7 },
  fields: { marginTop: 27, gap: 18 },
  error: { ...type.footnote, color: colors.red, marginTop: -6 },
  spacer: { flex: 1, minHeight: spacing.xl },
}));
