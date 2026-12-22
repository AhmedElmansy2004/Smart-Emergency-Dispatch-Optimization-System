import type { AdminSnapshot, WsConnectionState } from '../types/dispatch';
import { WS_BASE_URL } from './httpClient';

export interface DispatchSocketCallbacks {
  onSnapshot: (snapshot: AdminSnapshot) => void;
  onStatusChange: (status: WsConnectionState) => void;
}

/**
 * Live WebSocket client for `/ws/admin` (used when VITE_DATA_MODE=live).
 * Handles automatic reconnection countdowns and exposes lastSyncIso for the TelemetryIsland outage pill.
 */
export class DispatchSocketClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private countdownTimer: number | null = null;
  private closedByClient = false;
  private lastSyncIso = new Date().toISOString();
  private readonly callbacks: DispatchSocketCallbacks;
  private readonly token: string;

  constructor(token: string, callbacks: DispatchSocketCallbacks) {
    this.token = token;
    this.callbacks = callbacks;
  }

  connect(): void {
    this.closedByClient = false;
    this.clearTimers();

    const url = `${WS_BASE_URL}?token=${encodeURIComponent(this.token)}`;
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
        latencySec: Math.max(0.2, latencySec)
      });
    };

    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(String(event.data)) as AdminSnapshot;
        this.lastSyncIso = data.syncedAt || new Date().toISOString();
        this.callbacks.onSnapshot(data);
      } catch {
        // ignore malformed frames
      }
    };

    this.ws.onerror = () => {
      this.ws?.close();
    };

    this.ws.onclose = () => {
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

  private scheduleReconnect(): void {
    this.clearTimers();
    let remaining = 4;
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
    }, 4000);
  }

  private clearTimers(): void {
    if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
    if (this.countdownTimer !== null) window.clearInterval(this.countdownTimer);
    this.reconnectTimer = null;
    this.countdownTimer = null;
  }
}
