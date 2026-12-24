import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { GpsIcon } from '@/components/GpsIcon';
import { MapSketch } from '@/components/map/MapSketch';
import { OsmMap } from '@/components/map/OsmMap';
import { PulsingPin } from '@/components/map/PulsingPin';
import { formatCoords } from '@/lib/geocode';
import { makeStyles, radii, spacing, type } from '@/theme';

import type { ReportLocation } from './useReportLocation';

/** ~450 m across: close enough to recognize the street. */
const PREVIEW_DELTA = 0.004;

type Props = {
  location: ReportLocation;
  /** The point is in the sea: reporting stays blocked until the pin is moved onto land. */
  atSea: boolean;
  onAdjust: () => void;
  onRetry: () => void;
};

/** Penpot "location / map preview" plus the address row under it. */
export function LocationCard({ location, atSea, onAdjust, onRetry }: Props) {
  const styles = useStyles();
  const ready = location.status === 'ready';

  return (
    <View>
      <View style={styles.map}>
        {ready ? (
          <>
            <OsmMap
              containerStyle={StyleSheet.absoluteFill}
              region={{ ...location.coords, latitudeDelta: PREVIEW_DELTA, longitudeDelta: PREVIEW_DELTA }}
              scrollEnabled={false}
              zoomEnabled={false}
              pointerEvents="none"
            />
            <View style={styles.pinCenter} pointerEvents="none">
              <PulsingPin />
            </View>
          </>
        ) : (
          <MapSketch />
        )}
      </View>

      <View style={styles.row}>
        <GpsIcon style={styles.icon} />
        <View style={styles.rowText}>
          <Text style={styles.address} numberOfLines={1}>
            {title(location)}
          </Text>
          <Text style={styles.detail} numberOfLines={1}>
            {detail(location)}
          </Text>
        </View>
        <Pressable
          onPress={onAdjust}
          disabled={!ready}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Adjust location on the map"
          accessibilityState={{ disabled: !ready }}
          style={({ pressed }) => [styles.adjust, !ready && styles.disabled, pressed && styles.pressed]}>
          <Text style={styles.adjustText}>Adjust</Text>
        </Pressable>
      </View>

      {atSea && (
        <Text style={styles.seaText} accessibilityRole="alert">
          This spot is in the sea. Tap Adjust and move the pin onto land.
        </Text>
      )}

      {location.status === 'denied' && (
        <View style={styles.problem}>
          <Text style={styles.problemText}>
            Rapid Response needs your location to send the nearest unit to you. Your location is only attached to
            the reports you send.
          </Text>
          {location.canAskAgain ? (
            <Button label="Allow location" variant="secondary" onPress={onRetry} />
          ) : (
            <Button label="Open settings" variant="secondary" onPress={() => Linking.openSettings()} />
          )}
        </View>
      )}

      {location.status === 'error' && (
        <View style={styles.problem}>
          <Text style={styles.problemText}>
            Check that location services are turned on, then try again.
          </Text>
          <Button label="Try again" variant="secondary" onPress={onRetry} />
        </View>
      )}
    </View>
  );
}

function title(location: ReportLocation): string {
  switch (location.status) {
    case 'ready':
      return location.place ?? formatCoords(location.coords);
    case 'denied':
      return 'Location is off';
    case 'error':
      return "Couldn't find your location";
    default:
      return 'Finding your location…';
  }
}

function detail(location: ReportLocation): string {
  switch (location.status) {
    case 'ready':
      if (location.source === 'manual') return 'Set on map';
      return location.accuracy != null ? `GPS · ±${Math.round(location.accuracy)} m` : 'GPS';
    case 'requesting':
      return 'Waiting for permission';
    case 'locating':
      return 'Getting a GPS fix';
    case 'denied':
      return 'Permission needed';
    case 'error':
      return 'No GPS fix';
  }
}

const useStyles = makeStyles((colors) => ({
  map: {
    height: 150,
    borderRadius: radii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    backgroundColor: colors.mapLand,
  },
  pinCenter: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginTop: 12 },
  icon: { marginTop: 2 },
  rowText: { flex: 1, gap: 4 },
  address: { ...type.subheadStrong, color: colors.ink },
  detail: { ...type.mono, color: colors.textMuted },
  adjust: { marginTop: 4, marginRight: 6 },
  adjustText: { ...type.link, color: colors.blueDark },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.5 },
  problem: { marginTop: spacing.md, gap: spacing.md },
  problemText: { ...type.subhead, color: colors.textSecondary },
  seaText: { ...type.footnote, color: colors.red, marginTop: spacing.sm },
}));
