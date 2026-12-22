import * as Location from 'expo-location';

import type { LatLng } from './types';

/** "31.21560, 29.95530", used until (or instead of) a place name. */
export const formatCoords = ({ latitude, longitude }: LatLng) => `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;

/**
 * A short place name like "Sidi Gaber, Alexandria", or null if the platform can't tell.
 * Never throws: a missing name is not worth an error.
 */
export async function placeName(coords: LatLng): Promise<string | null> {
  try {
    const [a] = await Location.reverseGeocodeAsync(coords);
    if (!a) return null;
    const area = a.district ?? a.subregion ?? a.street ?? a.name;
    const city = a.city ?? a.region;
    const parts = [area, city].filter((p, i, all): p is string => !!p && all.indexOf(p) === i);
    return parts.length ? parts.join(', ') : null;
  } catch {
    return null;
  }
}
