import { useEffect, useRef, useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { OsmMap } from '@/components/map/OsmMap';
import { formatCoords, placeName } from '@/lib/geocode';
import { isInSea } from '@/lib/sea';
import type { LatLng } from '@/lib/types';
import { makeStyles, radii, spacing, type } from '@/theme';

/** Mount it only while adjusting: each time it opens it starts from `initial`. */
type Props = {
  initial: LatLng;
  onCancel: () => void;
  onConfirm: (coords: LatLng) => void;
};

/** ~220 m across: close enough to put the pin on the right building. */
const DELTA = 0.002;

/**
 * Full-screen map for fixing the report's position. The pin stays in the middle of the screen
 * and the user moves the map under it. Not in Penpot; styled with the same pieces.
 */
export function AdjustLocationModal({ initial, onCancel, onConfirm }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [center, setCenter] = useState<LatLng>(initial);
  const [place, setPlace] = useState<string | null>(null);
  const lookup = useRef(0);
  const atSea = isInSea(center);

  // Name the place under the pin once the map stops moving.
  useEffect(() => {
    const id = ++lookup.current;
    const timer = setTimeout(async () => {
      const name = await placeName(center);
      if (id === lookup.current) setPlace(name);
    }, 400);
    return () => clearTimeout(timer);
  }, [center]);

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onCancel}>
      <View style={styles.container}>
        <OsmMap
          containerStyle={StyleSheet.absoluteFill}
          initialRegion={{ ...initial, latitudeDelta: DELTA, longitudeDelta: DELTA }}
          onRegionChangeComplete={(r) => {
            setCenter({ latitude: r.latitude, longitude: r.longitude });
            setPlace(null);
          }}
        />

        {/* The pin's tip sits exactly on the map center. */}
        <View style={styles.pinLayer} pointerEvents="none">
          <View style={styles.pin}>
            <View style={styles.pinHead} />
            <View style={styles.pinStem} />
          </View>
        </View>

        <View style={[styles.topBar, { top: insets.top + 8 }]}>
          <Pressable
            onPress={onCancel}
            accessibilityRole="button"
            style={({ pressed }) => [styles.chip, pressed && styles.pressed]}>
            <Text style={styles.chipText}>Cancel</Text>
          </Pressable>
        </View>

        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <Text style={styles.hint}>Move the map to put the pin where help is needed.</Text>
          <Text style={styles.place} numberOfLines={1}>
            {place ?? formatCoords(center)}
          </Text>
          {atSea && (
            <Text style={styles.seaText} accessibilityRole="alert">
              The pin is in the sea. Move it onto land.
            </Text>
          )}
          <Button
            label="Use this location"
            onPress={() =>
              atSea
                ? Alert.alert('This location is in the sea', 'Move the map so the pin is on land.')
                : onConfirm(center)
            }
          />
        </View>
      </View>
    </Modal>
  );
}

const PIN_HEAD = 22;
const PIN_STEM = 14;

const useStyles = makeStyles((colors) => ({
  container: { flex: 1, backgroundColor: colors.mapLand },
  pinLayer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  // Shift up by its own height so the bottom of the stem (the tip) is at the center.
  pin: { alignItems: 'center', transform: [{ translateY: -(PIN_HEAD + PIN_STEM) / 2 }] },
  pinHead: {
    width: PIN_HEAD,
    height: PIN_HEAD,
    borderRadius: PIN_HEAD / 2,
    backgroundColor: colors.red,
    borderWidth: 3,
    borderColor: colors.white,
    boxShadow: colors.floatingShadow,
  },
  pinStem: { width: 3, height: PIN_STEM, backgroundColor: colors.red, borderRadius: 1.5 },
  topBar: { position: 'absolute', left: spacing.lg },
  chip: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: colors.surface,
    boxShadow: colors.floatingShadow,
    justifyContent: 'center',
  },
  chipText: { ...type.headline, fontSize: 15, color: colors.ink },
  pressed: { opacity: 0.7 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    boxShadow: colors.floatingShadow,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    gap: spacing.md,
  },
  hint: { ...type.subhead, color: colors.textSecondary },
  place: { ...type.subheadStrong, color: colors.ink, marginBottom: spacing.xs },
  seaText: { ...type.footnote, color: colors.red },
}));
