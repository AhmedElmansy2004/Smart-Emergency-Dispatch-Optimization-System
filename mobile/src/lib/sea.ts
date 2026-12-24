import type { LatLng } from './types';

/**
 * Alexandria's shoreline, like the admin web's alexandriaCoastLat, but following the coast instead of
 * one straight line. [longitude, latitude] points about 1 km offshore from Agami to Montaza (so the
 * Corniche and the beaches are still land), and further out past Abu Qir.
 */
const COAST: readonly (readonly [number, number])[] = [
  [29.5, 31.13], // west of Agami: open sea north of this
  [29.74, 31.13], // Agami
  [29.78, 31.16],
  [29.83, 31.2], // El Max
  [29.86, 31.215], // Ras El Tin
  [29.885, 31.225], // Qaitbay
  [29.94, 31.237], // Shatby
  [29.95, 31.246], // Stanley
  [29.965, 31.257], // San Stefano
  [29.985, 31.277], // Miami
  [30.0, 31.288], // Mandara
  [30.02, 31.3], // Montaza
  [30.03, 31.37], // past the Abu Qir headland and its islands
  [30.33, 31.37], // Abu Qir bay, up to the Rosetta coast
];

/** The shoreline's latitude at this longitude, or null outside Alexandria. */
function coastLat(lng: number): number | null {
  for (let i = 1; i < COAST.length; i++) {
    const [x0, y0] = COAST[i - 1];
    const [x1, y1] = COAST[i];
    if (lng >= x0 && lng <= x1) return y0 + ((lng - x0) / (x1 - x0)) * (y1 - y0);
  }
  return null;
}

/** True if the point is in the sea off Alexandria, where no unit can be sent. */
export function isInSea({ latitude, longitude }: LatLng): boolean {
  const coast = coastLat(longitude);
  return coast != null && latitude > coast;
}
