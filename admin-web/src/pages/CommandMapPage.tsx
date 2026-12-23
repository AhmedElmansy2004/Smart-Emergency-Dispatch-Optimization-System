import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchAdminSnapshot } from '../api/adminApi';
import { DispatchSocketClient } from '../api/dispatchSocket';
import { IS_MOCK_MODE } from '../api/httpClient';
import { fetchRoadRoute, trimRouteFromPoint, type RoadRoute } from '../api/routingApi';
import { AdminSessionPill } from '../components/command/AdminSessionPill';
import type { QueueFilter } from '../components/command/IncidentQueue';
import { LeftCommandSheet, type SheetTab } from '../components/command/LeftCommandSheet';
import { TelemetryIsland } from '../components/command/TelemetryIsland';
import { AlexandriaMap, type AlexandriaMapHandle } from '../components/map/AlexandriaMap';
import { ZoomControls } from '../components/map/ZoomControls';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { buildAlexandriaSnapshot } from '../mocks/alexandriaData';
import { advanceSimulationTick } from '../mocks/simulationEngine';
import type {
  AdminSnapshot,
  IncidentResponse,
  OperatorResponse,
  SimulationProfile,
  WsConnectionState
} from '../types/dispatch';

function readInitialProfile(): SimulationProfile {
  const q = new URLSearchParams(window.location.search).get('mode');
  return q === 'stress' ? 'stress' : 'baseline';
}

function readInitialWsOffline(): boolean {
  return new URLSearchParams(window.location.search).get('ws') === 'offline';
}

