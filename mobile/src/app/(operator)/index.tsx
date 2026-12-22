import { useEffect, useRef } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type MapView from 'react-native-maps';
import { Marker, Polyline } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountButton } from '@/components/AccountButton';
import { Button } from '@/components/Button';
import { Chip, SeverityChip, StatusChip } from '@/components/Chip';
import { GpsIcon } from '@/components/GpsIcon';
import { MapSheet } from '@/components/MapSheet';
import { IncidentMarker } from '@/components/map/IncidentMarker';
import { OsmMap } from '@/components/map/OsmMap';
import { UnitDot } from '@/components/map/UnitDot';
import { AssignmentBanner } from '@/features/operator/AssignmentBanner';
import { CheckIcon } from '@/features/operator/CheckIcon';
import { IncidentProgress } from '@/features/operator/IncidentProgress';
import { useOperatorState, type OperatorPhase } from '@/features/operator/useOperatorState';
import { useAuth } from '@/lib/auth';
import { clockTime, distanceLabel, incidentCode, preciseDuration, stopwatch } from '@/lib/format';
import { formatCoords } from '@/lib/geocode';
import type { Incident } from '@/lib/types';
import { useNow } from '@/lib/useNow';
import { makeStyles, spacing, type, useTheme } from '@/theme';

const SIDI_GABER = { latitude: 31.2156, longitude: 29.9553 };
const DELTA = 0.012;
/** Keeps the map's center (and the operator's dot) above the sheet; the incident sheet is taller. */
const MAP_PADDING = { top: 0, right: 0, bottom: 280, left: 0 };
const MAP_PADDING_INCIDENT = { top: 0, right: 0, bottom: 360, left: 0 };

type Op = ReturnType<typeof useOperatorState>;

