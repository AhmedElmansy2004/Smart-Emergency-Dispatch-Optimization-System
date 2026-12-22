import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackButton } from '@/components/BackButton';
import { Button } from '@/components/Button';
import { Chip, SeverityChip } from '@/components/Chip';
import { IncidentMarker } from '@/components/map/IncidentMarker';
import { OsmMap } from '@/components/map/OsmMap';
import { IncidentTimeline } from '@/features/reports/IncidentTimeline';
import { STATUS_PILL } from '@/features/reports/status';
import { useIncident } from '@/features/reports/useIncident';
import { incidentCode } from '@/lib/format';
import { useRealtimeStatus } from '@/lib/realtime';
import { useNow } from '@/lib/useNow';
import { makeStyles, radii, spacing, type, useTheme } from '@/theme';

/** ~650 m across the 345×180 card. */
const MAP_DELTA = 0.006;

// Always to the list: after sending a report, plain "back" would return to the Report tab instead.
const goBack = () => router.dismissTo('/reports');

/**
 * Penpot "Citizen / 04 Incident status".
 * The unit marker, route, distance and ETA are left out: the backend doesn't send the operator's location to
 * citizens. The operator's name is in the timeline.
 */
export default function IncidentStatusScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { incident, notFound, error, updatedAt, refresh } = useIncident(id);
  const connected = useRealtimeStatus() === 'open';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}>
      <BackButton label="My reports" onPress={goBack} />
      <Text style={styles.title} accessibilityRole="header">
        {incidentCode(id)}
      </Text>

      {!incident && !notFound && !error && <ActivityIndicator style={styles.loading} color={colors.textMuted} />}

      {notFound && (
        <View style={styles.message}>
          <Text style={styles.messageTitle}>Report not found</Text>
          <Text style={styles.messageBody}>It may have been removed, or it belongs to another account.</Text>
        </View>
      )}

      {!incident && !!error && (
        <View style={styles.message}>
          <Text style={styles.messageTitle}>Couldn&apos;t load this report</Text>
          <Text style={styles.messageBody}>{error}</Text>
          <Button label="Try again" variant="secondary" onPress={refresh} />
        </View>
      )}

      {incident && (
        <>
          <View style={styles.pills}>
            <SeverityChip severity={incident.severity} />
            <Chip label={STATUS_PILL[incident.status].label} tone={STATUS_PILL[incident.status].tone} />
          </View>
          <Text style={styles.description}>{incident.description}</Text>

          <View style={styles.map}>
            <OsmMap
              containerStyle={StyleSheet.absoluteFill}
              region={{
                latitude: incident.latitude,
                longitude: incident.longitude,
                latitudeDelta: MAP_DELTA,
                longitudeDelta: MAP_DELTA,
              }}
              scrollEnabled={false}
              zoomEnabled={false}
              pointerEvents="none"
            />
            <View style={styles.markerLayer} pointerEvents="none">
              <IncidentMarker />
            </View>
          </View>

          <View style={styles.timeline}>
            <IncidentTimeline incident={incident} />
          </View>

          <LiveLine updatedAt={updatedAt} failing={!!error || !connected} />
        </>
      )}
    </ScrollView>
  );
}

/** Penpot "live / label": green dot and "Live · updated 2 s ago". Amber while the last refresh failed. */
function LiveLine({ updatedAt, failing }: { updatedAt: number | null; failing: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const now = useNow(1_000);
  const seconds = updatedAt ? Math.max(0, Math.round((now - updatedAt) / 1000)) : null;
  const ago = seconds == null ? '' : seconds < 60 ? `${seconds} s ago` : `${Math.floor(seconds / 60)} min ago`;

  return (
    <View style={styles.live} accessibilityLiveRegion="none">
      <View style={[styles.liveDot, { backgroundColor: failing ? colors.amber : colors.green }]} />
      <Text style={styles.liveText}>{failing ? `Reconnecting · updated ${ago}` : `Live · updated ${ago}`}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl },
  title: { ...type.largeTitle, color: colors.ink, marginTop: 20 },
  loading: { marginTop: spacing.xxl },
  pills: { flexDirection: 'row', gap: spacing.sm, marginTop: 11 },
  description: { ...type.subhead, color: colors.textSecondary, marginTop: 12 },
  map: {
    height: 180,
    marginTop: 13,
    borderRadius: radii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    backgroundColor: colors.mapLand,
  },
  markerLayer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  timeline: { marginTop: 24 },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 18, marginLeft: 2 },
  liveDot: { width: 8, height: 8, borderRadius: 4 },
  liveText: { ...type.mono, color: colors.textMuted },
  message: { marginTop: spacing.xl, gap: spacing.md },
  messageTitle: { ...type.title4, color: colors.ink },
  messageBody: { ...type.subhead, color: colors.textSecondary },
}));
