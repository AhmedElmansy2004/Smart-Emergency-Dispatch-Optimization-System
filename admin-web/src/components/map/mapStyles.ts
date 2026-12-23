import type { StyleSpecification } from 'maplibre-gl';
import mapConfig from '../../config/mapConfig.json';
import type { ThemeMode } from '../../types/map';

const styleCache = new Map<ThemeMode, StyleSpecification>();

function buildFallbackRasterStyle(mode: ThemeMode): StyleSpecification {
  const cfg = mapConfig.styles[mode];
  return {
    version: 8,
    name: `alexandria-concept1-${mode}-fallback`,
    sources: {
      basemap: {
        type: 'raster',
        tiles: cfg.fallbackRaster,
        tileSize: 256,
        attribution: '© OpenStreetMap contributors · © CARTO'
      }
    },
    layers: [
      {
        id: 'background',
        type: 'background',
        paint: { 'background-color': cfg.colors.land }
      },
      {
        id: 'basemap-tiles',
        type: 'raster',
        source: 'basemap',
        minzoom: 0,
        maxzoom: 19
      }
    ]
  };
}

/**
 * Fetches OpenFreeMap vector style JSON and cleanly styles its actual OpenMapTiles
 * layers to match Concept 1 — Apple Maps Floating Liquid Glass in both Light and Obsidian Dark.
 * Falls back cleanly to CARTO raster tiles if the vector style endpoint is unreachable.
 */
export async function loadAlexandriaMapStyle(mode: ThemeMode): Promise<StyleSpecification> {
  const cached = styleCache.get(mode);
  if (cached) return structuredClone(cached);

  const cfg = mapConfig.styles[mode];
  const isDark = mode === 'dark';

  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5000);
    const res = await fetch(cfg.primaryVector, { signal: controller.signal });
    window.clearTimeout(timeout);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const style = (await res.json()) as StyleSpecification;
    const c = cfg.colors;

    if (Array.isArray(style.layers)) {
      for (const layer of style.layers) {
        const id = layer.id.toLowerCase();
        const paint = { ...((layer.paint ?? {}) as Record<string, unknown>) };

        if (layer.type === 'background') {
          paint['background-color'] = c.land;
        } else if (layer.type === 'fill') {
          if (id === 'water' || id.startsWith('water')) {
            paint['fill-color'] = c.water;
          } else if (id.includes('park') || id.includes('wood') || id.includes('grass') || id.includes('green')) {
            paint['fill-color'] = c.park;
            delete paint['fill-pattern'];
          } else if (id.includes('residential')) {
            paint['fill-color'] = isDark ? '#1E2127' : '#ECEBE4';
            paint['fill-opacity'] = 0.55;
          } else if (id.includes('building')) {
            paint['fill-color'] = isDark ? '#22262E' : '#E7E5DD';
            paint['fill-outline-color'] = isDark ? '#2B303A' : '#DCDAD0';
          }
        } else if (layer.type === 'line') {
          if (id === 'waterway') {
            paint['line-color'] = c.water;
          } else if (id.includes('motorway_inner') || id.includes('major_inner') || id.includes('trunk') || id.includes('primary')) {
            if (!id.includes('casing')) paint['line-color'] = c.arterial;
          } else if (id.includes('motorway_casing') || id.includes('major_casing')) {
            paint['line-color'] = isDark ? '#2B251A' : '#E4C987';
          } else if (id.includes('minor') || id.includes('secondary') || id.includes('tertiary') || id.includes('street') || id.includes('service')) {
            if (!id.includes('casing')) paint['line-color'] = c.road;
          }
        } else if (layer.type === 'symbol' && isDark) {
          // Boost dark-mode label contrast so Alexandria street & district names stay crisp
          if (id.includes('water_name')) {
            paint['text-color'] = '#6E7A8A';
            paint['text-halo-color'] = '#13161B';
          } else if (id.includes('highway_name') || id.includes('road')) {
            paint['text-color'] = '#98989F';
            paint['text-halo-color'] = '#1A1D22';
          } else if (id.includes('place') || id.includes('label')) {
            paint['text-color'] = '#AEAEB2';
            paint['text-halo-color'] = '#1A1D22';
          }
        }

        layer.paint = paint;
      }
    }

    styleCache.set(mode, style);
    return structuredClone(style);
  } catch {
    const fallback = buildFallbackRasterStyle(mode);
    styleCache.set(mode, fallback);
    return structuredClone(fallback);
  }
}

export const ALEXANDRIA_CENTER: [number, number] = [mapConfig.center[0], mapConfig.center[1]];
export const ALEXANDRIA_DEFAULT_ZOOM = mapConfig.defaultZoom;
export const ALEXANDRIA_MAX_BOUNDS: [[number, number], [number, number]] = [
  [mapConfig.bounds.west, mapConfig.bounds.south],
  [mapConfig.bounds.east, mapConfig.bounds.north]
];