/** Penpot "Operator / 01–06": one full-screen map with a sheet that follows the operator's state. */
export default function OperatorScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const op = useOperatorState();
  const { phase, route } = op;
  const incident = phase.name === 'EN_ROUTE' || phase.name === 'ON_SCENE' ? phase.incident : null;

  // Follow the operator when a position first appears, on duty changes and between incidents.
  const hasPosition = op.position != null;
  useEffect(() => {
    if (op.position && phase.name !== 'EN_ROUTE') {
      mapRef.current?.animateToRegion({ ...op.position, latitudeDelta: DELTA, longitudeDelta: DELTA }, 500);
    }
    // Not on every GPS update: that would fight the user panning the map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPosition, op.onDuty, phase.name]);

  // Fit the whole route on screen for a new incident, and again when the real route replaces the
  // straight-line fallback. Not on every reroute, so the map doesn't jump while the user pans.
  const fitted = useRef<string | null>(null);
  useEffect(() => {
    if (!route || !incident) return;
    const key = `${incident.incidentId}-${route.straight}`;
    if (fitted.current === key) return;
    fitted.current = key;
    mapRef.current?.fitToCoordinates(route.points, {
      edgePadding: { top: insets.top + 110, right: 60, bottom: 40, left: 60 },
      animated: true,
    });
  }, [route, incident, insets.top]);

  // OSRM failed: a dashed straight line from where the operator is now.
  const line = route && (route.straight && op.position && incident ? [op.position, incident] : route.points);

  return (
    <View style={styles.screen}>
      <OsmMap
        ref={mapRef}
        containerStyle={StyleSheet.absoluteFill}
        initialRegion={{ ...SIDI_GABER, latitudeDelta: DELTA, longitudeDelta: DELTA }}
        mapPadding={incident ? MAP_PADDING_INCIDENT : MAP_PADDING}>
        {route && line && (
          <Polyline
            coordinates={line}
            strokeColor={colors.blue}
            strokeWidth={5}
            lineJoin="round"
            lineCap="round"
            lineDashPattern={route.straight ? [10, 8] : undefined}
          />
        )}
        {incident && (
          <Marker
            key={incident.incidentId}
            coordinate={incident}
            anchor={{ x: 0.5, y: 1 / 3 }}
            tracksViewChanges={false}
            accessibilityLabel={`Incident ${incidentCode(incident.incidentId)}`}>
            <View style={styles.incidentMarker}>
              <IncidentMarker />
              <Text style={styles.incidentLabel}>{incidentCode(incident.incidentId)}</Text>
            </View>
          </Marker>
        )}
        {op.position && (
          <Marker
            key={`${op.onDuty}-${op.offline}-${!!incident}`}
            coordinate={op.position}
            anchor={{ x: 0.5, y: 0.5 }}
            tracksViewChanges={false}
            accessibilityLabel="Your position">
            <UnitDot live={op.onDuty && !op.offline} halo={op.onDuty && !op.offline && !incident} />
          </Marker>
        )}
      </OsmMap>

      {op.announced ? (
        <AssignmentBanner
          incident={op.announced}
          distance={op.remainingMeters == null ? null : distanceLabel(op.remainingMeters)}
          top={insets.top - 2}
          onDismiss={op.dismissAnnouncement}
        />
      ) : (
        <View style={[styles.topBar, { top: insets.top + 2 }]}>
          <TopStatus phase={phase} offline={op.offline} />
          <AccountButton floating />
        </View>
      )}

      <MapSheet>
        <SheetContent op={op} />
      </MapSheet>
    </View>
  );
}

/** Penpot "status chip" over the map. */
function TopStatus({ phase, offline }: { phase: OperatorPhase; offline: boolean }) {
  const { colors } = useTheme();
  if (offline) return <StatusChip label="Offline · retrying" dotColor={colors.amber} />;
  switch (phase.name) {
    case 'WAITING':
    case 'RESOLVED':
      return <StatusChip label="On duty · Live" dotColor={colors.green} />;
    case 'EN_ROUTE':
      return <StatusChip label="En route" dotColor={colors.blue} />;
    case 'ON_SCENE':
      return (
        <StatusChip
          label={phase.incident.arrivedAt ? `On scene · ${clockTime(phase.incident.arrivedAt)}` : 'On scene'}
          dotColor={colors.blue}
        />
      );
    default:
      return <StatusChip label="Off duty" dotColor={colors.textMuted} />;
  }
}

function SheetContent({ op }: { op: Op }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { phase } = op;
  // During an incident the incident sheet stays (with a warning line), so its buttons stay reachable.
  if (op.offline && (phase.name === 'WAITING' || phase.name === 'RESOLVED')) return <Offline op={op} />;
  switch (phase.name) {
    case 'LOADING':
      return <ActivityIndicator style={styles.loading} color={colors.textMuted} />;
    case 'LOAD_ERROR':
      return (
        <>
          <Text style={styles.title}>Couldn&apos;t load your status</Text>
          <Text style={styles.body}>{phase.message}</Text>
          <Button label="Try again" variant="secondary" onPress={op.retryLoad} style={styles.button} />
        </>
      );
    case 'OFF_DUTY':
    case 'LOCATION_PERMISSION':
      return <OffDuty op={op} phase={phase} />;
    case 'WAITING':
      return <Waiting op={op} />;
    case 'EN_ROUTE':
    case 'ON_SCENE':
      return <ActiveIncident op={op} incident={phase.incident} onScene={phase.name === 'ON_SCENE'} />;
    case 'RESOLVED':
      return <Resolved op={op} incident={phase.incident} />;
  }
}

/** Penpot "Operator / 01 Off duty"; "02 Location access" is the OS prompt shown over it. */
function OffDuty({ op, phase }: { op: Op; phase: Extract<OperatorPhase, { name: 'OFF_DUTY' | 'LOCATION_PERMISSION' }> }) {
  const styles = useStyles();
  const { session } = useAuth();
  const problem = phase.name === 'OFF_DUTY' ? phase.locationProblem : null;

  if (problem === 'denied' || problem === 'blocked') {
    return (
      <>
        <Text style={styles.unit}>{session?.name}</Text>
        <Text style={styles.title}>Location is off</Text>
        <Text style={styles.body}>
          Dispatch needs your location to send you to the nearest incident.
          {problem === 'blocked' ? ' Turn on location for Rapid Response in Settings.' : ''}
        </Text>
        {problem === 'blocked' ? (
          <Button label="Open settings" onPress={() => Linking.openSettings()} style={styles.button} />
        ) : (
          <Button label="Go on duty" loading={op.busy} onPress={op.goOnDuty} style={styles.button} />
        )}
      </>
    );
  }

  return (
    <>
      <Text style={styles.unit}>{session?.name}</Text>
      <Text style={styles.title}>You&apos;re off duty</Text>
      <Text style={styles.body}>
        Go on duty to receive incidents. Your location is shared only while you&apos;re on duty.
      </Text>
      {problem === 'no-fix' && (
        <Text style={styles.error}>Couldn&apos;t get your location. Check that location services are on.</Text>
      )}
      {!!op.actionError && <Text style={styles.error}>{op.actionError}</Text>}
      <Button label="Go on duty" loading={op.busy} onPress={op.goOnDuty} style={styles.button} />
    </>
  );
}

/** Penpot "Operator / 03 On duty · waiting". */
function Waiting({ op }: { op: Op }) {
  const styles = useStyles();
  return (
    <>
      <Chip label="Available" tone="green" />
      <Text style={[styles.title, styles.titleAfterPill]}>Waiting for an incident</Text>
      <Text style={styles.body}>
        The nearest high-priority incident is sent to you automatically and starts right away.
      </Text>
      <LastSent at={op.lastSentAt} />
      {!!op.actionError && <Text style={styles.error}>{op.actionError}</Text>}
      <Button
        label="Go off duty"
        variant="secondary"
        loading={op.busy}
        onPress={op.goOffDuty}
        style={styles.buttonAfterRow}
      />
      <DevAssign op={op} />
    </>
  );
}

/** Penpot "Operator / 04 Assigned · en route" and "05 On scene". */
function ActiveIncident({ op, incident, onScene }: { op: Op; incident: Incident; onScene: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const place = op.placeName ?? formatCoords(incident);
  const eta = op.etaSeconds == null ? null : Math.max(1, Math.round(op.etaSeconds / 60));

  return (
    <>
      <View style={styles.pills}>
        <SeverityChip severity={incident.severity} showLabel />
        <Chip label={onScene ? 'On scene' : 'En route'} tone="blue" />
        {!onScene && eta != null && <Text style={styles.eta}>ETA {eta} min</Text>}
      </View>
      <Text style={styles.description} numberOfLines={3}>
        {incident.description}
      </Text>
      {onScene ? (
        <Text style={styles.note}>
          {incident.assignedAt && incident.arrivedAt
            ? `Arrived ${preciseDuration(incident.assignedAt, incident.arrivedAt)} after assignment.`
            : 'Arrived.'}
        </Text>
      ) : (
        <View style={styles.address}>
          <GpsIcon size={18} color={colors.textMuted} />
          <Text style={styles.addressText} numberOfLines={1}>
            {op.remainingMeters == null ? place : `${place} · ${distanceLabel(op.remainingMeters)}`}
          </Text>
        </View>
      )}
      {op.offline && <LastSent at={op.lastSentAt} offline />}
      <View style={styles.progress}>
        <IncidentProgress current={onScene ? 2 : 1} />
      </View>
      {!!op.actionError && <Text style={styles.error}>{op.actionError}</Text>}
      {onScene ? (
        <>
          <Button label="Mark resolved" variant="success" loading={op.busy} onPress={op.markResolved} style={styles.actionButton} />
          <Button
            label="Resolve and go off duty"
            variant="secondary"
            disabled={op.busy}
            onPress={op.resolveAndGoOffDuty}
            style={styles.secondaryAction}
          />
        </>
      ) : (
        <Button label="Mark arrived" loading={op.busy} onPress={op.markArrived} style={styles.actionButton} />
      )}
    </>
  );
}

/** Penpot "Operator / 06 Resolved · available". */
function Resolved({ op, incident }: { op: Op; incident: Incident }) {
  const styles = useStyles();
  const { assignedAt, arrivedAt, resolvedAt } = incident;
  const summary = [
    incidentCode(incident.incidentId),
    assignedAt && arrivedAt && `response ${stopwatch(assignedAt, arrivedAt)}`,
    assignedAt && resolvedAt && `total ${stopwatch(assignedAt, resolvedAt)}`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <View style={styles.badge}>
        <CheckIcon size={24} />
      </View>
      <Text style={[styles.title, styles.resolvedTitle]}>Incident resolved</Text>
      <Text style={styles.summary}>{summary}</Text>
      <View style={styles.divider} />
      <Chip label="Available" tone="green" />
      <Text style={[styles.body, styles.next]}>You&apos;ll get the next incident automatically.</Text>
      {!!op.actionError && <Text style={styles.error}>{op.actionError}</Text>}
      <Button label="Go off duty" variant="secondary" loading={op.busy} onPress={op.goOffDuty} style={styles.resolvedButton} />
      <DevAssign op={op} />
    </>
  );
}

/** Penpot "Operator / 07 Offline". */
function Offline({ op }: { op: Op }) {
  const styles = useStyles();
  return (
    <>
      <Chip label="Not receiving incidents" tone="amber" />
      <Text style={[styles.title, styles.titleAfterPill]}>Connection lost</Text>
      <Text style={styles.body}>
        Your location isn&apos;t reaching dispatch, so no new incidents can be sent to you until you&apos;re back
        online.
      </Text>
      <LastSent at={op.lastSentAt} offline />
      <Button
        label="Retry now"
        variant="secondary"
        loading={op.retrying}
        onPress={op.retryNow}
        style={styles.buttonAfterRow}
      />
      <DevAssign op={op} />
    </>
  );
}

/** Penpot "location / last sent": "Location sent 2 s ago", or amber "Last sent 48 s ago · retrying". */
function LastSent({ at, offline = false }: { at: number | null; offline?: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const now = useNow(1_000);
  const seconds = at == null ? null : Math.max(0, Math.round((now - at) / 1000));
  const text = offline
    ? `${seconds == null ? 'Nothing sent yet' : `Last sent ${seconds} s ago`} · retrying`
    : seconds == null
      ? 'Sharing your location…'
      : `Location sent ${seconds} s ago`;
  return (
    <View style={styles.sentRow}>
      <GpsIcon size={18} color={offline ? colors.amber : undefined} />
      <Text style={[styles.sentText, offline && styles.sentTextOffline]}>{text}</Text>
    </View>
  );
}

/** Development builds only: play the dispatcher, or pretend the connection dropped. */
function DevAssign({ op }: { op: Op }) {
  const styles = useStyles();
  if (!op.devAssign || !op.devToggleOffline) return null;
  return (
    <View style={styles.dev}>
      {!op.offline && (
        <Pressable onPress={op.devAssign} accessibilityRole="button" hitSlop={6}>
          <Text style={styles.devText}>DEV · assign a mock incident</Text>
        </Pressable>
      )}
      {!!op.devNote && <Text style={styles.devText}>{op.devNote}</Text>}
      <Pressable onPress={op.devToggleOffline} accessibilityRole="button" hitSlop={6}>
        <Text style={styles.devText}>DEV · {op.devOffline ? 'reconnect' : 'simulate no connection'}</Text>
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.mapLand },
  topBar: {
    position: 'absolute',
    left: spacing.xl,
    right: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  incidentMarker: { width: 96, height: 72, alignItems: 'center' },
  incidentLabel: { ...type.monoSmall, fontFamily: type.monoLabel.fontFamily, color: colors.redDark, marginTop: 9 },

  loading: { marginVertical: 60 },
  unit: { ...type.monoLabel, color: colors.textMuted, marginTop: 2 },
  title: { ...type.title3, color: colors.ink, marginTop: 6 },
  titleAfterPill: { marginTop: 12 },
  body: { ...type.subhead, color: colors.textSecondary, marginTop: 7 },
  error: { ...type.footnote, color: colors.red, marginTop: spacing.md },
  button: { marginTop: 37 },
  sentRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 11 },
  sentText: { ...type.mono, color: colors.textMuted },
  sentTextOffline: { color: colors.amberDark },
  buttonAfterRow: { marginTop: 16 },

  pills: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eta: { ...type.headline, color: colors.blueDark, marginLeft: 'auto' },
  description: { ...type.incidentTitle, color: colors.ink, marginTop: 14 },
  address: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 13 },
  note: { ...type.subhead, color: colors.textSecondary, marginTop: 13 },
  addressText: { ...type.subhead, color: colors.textSecondary, flexShrink: 1 },
  progress: { marginTop: 23 },
  actionButton: { marginTop: 38 },
  secondaryAction: { marginTop: 10 },

  badge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resolvedTitle: { marginTop: 16 },
  summary: { ...type.mono, color: colors.textMuted, marginTop: 7 },
  divider: { height: 1, backgroundColor: colors.border, marginTop: 18, marginBottom: 17 },
  next: { marginTop: 10 },
  resolvedButton: { marginTop: 14 },

  dev: { marginTop: spacing.md, alignItems: 'center', gap: 2 },
  devText: { ...type.monoSmall, color: colors.textMuted },
}));
