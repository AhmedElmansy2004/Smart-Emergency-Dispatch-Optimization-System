import { useEffect, useRef, useState } from 'react';
import maplibregl, { type GeoJSONSource, type Map as MapLibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { LngLat } from '../../api/routingApi';
import { trimRouteFromPoint } from '../../api/routingApi';
import type { IncidentResponse, OperatorResponse } from '../../types/dispatch';
import type { ThemeMode } from '../../types/map';
import { computeAgingPriority, formatIncidentCode, formatAssignment } from '../../types/dispatch';
import {
  ALEXANDRIA_CENTER,
  ALEXANDRIA_DEFAULT_ZOOM,
  ALEXANDRIA_MAX_BOUNDS,
  loadAlexandriaMapStyle
} from './mapStyles';

// Enable right-to-left bidirectional Arabic shaping & connected glyphs on Alexandria street/district labels
const RTL_TEXT_PLUGIN_URL = 'https://unpkg.com/@mapbox/mapbox-gl-rtl-text@0.3.0/dist/mapbox-gl-rtl-text.js';
if (maplibregl.getRTLTextPluginStatus() === 'unavailable') {
  void maplibregl.setRTLTextPlugin(RTL_TEXT_PLUGIN_URL, false).catch(() => {
    // non-fatal if offline; map still renders
  });
}

export interface AlexandriaMapHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  flyToCoord: (lng: number, lat: number) => void;
}

interface AlexandriaMapProps {
  theme: ThemeMode;
  incidents: IncidentResponse[];
  operators: OperatorResponse[];
  selectedIncidentId: string | null;
  activeRoadCoords?: LngLat[] | null;
  selectedEtaSeconds?: number | null;
  onSelectIncident?: (incidentId: string) => void;
  clusterMode?: boolean;
  interactive?: boolean;
  showCallout?: boolean;
  onMapReady?: (handle: AlexandriaMapHandle) => void;
}

function buildRoutesGeoJson(
  incidents: IncidentResponse[],
  operators: OperatorResponse[],
  selectedIncidentId: string | null,
  clusterMode: boolean,
  activeRoadCoords?: LngLat[] | null
): GeoJSON.FeatureCollection {
  const opMap = new Map(operators.map((o) => [o.operatorId, o]));
  const features: GeoJSON.Feature[] = [];

  for (const inc of incidents) {
    if (!inc.operatorId) continue;
    if (!Number.isFinite(inc.latitude) || !Number.isFinite(inc.longitude)) continue;
    const isSelected = inc.incidentId === selectedIncidentId;
    if (clusterMode && !isSelected) continue;
    const op = opMap.get(inc.operatorId);
    if (!op || !Number.isFinite(op.latitude) || !Number.isFinite(op.longitude)) continue;

    let coords: LngLat[];
    if (isSelected && activeRoadCoords && activeRoadCoords.length >= 2) {
      // Snap route along real Alexandria roads & trim passed segments behind the live unit
      const { remaining } = trimRouteFromPoint(activeRoadCoords, [op.longitude, op.latitude]);
      coords = remaining.length >= 2 ? remaining : activeRoadCoords;
    } else {
      const elbow: LngLat = [inc.longitude, op.latitude];
      coords = [
        [op.longitude, op.latitude],
        elbow,
        [inc.longitude, inc.latitude]
      ];
    }

    features.push({
      type: 'Feature',
      properties: { kind: isSelected ? 'active' : 'secondary', incidentId: inc.incidentId },
      geometry: {
        type: 'LineString',
        coordinates: coords
      }
    });
  }

  // Edge Case B subtle candidate vector in Baseline mode (MED-008 between INC-4089 and INC-4086)
  if (!clusterMode) {
    const med8 = opMap.get('MED-008');
    const inc89 = incidents.find((i) => i.incidentId === 'INC-4089');
    if (med8 && inc89) {
      features.push({
        type: 'Feature',
        properties: { kind: 'candidate', incidentId: inc89.incidentId },
        geometry: {
          type: 'LineString',
          coordinates: [
            [med8.longitude, med8.latitude],
            [inc89.longitude, inc89.latitude]
          ]
        }
      });
    }
  }

  return { type: 'FeatureCollection', features };
}

function buildUnitsGeoJson(operators: OperatorResponse[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: operators
      .filter((op) => Number.isFinite(op.latitude) && Number.isFinite(op.longitude))
      .map((op) => ({
        type: 'Feature',
        properties: {
          operatorId: op.operatorId,
          status: op.status
        },
        geometry: {
          type: 'Point',
          coordinates: [op.longitude, op.latitude]
        }
      }))
  };
}

