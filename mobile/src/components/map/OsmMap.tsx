import type { Ref } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { UrlTile, type MapViewProps } from 'react-native-maps';

import { fonts, makeStyles, useTheme } from '@/theme';

const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
/** CARTO "Dark Matter": OpenStreetMap data drawn dark, free for non-commercial use. */
const DARK_TILES = 'https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png';

type Props = MapViewProps & {
  ref?: Ref<MapView>;
  containerStyle?: StyleProp<ViewStyle>;
};

/**
 * MapView showing OpenStreetMap tiles instead of Apple/Google maps (CARTO's dark ones in dark mode).
 * The credit is required by the OSM and CARTO tile usage policies.
 */
export function OsmMap({ ref, containerStyle, children, style, ...rest }: Props) {
  const styles = useStyles();
  const { dark } = useTheme();
  return (
    <View style={[styles.container, containerStyle]}>
      <MapView
        ref={ref}
        style={[StyleSheet.absoluteFill, style]}
        mapType="none"
        showsPointsOfInterests={false}
        showsCompass={false}
        toolbarEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        {...rest}>
        {/* keyed so switching appearance swaps the tile layer instead of keeping the old tiles */}
        <UrlTile
          key={dark ? 'dark' : 'light'}
          urlTemplate={dark ? DARK_TILES : OSM_TILES}
          maximumZ={19}
          shouldReplaceMapContent
        />
        {children}
      </MapView>
      <Text style={styles.attribution} pointerEvents="none">
        {dark ? '© OpenStreetMap © CARTO' : '© OpenStreetMap'}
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
    color: colors.textSecondary,
    backgroundColor: colors.mapCredit,
    paddingHorizontal: 3,
    borderRadius: 3,
  },
}));
