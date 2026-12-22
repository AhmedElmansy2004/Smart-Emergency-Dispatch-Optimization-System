/**
 * The operator screen's state machine.
 *
 *   LOADING → OFF_DUTY ⇄ LOCATION_PERMISSION → WAITING → EN_ROUTE → ON_SCENE → RESOLVED → WAITING
 *   OFFLINE can happen during any on-duty state: location updates have failed, or the live-updates
 *   socket has been down, for 10 s.
 *
 * While on duty, the position is watched and sent to the server every 2.5 s.
 * Assignments arrive as incident_assigned pushes (see lib/realtime).
 */
import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';

import { api, devTools } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { placeName } from '@/lib/geocode';
import { reconnectRealtime, useRealtimeEvent, useRealtimeStatus, useResync } from '@/lib/realtime';
import { distanceMeters, etaSeconds, getRoute, progressAlong, type Route } from '@/lib/route';
import { ApiError, type Incident, type LatLng } from '@/lib/types';

export type LocationProblem =
  /** Refused, but the OS will ask again. */
  | 'denied'
  /** Refused for good: only Settings can fix it. */
  | 'blocked'
  /** Permission is fine but there's no GPS fix (location services off, timeout). */
  | 'no-fix';

export type OperatorPhase =
  | { name: 'LOADING' }
  | { name: 'LOAD_ERROR'; message: string }
  | { name: 'OFF_DUTY'; locationProblem: LocationProblem | null }
  /** Going on duty: the OS permission prompt, the GPS fix and the server call. */
  | { name: 'LOCATION_PERMISSION' }
  | { name: 'WAITING' }
  | { name: 'EN_ROUTE'; incident: Incident }
  | { name: 'ON_SCENE'; incident: Incident }
  /** Just resolved; still available, so the next assignment can arrive here too. */
  | { name: 'RESOLVED'; incident: Incident };

const SEND_EVERY_MS = 2_500;
/** Location updates failing (network, not 4xx) for this long means OFFLINE. */
const OFFLINE_AFTER_MS = 10_000;
/** Retries while offline back off 5 s, 10 s, 20 s, then every 30 s. */
const MAX_BACKOFF_MS = 30_000;
/** How long the "Incident resolved" card stays before the plain waiting sheet. */
const RESOLVED_CARD_MS = 30_000;
/** How long the "New incident assigned" banner stays. */
const BANNER_MS = 6_000;
/** Fetch a new route once the operator is this far off the current one. */
const REROUTE_AFTER_M = 50;
/** After OSRM failed (straight-line fallback), how often to try it again. */
const RETRY_OSRM_MS = 15_000;

const ON_DUTY: OperatorPhase['name'][] = ['WAITING', 'EN_ROUTE', 'ON_SCENE', 'RESOLVED'];
const LOOKING_FOR_WORK: OperatorPhase['name'][] = ['WAITING', 'RESOLVED'];

/** Permission, asking for it when the OS still allows asking. */
async function ensurePermission(): Promise<LocationProblem | null> {
  let perm = await Location.getForegroundPermissionsAsync();
  if (!perm.granted && perm.canAskAgain) perm = await Location.requestForegroundPermissionsAsync();
  if (perm.granted) return null;
  return perm.canAskAgain ? 'denied' : 'blocked';
}

const toLatLng = (loc: Location.LocationObject): LatLng => ({
  latitude: loc.coords.latitude,
  longitude: loc.coords.longitude,
});

/** The phase for an active incident from the server. */
const incidentPhase = (incident: Incident): OperatorPhase =>
  incident.status === 'ARRIVED' ? { name: 'ON_SCENE', incident } : { name: 'EN_ROUTE', incident };