function buildIncidentsGeoJson(
  incidents: IncidentResponse[],
  selectedIncidentId: string | null
): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: incidents
      .filter((inc) => Number.isFinite(inc.latitude) && Number.isFinite(inc.longitude))
      .map((inc) => ({
        type: 'Feature',
        properties: {
          incidentId: inc.incidentId,
          severity: inc.severity,
          status: inc.status,
          selected: inc.incidentId === selectedIncidentId ? 1 : 0
        },
        geometry: {
          type: 'Point',
          coordinates: [inc.longitude, inc.latitude]
        }
      }))
  };
}

function addOverlayLayers(
  map: MapLibreMap,
  theme: ThemeMode,
  clusterMode: boolean,
  routesData: GeoJSON.FeatureCollection,
  unitsData: GeoJSON.FeatureCollection,
  incidentsData: GeoJSON.FeatureCollection
): void {
  const isDark = theme === 'dark';
  const rim = isDark ? '#1C1C1E' : '#FFFFFF';
  const routeBlue = isDark ? '#3F9EFF' : '#0071EC';
  const green = isDark ? '#34D374' : '#1A8F4E';
  const busy = isDark ? '#3F9EFF' : '#0071EC';
  const off = isDark ? '#98989F' : '#636368';
  const red = isDark ? '#D4312C' : '#C62828';
  const orange = isDark ? '#C2410C' : '#B8420A';
  const amber = isDark ? '#F0B429' : '#B45309';
  const purple = isDark ? '#A855F7' : '#7C3AED';
  const pink = isDark ? '#F472B6' : '#DB2777';
  const cand = isDark ? '#98989F' : '#636368';

  if (!map.getSource('routes')) {
    map.addSource('routes', { type: 'geojson', data: routesData });
  }
  if (!map.getSource('units')) {
    map.addSource('units', { type: 'geojson', data: unitsData });
  }
  if (!map.getSource('incidents')) {
    map.addSource('incidents', {
      type: 'geojson',
      data: incidentsData,
      cluster: clusterMode,
      clusterRadius: 48,
      clusterMaxZoom: 15
    });
  }

  // Secondary & candidate routes
  map.addLayer({
    id: 'routes-candidate',
    type: 'line',
    source: 'routes',
    filter: ['==', ['get', 'kind'], 'candidate'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': cand,
      'line-width': 2.5,
      'line-opacity': 0.5,
      'line-dasharray': [2, 2]
    }
  });

  // Active Apple Blue dispatch route (subtle white/obsidian casing + crisp Apple Blue road path)
  map.addLayer({
    id: 'routes-active-casing',
    type: 'line',
    source: 'routes',
    filter: ['==', ['get', 'kind'], 'active'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': rim,
      'line-width': 8.5,
      'line-opacity': isDark ? 0.8 : 0.92
    }
  });

  map.addLayer({
    id: 'routes-active',
    type: 'line',
    source: 'routes',
    filter: ['==', ['get', 'kind'], 'active'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': routeBlue,
      'line-width': 5,
      'line-opacity': 0.98
    }
  });

  // Unit pins (white/obsidian rimmed circles)
  map.addLayer({
    id: 'units-pins',
    type: 'circle',
    source: 'units',
    paint: {
      'circle-radius': ['case', ['==', ['get', 'status'], 'OFF_DUTY'], 5.5, 7],
      'circle-color': [
        'match',
        ['get', 'status'],
        'AVAILABLE', green,
        'BUSY', busy,
        off
      ],
      'circle-stroke-width': 2.5,
      'circle-stroke-color': rim,
      'circle-opacity': 0.96
    }
  });

  // Selected incident soft concentric halo
  map.addLayer({
    id: 'incidents-selected-halo',
    type: 'circle',
    source: 'incidents',
    filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'selected'], 1]],
    paint: {
      'circle-radius': 20,
      'circle-color': red,
      'circle-opacity': isDark ? 0.28 : 0.18
    }
  });

  // Unclustered incident beacons
  map.addLayer({
    id: 'incidents-pins',
    type: 'circle',
    source: 'incidents',
    filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-radius': ['case', ['==', ['get', 'selected'], 1], 9, 7],
      'circle-color': [
        'match',
        ['get', 'severity'],
        5, red,
        4, orange,
        3, amber,
        2, purple,
        pink
      ],
      'circle-stroke-width': 2.5,
      'circle-stroke-color': rim
    }
  });

  // High-density stress-test cluster circles (+142, +118, +86...)
  if (clusterMode) {
    map.addLayer({
      id: 'incidents-clusters',
      type: 'circle',
      source: 'incidents',
      filter: ['has', 'point_count'],
      paint: {
        'circle-color': [
          'step',
          ['get', 'point_count'],
          busy,
          75, orange,
          120, red
        ],
        'circle-radius': [
          'step',
          ['get', 'point_count'],
          19,
          75, 22,
          120, 26
        ],
        'circle-stroke-width': 3,
        'circle-stroke-color': rim
      }
    });

    map.addLayer({
      id: 'incidents-cluster-count',
      type: 'symbol',
      source: 'incidents',
      filter: ['has', 'point_count'],
      layout: {
        'text-field': ['concat', '+', ['to-string', ['get', 'point_count']]],
        'text-font': ['Noto Sans Bold', 'Open Sans Bold', 'Arial Unicode MS Bold'],
        'text-size': 12
      },
      paint: {
        'text-color': [
          'step',
          ['get', 'point_count'],
          isDark ? '#111214' : '#FFFFFF',
          75, '#FFFFFF'
        ]
      }
    });
  }
}

