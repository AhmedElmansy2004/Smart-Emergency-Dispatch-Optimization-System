/**
 * Driving route between two points, from the OSRM server at EXPO_PUBLIC_OSRM_URL.
 * If OSRM can't be reached, a straight line (drawn dashed) with the distance as the crow flies.
 */
import type { LatLng } from './types';

/** Simulation speed from the project spec: 120 km/h. ETAs use this, not OSRM's own estimate. */
export const SIMULATION_SPEED_MPS = 120 / 3.6;

const OSRM_URL = (process.env.EXPO_PUBLIC_OSRM_URL ?? '').replace(/\/+$/, '');
const TIMEOUT_MS = 8_000;

export interface Route {
  points: LatLng[];
  distanceMeters: number;
  durationSeconds: number;
  /** True when OSRM failed and this is a straight line. */
  straight: boolean;
}

const EARTH_RADIUS_M = 6_371_000;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in meters. */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

/** Driving time for a distance at the simulation speed. */
export const etaSeconds = (meters: number) => meters / SIMULATION_SPEED_MPS;

function straightLine(from: LatLng, to: LatLng): Route {
  const d = distanceMeters(from, to);
  return { points: [from, to], distanceMeters: d, durationSeconds: etaSeconds(d), straight: true };
}

export async function getRoute(from: LatLng, to: LatLng): Promise<Route> {
  if (!OSRM_URL) return straightLine(from, to);

  // OSRM wants longitude,latitude in the URL and answers in [longitude, latitude] too.
  const url =
    `${OSRM_URL}/route/v1/driving/${from.longitude},${from.latitude};${to.longitude},${to.latitude}` +
    '?overview=full&geometries=geojson';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    const data = (await res.json()) as {
      code?: string;
      routes?: { distance: number; geometry: { coordinates: [number, number][] } }[];
    };
    const route = data.routes?.[0];
    if (!res.ok || data.code !== 'Ok' || !route || route.geometry.coordinates.length < 2) {
      return straightLine(from, to);
    }
    return {
      points: route.geometry.coordinates.map(([longitude, latitude]) => ({ latitude, longitude })),
      distanceMeters: route.distance,
      durationSeconds: etaSeconds(route.distance),
      straight: false,
    };
  } catch {
    return straightLine(from, to);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Where `position` is relative to the route: how far it is from the line, and how much of the
 * route is left after the closest point on it. Uses a flat-earth approximation, fine at city scale.
 */
export function progressAlong(route: Route, position: LatLng): { offRouteMeters: number; remainingMeters: number } {
  const { points } = route;
  const mPerDegLat = (Math.PI * EARTH_RADIUS_M) / 180;
  const mPerDegLng = mPerDegLat * Math.cos(toRad(position.latitude));
  const xy = (p: LatLng) => ({ x: (p.longitude - position.longitude) * mPerDegLng, y: (p.latitude - position.latitude) * mPerDegLat });

  // Length of each segment, and of the route from each point to the end.
  const segment: number[] = [];
  for (let i = 1; i < points.length; i++) segment.push(distanceMeters(points[i - 1], points[i]));
  const after: number[] = new Array(points.length).fill(0);
  for (let i = points.length - 2; i >= 0; i--) after[i] = after[i + 1] + segment[i];

  let best = { offRouteMeters: Infinity, remainingMeters: route.distanceMeters };
  for (let i = 1; i < points.length; i++) {
    const a = xy(points[i - 1]);
    const b = xy(points[i]);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    // The position is the origin; t is how far along a→b its closest point is.
    const t = len2 ? Math.min(1, Math.max(0, -(a.x * dx + a.y * dy) / len2)) : 0;
    const off = Math.hypot(a.x + t * dx, a.y + t * dy);
    if (off < best.offRouteMeters) {
      best = { offRouteMeters: off, remainingMeters: (1 - t) * segment[i - 1] + after[i] };
    }
  }
  return best;
}
