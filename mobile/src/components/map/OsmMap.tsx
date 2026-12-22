import type { Ref } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { UrlTile, type MapViewProps } from 'react-native-maps';

import { colors, fonts } from '@/theme';

const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

type Props = MapViewProps & {
  ref?: Ref<MapView>;
  containerStyle?: StyleProp<ViewStyle>;
};

/**
 * MapView showing OpenStreetMap tiles instead of Apple/Google maps.
 * The "© OpenStreetMap" credit is required by the OSM tile usage policy.
 */
export function OsmMap({ ref, containerStyle, children, style, ...rest }: Props) {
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
        <UrlTile urlTemplate={OSM_TILES} maximumZ={19} shouldReplaceMapContent />
        {children}
      </MapView>
      <Text style={styles.attribution} pointerEvents="none">
        © OpenStreetMap
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { overflow: 'hidden', backgroundColor: colors.mapLand },
  attribution: {
    position: 'absolute',
    right: 6,
    bottom: 4,
    fontFamily: fonts.sans400,
    fontSize: 9,
    lineHeight: 11,
    color: colors.textSecondary,
    backgroundColor: 'rgba(255,255,255,0.7)',
    paddingHorizontal: 3,
    borderRadius: 3,
  },
});
