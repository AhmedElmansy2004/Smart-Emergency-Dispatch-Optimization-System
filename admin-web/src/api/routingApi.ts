import mapConfig from '../config/mapConfig.json';

export type LngLat = [number, number];

export interface RoadRoute {
  coordinates: LngLat[];
  distanceMeters: number;
  durationSeconds: number;
  source: 'osrm' | 'fallback';
}

const routeCache = new Map<string, RoadRoute>();
const inflightRequests = new Map<string, Promise<RoadRoute>>();

/** Haversine distance in meters between two [lng, lat] points */
export function distanceMeters(a: LngLat, b: LngLat): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLng = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function buildFallbackRoute(from: LngLat, to: LngLat): RoadRoute {
  const elbow: LngLat = [to[0], from[1]];
  const dist = distanceMeters(from, elbow) + distanceMeters(elbow, to);
  return {
    coordinates: [from, elbow, to],
    distanceMeters: Math.round(dist),
    durationSeconds: Math.max(15, Math.round(dist / 9.5)),
    source: 'fallback'
  };
}

async function queryOsrmEndpoint(baseUrl: string, from: LngLat, to: LngLat): Promise<RoadRoute | null> {
  const url = `${baseUrl}/${from[0]},${from[1]};${to[0]},${to[1]}?overview=full&geometries=geojson`;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5500);

  try {
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) return null;

    const json = (await res.json()) as {
      code?: string;
      routes?: Array<{
        distance: number;
        duration: number;
        geometry?: { coordinates?: LngLat[] };
      }>;
    };

    const best = json.routes?.[0];
    const coords = best?.geometry?.coordinates;
    if (json.code !== 'Ok' || !best || !Array.isArray(coords) || coords.length < 2) {
      return null;
    }

    return {
      coordinates: coords,
      distanceMeters: Math.round(best.distance),
      durationSeconds: Math.max(10, Math.round(best.duration)),
      source: 'osrm'
    };
  } catch {
    window.clearTimeout(timer);
    return null;
  }
}

/**
 * Fetches a real OpenStreetMap road route via OSRM (primary + FOSSGIS mirror fallback).
 * Cached by route key so theme toggles and rapid clicks never hit rate limits.
 */
export async function fetchRoadRoute(from: LngLat, to: LngLat, cacheKey: string): Promise<RoadRoute> {
  const cached = routeCache.get(cacheKey);
  if (cached) return cached;

  const pending = inflightRequests.get(cacheKey);
  if (pending) return pending;

  const task = (async (): Promise<RoadRoute> => {
    const primary = await queryOsrmEndpoint(mapConfig.routing.primaryOsrm, from, to);
    if (primary) {
      routeCache.set(cacheKey, primary);
      return primary;
    }
    const backup = await queryOsrmEndpoint(mapConfig.routing.fallbackOsrm, from, to);
    if (backup) {
      routeCache.set(cacheKey, backup);
      return backup;
    }
    return buildFallbackRoute(from, to);
  })();

  inflightRequests.set(cacheKey, task);
  try {
    return await task;
  } finally {
    inflightRequests.delete(cacheKey);
  }
}

/**
 * Trims already-passed vertices from the start of a road polyline based on the operator's live GPS,
 * and returns both the remaining polyline and the closest distance off-route (in meters).
 */
export function trimRouteFromPoint(
  coords: LngLat[],
  currentPos: LngLat
): { remaining: LngLat[]; offRouteMeters: number; remainingFraction: number } {
  if (coords.length < 2) {
    return { remaining: coords, offRouteMeters: 0, remainingFraction: 0 };
  }

  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < coords.length; i++) {
    const d = distanceMeters(coords[i], currentPos);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }

  const tail = coords.slice(Math.min(bestIdx + 1, coords.length - 1));
  const remaining: LngLat[] = [currentPos, ...tail];
  const remainingFraction = (coords.length - 1 - bestIdx) / Math.max(1, coords.length - 1);
  return { remaining, offRouteMeters: bestDist, remainingFraction };
}

/** Operators drive at 120 km/h, same speed as the mobile app and the load test (metres per second). */
export const OPERATOR_SPEED_MPS = 120 / 3.6;

/** Street distance (in meters) still to drive: from the route point closest to the operator to the end. */
export function remainingRouteMeters(coords: LngLat[], currentPos: LngLat): number {
  const kx = Math.cos((currentPos[1] * Math.PI) / 180);
  let bestOff = Infinity;
  let remaining = 0;
  let lengthSoFar = 0;
  for (let i = coords.length - 2; i >= 0; i--) {
    // Walk from the destination backwards, so lengthSoFar is the way left after this street segment
    const a = coords[i];
    const b = coords[i + 1];
    const dx = (b[0] - a[0]) * kx;
    const dy = b[1] - a[1];
    const lenSq = dx * dx + dy * dy;
    const t =
      lenSq > 0
        ? Math.min(1, Math.max(0, ((currentPos[0] - a[0]) * kx * dx + (currentPos[1] - a[1]) * dy) / lenSq))
        : 0;
    const closest: LngLat = [a[0] + (b[0] - a[0]) * t, a[1] + dy * t];
    const off = distanceMeters(closest, currentPos);
    if (off < bestOff) {
      bestOff = off;
      remaining = lengthSoFar + distanceMeters(closest, b);
    }
    lengthSoFar += distanceMeters(a, b);
  }
  return remaining;
}

/**
 * Interpolates a smooth [lng, lat] coordinate at fraction t in [0, 1] along a road polyline.
 */
export function samplePointAlongRoute(coords: LngLat[], t: number): LngLat {
  if (coords.length === 0) return [29.942, 31.2156];
  if (coords.length === 1 || t <= 0) return coords[0];
  if (t >= 1) return coords[coords.length - 1];

  const segLens: number[] = [];
  let total = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const len = distanceMeters(coords[i], coords[i + 1]);
    segLens.push(len);
    total += len;
  }
  if (total <= 0) return coords[0];

  let targetDist = t * total;
  for (let i = 0; i < segLens.length; i++) {
    const len = segLens[i];
    if (targetDist <= len || i === segLens.length - 1) {
      const ratio = len > 0 ? targetDist / len : 0;
      const a = coords[i];
      const b = coords[i + 1];
      return [
        Number((a[0] + (b[0] - a[0]) * ratio).toFixed(6)),
        Number((a[1] + (b[1] - a[1]) * ratio).toFixed(6))
      ];
    }
    targetDist -= len;
  }
  return coords[coords.length - 1];
}