export function useOperatorState() {
  const [phase, setPhase] = useState<OperatorPhase>({ name: 'LOADING' });
  const [position, setPosition] = useState<LatLng | null>(null);
  const [lastSentAt, setLastSentAt] = useState<number | null>(null);
  /** The most recent failure of an action the user started (duty, arrive, resolve). */
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Location updates keep failing; see the sharing effect. */
  const [offlineFlag, setOffline] = useState(false);
  /** The incident behind the "New incident assigned" banner, while it shows. */
  const [announced, setAnnounced] = useState<Incident | null>(null);
  /** Route to the current incident, and the incident it belongs to. */
  const [routed, setRouted] = useState<{ incidentId: string; route: Route; fetchedAt: number } | null>(null);
  const [place, setPlace] = useState<{ incidentId: string; name: string | null } | null>(null);

  const latest = useRef<LatLng | null>(null);
  const sending = useRef(false);

  const onDuty = ON_DUTY.includes(phase.name);
  const incident = phase.name === 'EN_ROUTE' || phase.name === 'ON_SCENE' ? phase.incident : null;
  const incidentId = incident?.incidentId ?? null;

  // ----- startup: ask the server where we are -------------------------------------------------

  const load = useCallback(async () => {
    setPhase({ name: 'LOADING' });
    try {
      const me = await api.getMe();
      if (me.latitude != null && me.longitude != null) {
        setPosition({ latitude: me.latitude, longitude: me.longitude });
      }
      if (me.status === 'OFF_DUTY') {
        setPhase({ name: 'OFF_DUTY', locationProblem: null });
        // Show the grey dot where we are, if we're already allowed to look.
        const perm = await Location.getForegroundPermissionsAsync();
        if (perm.granted) {
          const last = await Location.getLastKnownPositionAsync().catch(() => null);
          if (last) setPosition(toLatLng(last));
        }
        return;
      }
      // On duty on the server (e.g. the app was restarted): resume.
      const problem = await ensurePermission();
      if (me.status === 'BUSY') {
        // An incident can't be dropped, even without location: carry on with it.
        const active = await api.getAssignment();
        setPhase(active ? incidentPhase(active) : { name: 'WAITING' });
        return;
      }
      if (problem) {
        await api.setDuty(false).catch(() => {});
        setPhase({ name: 'OFF_DUTY', locationProblem: problem });
        return;
      }
      setPhase({ name: 'WAITING' });
    } catch (e) {
      setPhase({ name: 'LOAD_ERROR', message: errorMessage(e) });
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  // ----- going on and off duty -----------------------------------------------------------------

  const goOnDuty = useCallback(async () => {
    setBusy(true);
    setActionError(null);
    setPhase({ name: 'LOCATION_PERMISSION' });
    try {
      const problem = await ensurePermission();
      if (problem) {
        setPhase({ name: 'OFF_DUTY', locationProblem: problem });
        return;
      }
      let here: LatLng;
      try {
        here = toLatLng(await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }));
      } catch {
        setPhase({ name: 'OFF_DUTY', locationProblem: 'no-fix' });
        return;
      }
      setPosition(here);
      latest.current = here;
      try {
        await api.setDuty(true, here.latitude, here.longitude);
      } catch (e) {
        // 409 "Already on duty" means the server agrees with us; anything else is a real failure.
        const alreadyOn = e instanceof ApiError && e.status === 409 && (await api.getMe()).status !== 'OFF_DUTY';
        if (!alreadyOn) throw e;
      }
      setLastSentAt(Date.now());
      setOffline(false);
      setPhase({ name: 'WAITING' });
    } catch (e) {
      setActionError(errorMessage(e));
      setPhase({ name: 'OFF_DUTY', locationProblem: null });
    } finally {
      setBusy(false);
    }
  }, []);

  const goOffDuty = useCallback(async () => {
    setBusy(true);
    setActionError(null);
    try {
      try {
        await api.setDuty(false);
      } catch (e) {
        const alreadyOff = e instanceof ApiError && e.status === 409 && (await api.getMe()).status === 'OFF_DUTY';
        if (!alreadyOff) throw e;
      }
      setLastSentAt(null);
      setPhase({ name: 'OFF_DUTY', locationProblem: null });
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }, []);

  // ----- sharing the position while on duty ----------------------------------------------------

  // OFFLINE is a layer over the on-duty phases rather than a phase of its own: the phase underneath
  // (waiting, en route…) is kept, so getting back online returns to exactly where we were.
  // The live-updates socket counts too: without it, assignments don't arrive.
  const socketStatus = useRealtimeStatus();
  const [socketDown, setSocketDown] = useState(false);
  useEffect(() => {
    const down = socketStatus !== 'open';
    const timer = setTimeout(() => setSocketDown(down), down ? OFFLINE_AFTER_MS : 0);
    return () => clearTimeout(timer);
  }, [socketStatus]);

  const offline = (offlineFlag || socketDown) && onDuty;
  const [retrying, setRetrying] = useState(false);
  /** Sends now, skipping the backoff wait. Set while sharing is running. */
  const sendNow = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    if (!onDuty) return;
    let watch: Location.LocationSubscription | null = null;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    /** When the current run of network failures started. */
    let failingSince: number | null = null;
    /** Failed attempts since going offline, for the backoff. */
    let attempts = 0;

    Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, timeInterval: 2_000, distanceInterval: 3 },
      (loc) => {
        latest.current = toLatLng(loc);
        setPosition(latest.current);
      },
    )
      .then((sub) => (stopped ? sub.remove() : (watch = sub)))
      .catch(() => {});

    const schedule = (ms: number) => {
      clearTimeout(timer);
      if (!stopped) timer = setTimeout(send, ms);
    };

    const send = async () => {
      const here = latest.current;
      if (!here || sending.current) return schedule(SEND_EVERY_MS);
      sending.current = true;
      let wait = SEND_EVERY_MS;
      try {
        await api.updateLocation(here.latitude, here.longitude);
        failingSince = null;
        attempts = 0;
        setOffline(false);
        setLastSentAt(Date.now());
      } catch (e) {
        // A 4xx means the server answered: we're online, the request was just refused.
        const answered = e instanceof ApiError && e.status < 500;
        if (!answered) {
          failingSince ??= Date.now();
          if (Date.now() - failingSince >= OFFLINE_AFTER_MS) {
            setOffline(true);
            attempts += 1;
            wait = Math.min(SEND_EVERY_MS * 2 ** attempts, MAX_BACKOFF_MS);
          }
        }
      } finally {
        sending.current = false;
      }
      schedule(wait);
    };

    sendNow.current = async () => {
      clearTimeout(timer);
      await send();
    };
    schedule(SEND_EVERY_MS);

    return () => {
      stopped = true;
      sendNow.current = null;
      watch?.remove();
      clearTimeout(timer);
    };
  }, [onDuty]);

  const retryNow = useCallback(async () => {
    setRetrying(true);
    reconnectRealtime();
    try {
      await sendNow.current?.();
    } finally {
      setRetrying(false);
    }
  }, []);

  // ----- waiting for an assignment -------------------------------------------------------------

  // Assignments are pushed (incident_assigned). GET /assignment covers the pushes we can miss:
  // on entering WAITING / RESOLVED (the push can land while we're still on scene, just before the
  // resolve response), on every reconnect and when the app returns to the foreground.
  const lookingForWork = LOOKING_FOR_WORK.includes(phase.name);
  const phaseNow = useRef(phase);
  useEffect(() => {
    phaseNow.current = phase;
  }, [phase]);

  const takeAssignment = useCallback((assigned: Incident) => {
    if (!LOOKING_FOR_WORK.includes(phaseNow.current.name)) return;
    setActionError(null);
    setAnnounced(assigned);
    setPhase(incidentPhase(assigned));
  }, []);

  const checkAssignment = useCallback(async () => {
    if (!LOOKING_FOR_WORK.includes(phaseNow.current.name)) return;
    try {
      const assigned = await api.getAssignment();
      if (assigned) takeAssignment(assigned);
    } catch {
      // The next reconnect or push tries again; OFFLINE covers a dead connection.
    }
  }, [takeAssignment]);

  useEffect(() => {
    if (lookingForWork) checkAssignment();
  }, [lookingForWork, checkAssignment]);
  useResync(checkAssignment);
  useRealtimeEvent('incident_assigned', takeAssignment);

  // The banner and the resolved card go away on their own.
  useEffect(() => {
    if (!announced) return;
    const timer = setTimeout(() => setAnnounced(null), BANNER_MS);
    return () => clearTimeout(timer);
  }, [announced]);

  const resolvedId = phase.name === 'RESOLVED' ? phase.incident.incidentId : null;
  useEffect(() => {
    if (!resolvedId) return;
    const timer = setTimeout(
      () => setPhase((p) => (p.name === 'RESOLVED' && p.incident.incidentId === resolvedId ? { name: 'WAITING' } : p)),
      RESOLVED_CARD_MS,
    );
    return () => clearTimeout(timer);
  }, [resolvedId]);

  // ----- the active incident: route and place name ---------------------------------------------

  const enRoute = phase.name === 'EN_ROUTE';
  /** The incident a route request is in flight for, so GPS updates don't start a second one. */
  const routing = useRef<string | null>(null);
  /** The incident currently being driven to, to drop answers that arrive after it changed. */
  const routeTarget = useRef<string | null>(null);
  useEffect(() => {
    routeTarget.current = enRoute ? incidentId : null;
  }, [enRoute, incidentId]);

  useEffect(() => {
    if (!enRoute || !incident || !position) return;
    const current = routed?.incidentId === incident.incidentId ? routed : null;
    if (current) {
      // OSRM failed last time: try it again now and then. Otherwise: only when we've left the route.
      const keep = current.route.straight
        ? Date.now() - current.fetchedAt < RETRY_OSRM_MS
        : progressAlong(current.route, position).offRouteMeters < REROUTE_AFTER_M;
      if (keep) return;
    }
    if (routing.current === incident.incidentId) return;
    routing.current = incident.incidentId;
    getRoute(position, incident)
      .then((route) => {
        if (routeTarget.current === incident.incidentId) {
          setRouted({ incidentId: incident.incidentId, route, fetchedAt: Date.now() });
        }
      })
      .finally(() => {
        if (routing.current === incident.incidentId) routing.current = null;
      });
  }, [enRoute, incident, position, routed]);

  /** What's left of the drive, updated with every GPS fix. */
  const activeRoute = routed && routed.incidentId === incidentId && enRoute ? routed.route : null;
  let remainingMeters: number | null = null;
  if (activeRoute && position && incident) {
    remainingMeters = activeRoute.straight
      ? distanceMeters(position, incident)
      : progressAlong(activeRoute, position).remainingMeters;
  }

  useEffect(() => {
    if (!incident || place?.incidentId === incident.incidentId) return;
    let cancelled = false;
    placeName(incident).then((name) => {
      if (!cancelled) setPlace({ incidentId: incident.incidentId, name });
    });
    return () => {
      cancelled = true;
    };
  }, [incident, place]);

  // ----- incident actions ----------------------------------------------------------------------

  /** After a 409 the server knows better: take its view of the incident. */
  const resync = useCallback(async () => {
    const active = await api.getAssignment();
    setPhase(active ? incidentPhase(active) : { name: 'WAITING' });
  }, []);

  const markArrived = useCallback(async () => {
    if (!incident) return;
    setBusy(true);
    setActionError(null);
    try {
      setPhase({ name: 'ON_SCENE', incident: await api.arrive(incident.incidentId) });
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) await resync().catch((err) => setActionError(errorMessage(err)));
      else setActionError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }, [incident, resync]);

  /**
   * With goOffDuty the server takes us off duty in the same step, so dispatch can't hand us the next
   * incident in between (it would with "Mark resolved" then "Go off duty" while incidents are waiting).
   */
  const resolve = useCallback(
    async (goOffDuty: boolean) => {
      if (!incident) return;
      setBusy(true);
      setActionError(null);
      try {
        const resolved = await api.resolve(incident.incidentId, { goOffDuty });
        if (goOffDuty) {
          setLastSentAt(null);
          setPhase({ name: 'OFF_DUTY', locationProblem: null });
        } else {
          setPhase({ name: 'RESOLVED', incident: resolved });
        }
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) await resync().catch((err) => setActionError(errorMessage(err)));
        else setActionError(errorMessage(e));
      } finally {
        setBusy(false);
      }
    },
    [incident, resync],
  );
  const markResolved = useCallback(() => resolve(false), [resolve]);
  const resolveAndGoOffDuty = useCallback(() => resolve(true), [resolve]);

  // ----- mock only (see devTools in lib/api) --------------------------------------------------

  const [devOffline, setDevOffline] = useState(() => devTools?.isOffline() ?? false);
  const devToggleOffline = useCallback(() => {
    if (!devTools) return;
    devTools.setOffline(!devTools.isOffline());
    setDevOffline(devTools.isOffline());
  }, []);

  const [devNote, setDevNote] = useState<string | null>(null);
  const devAssign = useCallback(async () => {
    if (!devTools) return;
    setDevNote(null);
    try {
      await devTools.assignIncident(); // the mock has no socket: fetch it like a resync would
      await checkAssignment();
    } catch (e) {
      setDevNote(errorMessage(e));
    }
  }, [checkAssignment]);

  return {
    phase,
    onDuty,
    position,
    lastSentAt,
    actionError,
    busy,
    /** Incident for the banner, or null once it has hidden. */
    announced,
    dismissAnnouncement: () => setAnnounced(null),
    /** Route to the incident being driven to (null until computed). */
    route: activeRoute,
    /** Distance left along the route (as the crow flies if OSRM failed); null until routed. */
    remainingMeters,
    /** Seconds left at the simulation speed (120 km/h). */
    etaSeconds: remainingMeters == null ? null : etaSeconds(remainingMeters),
    /** Place name of the active incident (null while unknown). */
    placeName: place && place.incidentId === incidentId ? place.name : null,
    goOnDuty,
    goOffDuty,
    markArrived,
    markResolved,
    resolveAndGoOffDuty,
    retryLoad: load,
    /** Location updates have been failing for 10 s; retrying with backoff. */
    offline,
    retryNow,
    retrying,
    devAssign: devTools ? devAssign : undefined,
    devToggleOffline: devTools ? devToggleOffline : undefined,
    devOffline,
    devNote: lookingForWork ? devNote : null,
  };
}
