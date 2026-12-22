import { Paths } from 'expo-file-system';
import { useRef, type Ref } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { UrlTile, type MapViewProps, type Region } from 'react-native-maps';

import { fonts, makeStyles } from '@/theme';

const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
/**
 * Tiles are kept on disk so each one downloads once: the public OSM server can take seconds per tile.
 * It's the cache folder, so the system can clear it when storage runs low.
 */
const TILE_CACHE = `${Paths.cache.uri}osm-tiles`;
/** After a week a tile is still shown, and refreshed in the background. */
const TILE_MAX_AGE_S = 7 * 24 * 60 * 60;

type Props = MapViewProps & {
  ref?: Ref<MapView>;
  containerStyle?: StyleProp<ViewStyle>;
};

/**
 * MapView showing OpenStreetMap tiles instead of Apple/Google maps. The map stays light in dark mode.
 * The "© OpenStreetMap" credit is required by the OSM tile usage policy.
 */
export function OsmMap({ ref, containerStyle, children, style, onMapReady, ...rest }: Props) {
  const styles = useStyles();
  const map = useRef<MapView | null>(null);

  const setRef = (instance: MapView | null) => {
    map.current = instance;
    if (typeof ref === 'function') ref(instance);
    else if (ref) ref.current = instance;
  };

  return (
    <View style={[styles.container, containerStyle]}>
      <MapView
        ref={setRef}
        style={[StyleSheet.absoluteFill, style]}
        mapType="none"
        userInterfaceStyle="light"
        showsPointsOfInterests={false}
        showsCompass={false}
        toolbarEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        onMapReady={(e) => {
          // iOS: a region set before the map has its size is replaced by MapKit's own guess (zoomed far
          // out, somewhere else). Apply it again now that the map is laid out.
          const region = rest.region ?? rest.initialRegion;
          if (typeof region?.latitude === 'number') map.current?.animateToRegion(region as Region, 0);
          onMapReady?.(e);
        }}
        {...rest}>
        <UrlTile
          urlTemplate={OSM_TILES}
          maximumZ={19}
          shouldReplaceMapContent
          tileCachePath={TILE_CACHE}
          tileCacheMaxAge={TILE_MAX_AGE_S}
        />
        {children}
      </MapView>
      <Text style={styles.attribution} pointerEvents="none">
        © OpenStreetMap
      </Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { overflow: 'hidden', backgroundColor: colors.mapLand },
  attribution: {
    position: 'absolute',
    right: 6,
    bottom: 4,
    fontFamily: fonts.sans400,
    fontSize: 9,
    lineHeight: 11,
    color: colors.mapCreditText,
    backgroundColor: colors.mapCredit,
    paddingHorizontal: 3,
    borderRadius: 3,
  },
}));