export function CommandMapPage() {
  const { theme } = useTheme();
  const { session, signOut } = useAuth();

  const [profile, setProfile] = useState<SimulationProfile>(readInitialProfile);
  const [wsOfflineSim, setWsOfflineSim] = useState<boolean>(readInitialWsOffline);
  const [snapshot, setSnapshot] = useState<AdminSnapshot>(() => buildAlexandriaSnapshot(readInitialProfile()));
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [activeTab, setActiveTab] = useState<SheetTab>('queue');
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('all');
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(() =>
    readInitialProfile() === 'stress' ? 'INC-99842' : 'INC-4091'
  );
  const [wsState, setWsState] = useState<WsConnectionState>(() => ({
    connected: !readInitialWsOffline(),
    reconnectingInSec: readInitialWsOffline() ? 4 : null,
    lastSyncIso: new Date().toISOString(),
    latencySec: 2.1
  }));

  const mapHandleRef = useRef<AlexandriaMapHandle | null>(null);
  const tickRef = useRef(0);
  const [activeRoad, setActiveRoad] = useState<{
    incidentId: string;
    operatorId: string;
    route: RoadRoute;
  } | null>(null);
  const activeRoadRef = useRef<{
    incidentId: string;
    operatorId: string;
    route: RoadRoute;
    progress: number;
  } | null>(null);

  // Switch between Baseline & Stress profiles cleanly in mock mode
  const handleProfileChange = useCallback((next: SimulationProfile) => {
    setProfile(next);
    const fresh = buildAlexandriaSnapshot(next);
    setSnapshot(fresh);
    setSelectedIncidentId(next === 'stress' ? 'INC-99842' : 'INC-4091');
    setQueueFilter('all');
    setActiveRoad(null);
    activeRoadRef.current = null;
  }, []);

  const selectedIncident = useMemo(
    () => snapshot.incidents.find((i) => i.incidentId === selectedIncidentId) ?? snapshot.incidents[0] ?? null,
    [snapshot.incidents, selectedIncidentId]
  );

  // Fetch real OpenStreetMap road geometry via OSRM for the selected assigned incident
  useEffect(() => {
    if (!selectedIncident || !selectedIncident.operatorId) {
      setActiveRoad(null);
      activeRoadRef.current = null;
      return;
    }

    const op = snapshot.operators.find((o) => o.operatorId === selectedIncident.operatorId);
    if (!op) {
      setActiveRoad(null);
      activeRoadRef.current = null;
      return;
    }

    const current = activeRoadRef.current;
    // Reuse existing cached road route unless incident/operator changed OR live operator drifted > 65m off-route
    if (
      current &&
      current.incidentId === selectedIncident.incidentId &&
      current.operatorId === op.operatorId
    ) {
      const { offRouteMeters } = trimRouteFromPoint(current.route.coordinates, [op.longitude, op.latitude]);
      if (offRouteMeters <= 65) return;
    }

    let cancelled = false;
    const cacheKey = `${selectedIncident.incidentId}:${op.operatorId}:${op.longitude.toFixed(3)},${op.latitude.toFixed(3)}`;

    fetchRoadRoute(
      [op.longitude, op.latitude],
      [selectedIncident.longitude, selectedIncident.latitude],
      cacheKey
    ).then((route) => {
      if (cancelled) return;
      const entry = {
        incidentId: selectedIncident.incidentId,
        operatorId: op.operatorId,
        route,
        progress: 0
      };
      activeRoadRef.current = entry;
      setActiveRoad({ incidentId: entry.incidentId, operatorId: entry.operatorId, route });
    });

    return () => {
      cancelled = true;
    };
  }, [selectedIncident?.incidentId, selectedIncident?.operatorId, snapshot.operators]);

  // Mock live 2.5s telemetry loop OR real Spring Boot REST + WebSocket wiring
  useEffect(() => {
    if (!IS_MOCK_MODE && session) {
      let active = true;
      fetchAdminSnapshot()
        .then((data) => {
          if (!active) return;
          setSnapshot(data);
          setSelectedIncidentId((prev) => prev ?? data.incidents[0]?.incidentId ?? null);
        })
        .catch(() => {
          // Keep current state; WebSocket status banner surfaces reconnect state
        });

      const socket = new DispatchSocketClient(session.token, {
        onSnapshot: (data) => {
          if (!active) return;
          setSnapshot(data);
          setNowMs(Date.now());
        },
        onStatusChange: (status) => {
          if (active) setWsState(status);
        }
      });
      socket.connect();

      return () => {
        active = false;
        socket.disconnect();
      };
    }

    // Mock mode: live 2.5s GPS ticks when connected, countdown when offline
    if (wsOfflineSim) {
      let remaining = 4;
      setWsState((prev) => ({ ...prev, connected: false, reconnectingInSec: remaining }));
      const timer = window.setInterval(() => {
        remaining = remaining <= 1 ? 4 : remaining - 1;
        setWsState((prev) => ({ ...prev, connected: false, reconnectingInSec: remaining }));
      }, 1000);
      return () => window.clearInterval(timer);
    }

    setWsState((prev) => ({
      ...prev,
      connected: true,
      reconnectingInSec: null,
      lastSyncIso: new Date().toISOString()
    }));

    const tickTimer = window.setInterval(() => {
      tickRef.current += 1;
      setNowMs(Date.now());
      if (activeRoadRef.current) {
        const nextProg = activeRoadRef.current.progress + 0.045;
        // Loop smoothly at 92% in demo mode so the active street route remains visible during inspection
        activeRoadRef.current = {
          ...activeRoadRef.current,
          progress: nextProg >= 0.92 ? 0.04 : nextProg
        };
      }
      setSnapshot((prev) => advanceSimulationTick(prev, tickRef.current, activeRoadRef.current));
      setWsState((prev) => ({
        ...prev,
        connected: true,
        reconnectingInSec: null,
        lastSyncIso: new Date().toISOString()
      }));
    }, 2500);

    return () => window.clearInterval(tickTimer);
  }, [session, wsOfflineSim]);

  const handleSelectIncident = useCallback((inc: IncidentResponse) => {
    setSelectedIncidentId(inc.incidentId);
    mapHandleRef.current?.flyToCoord(inc.longitude, inc.latitude);
  }, []);

  const handleSelectIncidentById = useCallback((incidentId: string) => {
    setSelectedIncidentId(incidentId);
  }, []);

  const handleFocusUnit = useCallback((op: OperatorResponse) => {
    mapHandleRef.current?.flyToCoord(op.longitude, op.latitude);
  }, []);

  return (
    <main style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      {/* Layer 1: Full-bleed WebGL Alexandria Map */}
      <AlexandriaMap
        theme={theme}
        incidents={snapshot.incidents}
        operators={snapshot.operators}
        selectedIncidentId={selectedIncident?.incidentId ?? null}
        activeRoadCoords={
          activeRoad && activeRoad.incidentId === selectedIncident?.incidentId
            ? activeRoad.route.coordinates
            : null
        }
        onSelectIncident={handleSelectIncidentById}
        clusterMode={profile === 'stress'}
        onMapReady={(handle) => {
          mapHandleRef.current = handle;
        }}
      />

      {/* Layer 2: Floating 22px Left Liquid Glass Command Sheet */}
      <LeftCommandSheet
        activeTab={activeTab}
        onTabChange={setActiveTab}
        stats={snapshot.stats}
        incidents={snapshot.incidents}
        operators={snapshot.operators}
        queueFilter={queueFilter}
        onQueueFilterChange={setQueueFilter}
        selectedIncident={selectedIncident}
        onSelectIncident={handleSelectIncident}
        onFocusUnit={handleFocusUnit}
        nowMs={nowMs}
        profile={profile}
        onProfileChange={handleProfileChange}
        wsOfflineSim={wsOfflineSim}
        onToggleWsOffline={() => setWsOfflineSim((v) => !v)}
      />

      {/* Layer 2: Non-overlapping Top Floating Chrome (Telemetry Island + Right Theme/Admin Cluster) */}
      <div
        style={{
          position: 'absolute',
          top: 20,
          left: 404,
          right: 20,
          zIndex: 10,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          pointerEvents: 'none'
        }}
      >
        <div style={{ flex: 1, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
          <div style={{ pointerEvents: 'auto' }}>
            <TelemetryIsland stats={snapshot.stats} ws={wsState} />
          </div>
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12, flexShrink: 0, pointerEvents: 'auto' }}>
          <ThemeToggle />
          <AdminSessionPill name={session?.name ?? 'Admin'} onSignOut={signOut} />
        </div>
      </div>

      {/* Layer 2: Bottom-Right 14px Liquid Glass Zoom Pill */}
      <ZoomControls
        onZoomIn={() => mapHandleRef.current?.zoomIn()}
        onZoomOut={() => mapHandleRef.current?.zoomOut()}
        onReset={() => mapHandleRef.current?.resetView()}
      />
    </main>
  );
}
