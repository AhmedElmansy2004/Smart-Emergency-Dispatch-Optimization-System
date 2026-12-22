import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { Incident } from '@/lib/types';

const POLL_MS = 5_000;

/**
 * One of the citizen's incidents, refreshed every 5 s while the screen is focused.
 * There is no GET /api/incidents/{id}, so it reads GET /api/incidents/mine and picks the one.
 * Prompt 17 replaces the polling with WebSocket pushes.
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
      const timer = setInterval(load, POLL_MS);
      return () => clearInterval(timer);
    }, [load]),
  );

  return { incident, notFound, error, updatedAt, refresh: load };
}
