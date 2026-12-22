import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackButton } from '@/components/BackButton';
import { Button } from '@/components/Button';
import { FooterLink } from '@/components/FooterLink';
import { SegmentedControl } from '@/components/SegmentedControl';
import { TextField, type TextFieldHandle } from '@/components/TextField';
import { useAuth } from '@/lib/auth';
import { errorMessage, looksLikeEmail } from '@/lib/errors';
import { ApiError } from '@/lib/types';
import { makeStyles, spacing, type } from '@/theme';

type SignupRole = 'CITIZEN' | 'OPERATOR';
type Field = 'name' | 'email' | 'password';
type FieldErrors = Partial<Record<Field, string>>;

const ROLE_OPTIONS: { value: SignupRole; label: string }[] = [
  { value: 'CITIZEN', label: 'Citizen' },
  { value: 'OPERATOR', label: 'Operator' },
];

/** Same rules as the backend's SignupRequest. */
function validate(name: string, email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!name.trim()) errors.name = 'Enter your full name.';
  else if (name.trim().length > 100) errors.name = 'Use at most 100 characters.';
  if (!email.trim()) errors.email = 'Enter your email.';
  else if (!looksLikeEmail(email)) errors.email = 'Enter a valid email address.';
  if (password.length < 8) errors.password = 'Use at least 8 characters.';
  else if (password.length > 72) errors.password = 'Use at most 72 characters.';
  return errors;
}

const goToLogin = () => (router.canGoBack() ? router.back() : router.replace('/login'));

/** Penpot "Auth / 02 Sign up". The Phone field is left out: the backend's signup has no phone. */
export default function SignupScreen() {
  const styles = useStyles();
  const { signup } = useAuth();
  const insets = useSafeAreaInsets();
  const emailRef = useRef<TextFieldHandle>(null);
  const passwordRef = useRef<TextFieldHandle>(null);

  const [role, setRole] = useState<SignupRole>('CITIZEN');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const clearError = (field: Field) => setFieldErrors(({ [field]: _removed, ...rest }) => rest);

  const submit = async () => {
    if (loading) return;
    const errors = validate(name, email, password);
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length) return;

    setLoading(true);
    try {
      await signup({ name: name.trim(), email: email.trim(), password, role });
      // On success the root layout switches to the citizen or operator screens.
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setFieldErrors({ email: 'An account with this email already exists.' });
      } else {
        setFormError(errorMessage(e));
      }
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding">
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 50 }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive">
        <BackButton onPress={goToLogin} />
        <Text style={styles.title} accessibilityRole="header">
          Create account
        </Text>

        <Text style={[styles.label, styles.roleLabel]}>I am signing up as</Text>
        <SegmentedControl
          options={ROLE_OPTIONS}
          value={role}
          onChange={setRole}
          accessibilityLabel="I am signing up as"
          disabled={loading}
        />
        <Text style={styles.help}>
          Citizens report incidents and follow their status. Operators go on duty and are sent to incidents.
        </Text>

        <View style={styles.fields}>
          <TextField
            label="Full name"
            value={name}
            onChangeText={(v) => {
              setName(v);
              clearError('name');
            }}
            error={fieldErrors.name}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => emailRef.current?.focus()}
            maxLength={100}
            editable={!loading}
          />
          <TextField
            ref={emailRef}
            label="Email"
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              clearError('email');
            }}
            error={fieldErrors.email}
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
            placeholder="At least 8 characters"
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              clearError('password');
            }}
            error={fieldErrors.password}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={submit}
            maxLength={72}
            editable={!loading}
          />
          {!!formError && (
            <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
              {formError}
            </Text>
          )}
        </View>

        <View style={styles.spacer} />

        <Button label="Create account" loading={loading} onPress={submit} />
        <FooterLink prompt="Already have an account?" action="Log in" onPress={goToLogin} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, paddingHorizontal: spacing.xl },
  title: { ...type.largeTitle, color: colors.ink, marginTop: 12 },
  label: { ...type.label, color: colors.textSecondary },
  roleLabel: { marginTop: 19, marginBottom: spacing.xs },
  help: { ...type.footnote, lineHeight: 18, color: colors.textMuted, marginTop: 10 },
  fields: { marginTop: 20, gap: 18 },
  error: { ...type.footnote, color: colors.red, marginTop: -6 },
  spacer: { flex: 1, minHeight: spacing.xl },
}));
