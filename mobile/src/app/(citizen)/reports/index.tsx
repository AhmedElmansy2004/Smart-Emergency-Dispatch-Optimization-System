import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountButton } from '@/components/AccountButton';
import { Button } from '@/components/Button';
import { ReportCard } from '@/features/reports/ReportCard';
import { isActive } from '@/features/reports/status';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useRealtimeEvent, useResync } from '@/lib/realtime';
import type { Incident } from '@/lib/types';
import { useNow } from '@/lib/useNow';
import { makeStyles, spacing, type, useTheme } from '@/theme';

/** Penpot "Citizen / 03 My reports". */
export default function MyReportsScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const [incidents, setIncidents] = useState<Incident[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setIncidents(await api.getMyIncidents());
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  // Reload whenever the tab comes into view (e.g. right after sending a report) and whenever a
  // push may have been missed; in between, incident_updated pushes keep the cards current.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useResync(load);
  useRealtimeEvent('incident_updated', (pushed) => {
    if (incidents?.some((i) => i.incidentId === pushed.incidentId)) {
      setIncidents((list) => list && list.map((i) => (i.incidentId === pushed.incidentId ? pushed : i)));
    } else {
      load();
    }
  });

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const open = (incident: Incident) =>
    router.push({ pathname: '/reports/[id]', params: { id: incident.incidentId } });

  const active = incidents?.filter(isActive) ?? [];
  const earlier = incidents?.filter((i) => !isActive(i)) ?? [];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 4 }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.textMuted} />}>
      <View style={styles.topBar}>
        <AccountButton />
      </View>
      <Text style={styles.title} accessibilityRole="header">
        My reports
      </Text>

      {incidents === null && !error && <ActivityIndicator style={styles.loading} color={colors.textMuted} />}

      {!!error && (
        <View style={styles.message}>
          <Text style={styles.messageTitle}>Couldn&apos;t load your reports</Text>
          <Text style={styles.messageBody}>{error}</Text>
          <Button label="Try again" variant="secondary" onPress={load} />
        </View>
      )}

      {incidents?.length === 0 && !error && (
        <View style={styles.message}>
          <Text style={styles.messageTitle}>No reports yet</Text>
          <Text style={styles.messageBody}>When you report an emergency, you can follow it here.</Text>
          <Button label="Report an emergency" variant="danger" onPress={() => router.navigate('/')} />
        </View>
      )}

      {active.length > 0 && (
        <Section title="Active" first>
          {active.map((incident) => (
            <ReportCard key={incident.incidentId} incident={incident} now={now} onPress={() => open(incident)} />
          ))}
        </Section>
      )}

      {earlier.length > 0 && (
        <Section title="Earlier" first={active.length === 0}>
          {earlier.map((incident) => (
            <ReportCard key={incident.incidentId} incident={incident} now={now} onPress={() => open(incident)} />
          ))}
        </Section>
      )}
    </ScrollView>
  );
}

function Section({ title, first = false, children }: { title: string; first?: boolean; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={{ marginTop: first ? 19 : 24 }}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.cards}>{children}</View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl },
  topBar: { alignItems: 'flex-end' },
  title: { ...type.largeTitle, color: colors.ink, marginTop: 2 },
  loading: { marginTop: spacing.xxl },
  sectionTitle: { ...type.subheadStrong, color: colors.textSecondary, marginBottom: 10 },
  cards: { gap: 12 },
  message: { marginTop: spacing.xxl, gap: spacing.md },
  messageTitle: { ...type.title4, color: colors.ink },
  messageBody: { ...type.subhead, color: colors.textSecondary },
}));
