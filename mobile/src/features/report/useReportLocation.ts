import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { placeName } from '@/lib/geocode';
import type { LatLng } from '@/lib/types';

export type ReportLocation =
  /** Asking the OS for permission (Penpot "Waiting for permission"). */
  | { status: 'requesting' }
  /** Permission granted, waiting for a GPS fix. */
  | { status: 'locating' }
  /** Permission refused. canAskAgain=false means only Settings can fix it. */
  | { status: 'denied'; canAskAgain: boolean }
  /** No fix (location services off, timeout). */
  | { status: 'error' }
  | {
      status: 'ready';
      coords: LatLng;
      /** GPS accuracy in meters; null when the user set the point on the map. */
      accuracy: number | null;
      source: 'gps' | 'manual';
      /** "Sidi Gaber, Alexandria"; null until reverse geocoding answers (or if it can't). */
      place: string | null;
    };

/** Foreground location for the report form, including the permission flow and manual adjustment. */
export function useReportLocation() {
  const [state, setState] = useState<ReportLocation>({ status: 'requesting' });
  // Ignore results from an older request (e.g. a GPS fix arriving after the user adjusted the pin).
  const requestId = useRef(0);

  const resolvePlace = useCallback(async (id: number, coords: LatLng) => {
    const place = await placeName(coords);
    if (id !== requestId.current) return;
    setState((s) => (s.status === 'ready' ? { ...s, place } : s));
  }, []);

  const locate = useCallback(async () => {
    const id = ++requestId.current;
    setState({ status: 'locating' });
    const show = (fix: Location.LocationObject) => {
      const coords = { latitude: fix.coords.latitude, longitude: fix.coords.longitude };
      setState({ status: 'ready', coords, accuracy: fix.coords.accuracy, source: 'gps', place: null });
      resolvePlace(id, coords);
    };

    // A recent cached fix shows something immediately; the fresh fix then replaces it.
    const cached = await Location.getLastKnownPositionAsync({ maxAge: 60_000, requiredAccuracy: 100 }).catch(() => null);
    if (cached && id === requestId.current) show(cached);
    try {
      const fresh = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      if (id === requestId.current) show(fresh);
    } catch {
      if (id === requestId.current && !cached) setState({ status: 'error' });
    }
  }, [resolvePlace]);

  /** Checks permission, asks for it if the OS still allows asking, and locates when granted. */
  const start = useCallback(
    async (ask: boolean) => {
      let perm = await Location.getForegroundPermissionsAsync();
      if (!perm.granted && perm.canAskAgain && ask) {
        setState({ status: 'requesting' });
        perm = await Location.requestForegroundPermissionsAsync();
      }
      if (perm.granted) await locate();
      else setState({ status: 'denied', canAskAgain: perm.canAskAgain });
    },
    [locate],
  );

  useEffect(() => {
    // Deferred so the first state update happens outside the effect body.
    const timer = setTimeout(() => start(true), 0);
    return () => clearTimeout(timer);
  }, [start]);

  // Coming back from Settings: pick up a permission the user just granted.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active' && state.status === 'denied') start(false);
    });
    return () => sub.remove();
  }, [start, state.status]);

  /** The user moved the pin on the map. */
  const setManual = useCallback(
    (coords: LatLng) => {
      const id = ++requestId.current;
      setState({ status: 'ready', coords, accuracy: null, source: 'manual', place: null });
      resolvePlace(id, coords);
    },
    [resolvePlace],
  );

  return {
    location: state,
    /** Ask for permission again (when allowed) or retry the GPS fix. */
    retry: () => start(true),
    setManual,
  };
}
