import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useRealtimeEvent, useResync } from '@/lib/realtime';
import type { Incident } from '@/lib/types';

/**
 * One of the citizen's incidents, kept current by incident_updated pushes.
 * There is no GET /api/incidents/{id}, so loading reads GET /api/incidents/mine and picks the one.
 * It loads when the screen gains focus, and again on every reconnect or return to the foreground.
 */
export function useIncident(incidentId: string) {
  const [incident, setIncident] = useState<Incident | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const mine = await api.getMyIncidents();
      const found = mine.find((i) => i.incidentId === incidentId) ?? null;
      setIncident(found);
      setNotFound(!found);
      setError(null);
      setUpdatedAt(Date.now());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      inFlight.current = false;
    }
  }, [incidentId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useResync(load);

  useRealtimeEvent('incident_updated', (pushed) => {
    if (pushed.incidentId !== incidentId) return;
    setIncident(pushed);
    setNotFound(false);
    setError(null);
    setUpdatedAt(Date.now());
  });

  return { incident, notFound, error, updatedAt, refresh: load };
}