export function AlexandriaMap({
  theme,
  incidents,
  operators,
  selectedIncidentId,
  activeRoadCoords = null,
  selectedEtaSeconds = null,
  onSelectIncident,
  clusterMode = false,
  interactive = true,
  showCallout = true,
  onMapReady
}: AlexandriaMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const styleLoadedRef = useRef(false);
  const styleSeqRef = useRef(0);
  const [calloutPos, setCalloutPos] = useState<{ x: number; y: number } | null>(null);

  const latestRef = useRef({
    incidents,
    operators,
    selectedIncidentId,
    activeRoadCoords,
    clusterMode,
    theme,
    onSelectIncident
  });
  latestRef.current = {
    incidents,
    operators,
    selectedIncidentId,
    activeRoadCoords,
    clusterMode,
    theme,
    onSelectIncident
  };

  const selectedIncident = incidents.find((i) => i.incidentId === selectedIncidentId) ?? null;

  // Project the ONE selected incident coordinate onto screen pixels for the crisp floating callout pill
  const syncCalloutPosition = () => {
    const map = mapRef.current;
    const { incidents: curInc, selectedIncidentId: curSel } = latestRef.current;
    if (!map || !curSel || !showCallout) {
      setCalloutPos(null);
      return;
    }
    const target = curInc.find((i) => i.incidentId === curSel);
    if (!target || !Number.isFinite(target.latitude) || !Number.isFinite(target.longitude)) {
      setCalloutPos(null);
      return;
    }
    const pt = map.project([target.longitude, target.latitude]);
    if (pt.x < 395 || pt.x > window.innerWidth - 40 || pt.y < 70 || pt.y > window.innerHeight - 60) {
      setCalloutPos(null);
      return;
    }
    setCalloutPos({ x: Math.round(pt.x), y: Math.round(pt.y) });
  };

  // Apply style + re-attach WebGL overlay layers reliably (diff: false prevents MapLibre v5 from skipping style.load)
  const applyThemeAndOverlays = (map: MapLibreMap, nextTheme: ThemeMode) => {
    const seq = ++styleSeqRef.current;
    styleLoadedRef.current = false;

    loadAlexandriaMapStyle(nextTheme).then((style) => {
      if (seq !== styleSeqRef.current || mapRef.current !== map) return;

      const onStyleReady = () => {
        if (seq !== styleSeqRef.current || mapRef.current !== map) return;
        styleLoadedRef.current = true;
        const {
          incidents: inc,
          operators: ops,
          selectedIncidentId: sel,
          activeRoadCoords: road,
          clusterMode: cl,
          theme: th
        } = latestRef.current;
        addOverlayLayers(
          map,
          th,
          cl,
          buildRoutesGeoJson(inc, ops, sel, cl, road),
          buildUnitsGeoJson(ops),
          buildIncidentsGeoJson(inc, sel)
        );
        syncCalloutPosition();
      };

      // Register listener BEFORE setStyle({ diff: false }) so synchronous or async style.load is ALWAYS caught
      map.once('style.load', onStyleReady);
      map.setStyle(style, { diff: false });
    });
  };

  // Initialize MapLibre GL JS once
  useEffect(() => {
    if (!containerRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {},
        layers: [{ id: 'init-bg', type: 'background', paint: { 'background-color': theme === 'dark' ? '#1A1D22' : '#F3F2EC' } }]
      },
      center: ALEXANDRIA_CENTER,
      zoom: ALEXANDRIA_DEFAULT_ZOOM,
      minZoom: 11.5,
      maxZoom: 18,
      maxBounds: ALEXANDRIA_MAX_BOUNDS,
      interactive,
      dragRotate: false,
      pitchWithRotate: false,
      attributionControl: { compact: true }
    });

    mapRef.current = map;

    const handle: AlexandriaMapHandle = {
      zoomIn: () => map.zoomIn({ duration: 240 }),
      zoomOut: () => map.zoomOut({ duration: 240 }),
      resetView: () => map.flyTo({ center: ALEXANDRIA_CENTER, zoom: ALEXANDRIA_DEFAULT_ZOOM, duration: 480 }),
      flyToCoord: (lng, lat) => map.flyTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), 14.8), duration: 420 })
    };
    onMapReady?.(handle);

    map.on('move', syncCalloutPosition);
    map.on('zoom', syncCalloutPosition);

    map.on('click', 'incidents-pins', (e) => {
      const id = e.features?.[0]?.properties?.incidentId;
      if (typeof id === 'string') latestRef.current.onSelectIncident?.(id);
    });
    map.on('mouseenter', 'incidents-pins', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'incidents-pins', () => { map.getCanvas().style.cursor = ''; });

    map.on('click', 'incidents-clusters', async (e) => {
      const feature = e.features?.[0];
      if (!feature || feature.geometry.type !== 'Point') return;
      const clusterId = feature.properties?.cluster_id;
      const src = map.getSource('incidents') as GeoJSONSource | undefined;
      if (!src || typeof clusterId !== 'number') return;
      try {
        const nextZoom = await src.getClusterExpansionZoom(clusterId);
        map.easeTo({
          center: feature.geometry.coordinates as [number, number],
          zoom: nextZoom,
          duration: 360
        });
      } catch {
        // ignore expansion error
      }
    });
    map.on('mouseenter', 'incidents-clusters', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'incidents-clusters', () => { map.getCanvas().style.cursor = ''; });

    return () => {
      styleSeqRef.current += 1;
      styleLoadedRef.current = false;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load & re-apply map style cleanly on mount and whenever theme or clusterMode changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    applyThemeAndOverlays(map, theme);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, clusterMode]);

  // Fast 60-FPS GeoJSON data update on every 2.5s tick or selection change (no style reload!)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;

    const rSrc = map.getSource('routes') as GeoJSONSource | undefined;
    const uSrc = map.getSource('units') as GeoJSONSource | undefined;
    const iSrc = map.getSource('incidents') as GeoJSONSource | undefined;

    rSrc?.setData(buildRoutesGeoJson(incidents, operators, selectedIncidentId, clusterMode, activeRoadCoords));
    uSrc?.setData(buildUnitsGeoJson(operators));
    iSrc?.setData(buildIncidentsGeoJson(incidents, selectedIncidentId));
    syncCalloutPosition();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incidents, operators, selectedIncidentId, activeRoadCoords, clusterMode]);

  const activeCalloutMeta = selectedIncident
    ? (() => {
        const { priority } = computeAgingPriority(selectedIncident.severity, selectedIncident.reportedAt);
        const isPending = selectedIncident.status === 'PENDING' || !selectedIncident.operatorId;
        return {
          title: `${formatIncidentCode(selectedIncident.incidentId)} · ${selectedIncident.district ?? 'Alexandria'}`,
          right: isPending
            ? `PRI ${priority.toFixed(2)} · Pending`
            : formatAssignment(selectedIncident, operators, selectedEtaSeconds),
          isUrgent: isPending
        };
      })()
    : null;

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} aria-label="Alexandria Live Dispatch Map" />

      {/* ONLY ONE clean floating callout pill on the active selected incident */}
      {showCallout && calloutPos && activeCalloutMeta && (
        <div
          className="liquid-glass-strong"
          style={{
            position: 'absolute',
            left: calloutPos.x,
            top: calloutPos.y + 24,
            transform: 'translateX(-50%)',
            zIndex: 5,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            height: 32,
            padding: '0 14px',
            borderRadius: 'var(--radius-pill)',
            boxShadow: 'var(--shadow-pill)',
            pointerEvents: 'none',
            whiteSpace: 'nowrap'
          }}
        >
          <span
            aria-hidden="true"
            style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--sev-5-solid)', flexShrink: 0 }}
          />
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
            {activeCalloutMeta.title}
          </span>
          <span aria-hidden="true" style={{ width: 1, height: 12, background: 'var(--border-default)' }} />
          <span
            className="mono"
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: activeCalloutMeta.isUrgent ? 'var(--sev-5-fg)' : 'var(--accent-text)'
            }}
          >
            {activeCalloutMeta.right}
          </span>
        </div>
      )}
    </div>
  );
}
