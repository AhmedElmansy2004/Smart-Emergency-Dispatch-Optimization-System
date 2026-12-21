import { samplePointAlongRoute, type LngLat, type RoadRoute } from '../api/routingApi';
import type { AdminSnapshot, OperatorResponse } from '../types/dispatch';
import { clampToAlexandriaLand } from './alexandriaData';

export interface ActiveRoadFollow {
  incidentId: string;
  operatorId: string;
  route: RoadRoute;
  progress: number; // 0..1 along road polyline
}

/**
 * Advances operator GPS coordinates smoothly every 2.5s tick:
 * - If the active selected operator has a fetched OSRM road polyline, it drives along the real road vertices.
 * - Other BUSY operators step gently toward their assigned incident.
 * - AVAILABLE operators patrol gently along Alexandria corridors.
 */
export function advanceSimulationTick(
  snapshot: AdminSnapshot,
  tickIndex: number,
  activeRoad?: ActiveRoadFollow | null
): AdminSnapshot {
  const incidentById = new Map(snapshot.incidents.map((i) => [i.incidentId, i]));

  const nextOperators: OperatorResponse[] = snapshot.operators.map((op, idx) => {
    if (op.status === 'OFF_DUTY') return op;

    // Drive active selected operator directly along real OSRM Alexandria streets
    if (activeRoad && op.operatorId === activeRoad.operatorId && activeRoad.route.coordinates.length >= 2) {
      const [lng, lat]: LngLat = samplePointAlongRoute(activeRoad.route.coordinates, activeRoad.progress);
      return { ...op, latitude: lat, longitude: lng };
    }

    if (op.status === 'BUSY' && op.assignedIncidentId) {
      const target = incidentById.get(op.assignedIncidentId);
      if (target) {
        const dLat = target.latitude - op.latitude;
        const dLng = target.longitude - op.longitude;
        const dist = Math.hypot(dLat, dLng);
        if (dist > 0.0005) {
          const step = Math.min(0.00028, dist * 0.14);
          const next = clampToAlexandriaLand(
            op.latitude + (dLat / dist) * step,
            op.longitude + (dLng / dist) * step
          );
          return { ...op, latitude: next.lat, longitude: next.lng };
        }
      }
      return op;
    }

    if ((idx + tickIndex) % 3 !== 0) return op;
    const angle = ((idx * 47 + tickIndex * 23) % 360) * (Math.PI / 180);
    const next = clampToAlexandriaLand(
      op.latitude + Math.sin(angle) * 0.00022,
      op.longitude + Math.cos(angle) * 0.00026
    );
    return { ...op, latitude: next.lat, longitude: next.lng };
  });

  // Update active incident ETA smoothly (synced with remaining road progress when available)
  const nextIncidents = snapshot.incidents.map((inc) => {
    if (activeRoad && inc.incidentId === activeRoad.incidentId) {
      const remSec = Math.max(6, Math.round(activeRoad.route.durationSeconds * (1 - activeRoad.progress)));
      return { ...inc, etaSeconds: remSec };
    }
    if (inc.status === 'ASSIGNED' && typeof inc.etaSeconds === 'number' && inc.etaSeconds > 8) {
      return { ...inc, etaSeconds: Math.max(8, inc.etaSeconds - 2) };
    }
    return inc;
  });

  return {
    ...snapshot,
    incidents: nextIncidents,
    operators: nextOperators,
    syncedAt: new Date().toISOString()
  };
}
