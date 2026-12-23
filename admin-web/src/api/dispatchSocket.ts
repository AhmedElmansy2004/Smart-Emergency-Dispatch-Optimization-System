import type {
  IncidentResponse,
  OperatorResponse,
  RealtimeEnvelope,
  WsConnectionState
} from '../types/dispatch';
import { WS_BASE_URL } from './httpClient';

export interface DispatchSocketCallbacks {
  onConnected?: () => void;
  onIncidentEvent: (incident: IncidentResponse, event: 'incident_created' | 'incident_updated' | 'incident_assigned') => void;
  onUnitLocation: (operator: OperatorResponse) => void;
  onStatusChange: (status: WsConnectionState) => void;
}

const HEARTBEAT_PING_MS = 20_000; // Backend reaps idle sockets at 75s (app.ws.stale-after-ms)
const RECONNECT_DELAY_SEC = 4;

/**
 * Live WebSocket client matching backend `/ws` raw JSON protocol (WebSocketConfig.java + RealtimeEnvelope.java):
 *  - Server -> Admin: `incident_created`, `incident_updated`, `unit_location`, `pong`, `error`
 *  - Admin -> Server: `{"event":"ping"}` every 20s to keep session alive
 *  - Timestamp deduplication discards out-of-order frames per entity ID.
 */
export class DispatchSocketClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private countdownTimer: number | null = null;
  private pingTimer: number | null = null;
  private closedByClient = false;
  private lastSyncIso = new Date().toISOString();
  private readonly latestIncidentTs = new Map<string, number>();
  private readonly latestOperatorTs = new Map<string, number>();
  private readonly callbacks: DispatchSocketCallbacks;
  private readonly token: string;

  constructor(token: string, callbacks: DispatchSocketCallbacks) {
    this.token = token;
    this.callbacks = callbacks;
  }

  connect(): void {
    this.closedByClient = false;
    this.clearTimers();

    const separator = WS_BASE_URL.includes('?') ? '&' : '?';
    const url = `${WS_BASE_URL}${separator}token=${encodeURIComponent(this.token)}`;
    const startedAt = performance.now();

    try {
      this.ws = new WebSocket(url);
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws.onopen = () => {
      const latencySec = Number(((performance.now() - startedAt) / 1000).toFixed(1));
      this.lastSyncIso = new Date().toISOString();
      this.callbacks.onStatusChange({
        connected: true,
        reconnectingInSec: null,
        lastSyncIso: this.lastSyncIso,
        latencySec: Math.max(0.1, latencySec)
      });

      this.startHeartbeat();
      this.callbacks.onConnected?.();
    };

    this.ws.onmessage = (event) => {
      try {
        const frame = JSON.parse(String(event.data)) as RealtimeEnvelope;
        if (!frame || typeof frame.event !== 'string') return;

        const frameTsMs = frame.timestamp ? Date.parse(frame.timestamp) : Date.now();
        this.lastSyncIso = frame.timestamp || new Date().toISOString();

        switch (frame.event) {
          case 'incident_created':
          case 'incident_updated':
          case 'incident_assigned': {
            const inc = frame.data as IncidentResponse | null;
            if (!inc?.incidentId) return;
            const prevTs = this.latestIncidentTs.get(inc.incidentId) ?? 0;
            if (frameTsMs < prevTs) return; // drop out-of-order frame
            this.latestIncidentTs.set(inc.incidentId, frameTsMs);
            this.callbacks.onIncidentEvent(inc, frame.event);
            break;
          }
          case 'unit_location': {
            const op = frame.data as OperatorResponse | null;
            if (!op?.operatorId) return;
            const prevTs = this.latestOperatorTs.get(op.operatorId) ?? 0;
            if (frameTsMs < prevTs) return; // drop out-of-order location frame
            this.latestOperatorTs.set(op.operatorId, frameTsMs);
            this.callbacks.onUnitLocation(op);
            break;
          }
          case 'pong':
          case 'error':
          default:
            break;
        }
      } catch {
        // ignore malformed frames
      }
    };

    this.ws.onerror = () => {
      this.ws?.close();
    };

    this.ws.onclose = () => {
      this.stopHeartbeat();
      if (!this.closedByClient) {
        this.scheduleReconnect();
      }
    };
  }

  disconnect(): void {
    this.closedByClient = true;
    this.clearTimers();
    this.ws?.close();
    this.ws = null;
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.pingTimer = window.setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ event: 'ping' }));
      }
    }, HEARTBEAT_PING_MS);
  }

  private stopHeartbeat(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private scheduleReconnect(): void {
    this.clearTimers();
    let remaining = RECONNECT_DELAY_SEC;
    this.callbacks.onStatusChange({
      connected: false,
      reconnectingInSec: remaining,
      lastSyncIso: this.lastSyncIso,
      latencySec: 0
    });

    this.countdownTimer = window.setInterval(() => {
      remaining = Math.max(1, remaining - 1);
      this.callbacks.onStatusChange({
        connected: false,
        reconnectingInSec: remaining,
        lastSyncIso: this.lastSyncIso,
        latencySec: 0
      });
    }, 1000);

    this.reconnectTimer = window.setTimeout(() => {
      this.connect();
    }, RECONNECT_DELAY_SEC * 1000);
  }

  private clearTimers(): void {
    this.stopHeartbeat();
    if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
    if (this.countdownTimer !== null) window.clearInterval(this.countdownTimer);
    this.reconnectTimer = null;
    this.countdownTimer = null;
  }
}
