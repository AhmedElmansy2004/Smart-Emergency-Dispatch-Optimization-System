import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountButton } from '@/components/AccountButton';
import { Button } from '@/components/Button';
import { SeverityPicker } from '@/components/SeverityPicker';
import { TextField } from '@/components/TextField';
import { AdjustLocationModal } from '@/features/report/AdjustLocationModal';
import { LocationCard } from '@/features/report/LocationCard';
import { useReportLocation } from '@/features/report/useReportLocation';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { isInSea } from '@/lib/sea';
import type { Severity } from '@/lib/types';
import { makeStyles, spacing, type } from '@/theme';

const MAX_DESCRIPTION = 280;
const SEA_MESSAGE = "Can't report from the sea. Tap Adjust above and move the pin onto land.";

/** 6 decimals ≈ 11 cm, plenty for a report. */
const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

/** Penpot "Citizen / 01 Location access" (while locating) and "Citizen / 02 Report". */
export default function ReportScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const { location, retry, setManual } = useReportLocation();

  const [adjusting, setAdjusting] = useState(false);
  const [severity, setSeverity] = useState<Severity | null>(null);
  const [description, setDescription] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const atSea = location.status === 'ready' && isInSea(location.coords);
  const canSend = location.status === 'ready' && severity != null && description.trim().length > 0;

  const send = async () => {
    if (!canSend || sending || location.status !== 'ready') return;
    if (atSea) {
      Alert.alert('This location is in the sea', SEA_MESSAGE);
      return;
    }
    setSending(true);
    setError(null);
    try {
      const incident = await api.reportIncident({
        latitude: round6(location.coords.latitude),
        longitude: round6(location.coords.longitude),
        severity,
        description: description.trim(),
      });
      setSeverity(null);
      setDescription('');
      router.push({ pathname: '/reports/[id]', params: { id: incident.incidentId } });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding">
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 4 }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive">
        <View style={styles.topBar}>
          <AccountButton />
        </View>
        <Text style={styles.title} accessibilityRole="header">
          Report
        </Text>

        <Text style={[styles.section, styles.firstSection]}>Location</Text>
        <LocationCard location={location} atSea={atSea} onAdjust={() => setAdjusting(true)} onRetry={retry} />

        <Text style={[styles.section, styles.severitySection]}>How serious is it?</Text>
        <SeverityPicker value={severity} onChange={setSeverity} disabled={sending} />

        <TextField
          containerStyle={styles.description}
          label="What's happening?"
          placeholder="Describe what you see"
          value={description}
          onChangeText={setDescription}
          multiline
          maxLength={MAX_DESCRIPTION}
          showCounter
          editable={!sending}
          onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 250)}
        />

        <View style={styles.spacer} />

        {(atSea || !!error) && (
          <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {atSea ? SEA_MESSAGE : error}
          </Text>
        )}
        <Button label="Send report" variant="danger" loading={sending} disabled={!canSend} onPress={send} />
      </ScrollView>

      {adjusting && location.status === 'ready' && (
        <AdjustLocationModal
          initial={location.coords}
          onCancel={() => setAdjusting(false)}
          onConfirm={(coords) => {
            setManual(coords);
            setAdjusting(false);
          }}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl },
  topBar: { alignItems: 'flex-end' },
  title: { ...type.largeTitle, color: colors.ink, marginTop: 2 },
  section: { ...type.label, color: colors.textSecondary, marginBottom: spacing.xs },
  firstSection: { marginTop: 17 },
  severitySection: { marginTop: 24 },
  description: { marginTop: 22 },
  spacer: { flex: 1, minHeight: 38 },
  error: { ...type.footnote, color: colors.red, marginBottom: spacing.md, textAlign: 'center' },
}));
