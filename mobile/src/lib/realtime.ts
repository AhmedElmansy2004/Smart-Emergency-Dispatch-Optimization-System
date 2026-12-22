/**
 * Live updates from the backend's WebSocket at /ws (plain JSON frames, not STOMP).
 *
 * Every frame is { event, timestamp, data }. The app uses:
 *   incident_assigned  → the operator it was assigned to (data: Incident)
 *   incident_updated   → the citizen who reported it, on assign / arrive / resolve (data: Incident)
 * The server closes sessions it hasn't heard from in 75 s, so we ping every 20 s.
 *
 * Pushes can be dropped (server overloaded, socket down), so the screens still read the REST API
 * on every (re)connect and when the app comes back to the foreground.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { USE_MOCK } from './api';
import type { Incident } from './types';

export type RealtimeStatus = 'idle' | 'connecting' | 'open' | 'closed';

interface Events {
  incident_assigned: Incident;
  incident_updated: Incident;
}
type EventName = keyof Events;

const WS_URL = process.env.EXPO_PUBLIC_WS_URL ?? '';
const RECONNECT_MS = 3_000;
const PING_MS = 20_000;
/**
 * React Native adds an Origin header made from the URL (http://<laptop-ip>:8080), and the server
 * only allows localhost origins (app.cors.allowed-origins). Send one it accepts.
 */
const ORIGIN = 'http://localhost:8081';

/** React Native's WebSocket takes a third `{ headers }` argument that the DOM typings don't know. */
const RNWebSocket = WebSocket as unknown as new (
  url: string,
  protocols: string | string[] | undefined,
  options: { headers: Record<string, string> },
) => WebSocket;

let token: string | null = null;
let socket: WebSocket | null = null;
let status: RealtimeStatus = USE_MOCK ? 'open' : 'idle';
let pingTimer: ReturnType<typeof setInterval> | undefined;
let reconnectTimer: ReturnType<typeof setTimeout> | undefined;

const statusListeners = new Set<() => void>();
const openListeners = new Set<() => void>();
const eventListeners = new Map<EventName, Set<(data: never) => void>>();

function setStatus(next: RealtimeStatus) {
  if (status === next) return;
  status = next;
  statusListeners.forEach((l) => l());
}

function open() {
  clearTimeout(reconnectTimer);
  if (!token || !WS_URL) return;
  setStatus('connecting');
  const ws = new RNWebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`, undefined, {
    headers: { origin: ORIGIN },
  });
  socket = ws;

  ws.onopen = () => {
    if (socket !== ws) return;
    setStatus('open');
    clearInterval(pingTimer);
    pingTimer = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send('{"event":"ping"}'), PING_MS);
    openListeners.forEach((l) => l());
  };

  ws.onmessage = (e) => {
    if (socket !== ws || typeof e.data !== 'string') return;
    let frame: { event?: string; data?: unknown };
    try {
      frame = JSON.parse(e.data);
    } catch {
      return;
    }
    const listeners = frame.event ? eventListeners.get(frame.event as EventName) : undefined;
    listeners?.forEach((l) => l(frame.data as never));
  };

  // onerror is always followed by onclose, so reconnecting happens there.
  ws.onclose = () => {
    if (socket !== ws) return;
    socket = null;
    clearInterval(pingTimer);
    if (!token) return setStatus('idle');
    setStatus('closed');
    reconnectTimer = setTimeout(open, RECONNECT_MS);
  };
}

function close() {
  clearTimeout(reconnectTimer);
  clearInterval(pingTimer);
  const ws = socket;
  socket = null;
  ws?.close();
}

/** Connects with this token, or disconnects when it's null (logout). */
export function setRealtimeToken(next: string | null) {
  if (USE_MOCK || next === token) return;
  token = next;
  close();
  if (token) open();
  else setStatus('idle');
}

/** Skips the wait before the next reconnect attempt. */
export function reconnectRealtime() {
  if (USE_MOCK || !token || status === 'open' || status === 'connecting') return;
  close();
  open();
}

// Phones drop sockets in the background without telling us: reconnect as soon as we're back.
AppState.addEventListener('change', (state) => {
  if (state === 'active') reconnectRealtime();
});

const subscribeStatus = (l: () => void) => {
  statusListeners.add(l);
  return () => statusListeners.delete(l);
};
const getStatus = () => status;

/** The connection state. Always 'open' with the mock API, which has no socket. */
export function useRealtimeStatus(): RealtimeStatus {
  return useSyncExternalStore(subscribeStatus, getStatus);
}

/** Calls `handler` for every push of this event while the component is mounted. */
export function useRealtimeEvent<E extends EventName>(event: E, handler: (data: Events[E]) => void) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    const listener = (data: Events[E]) => latest.current(data);
    let set = eventListeners.get(event);
    if (!set) eventListeners.set(event, (set = new Set()));
    set.add(listener as (data: never) => void);
    return () => {
      set.delete(listener as (data: never) => void);
    };
  }, [event]);
}

/**
 * Calls `handler` every time the socket (re)connects and when the app returns to the foreground:
 * the moments a push may have been missed, so screens re-read the REST API.
 */
export function useResync(handler: () => void) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    const run = () => latest.current();
    openListeners.add(run);
    const sub = AppState.addEventListener('change', (state) => state === 'active' && run());
    return () => {
      openListeners.delete(run);
      sub.remove();
    };
  }, []);
}
