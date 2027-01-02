import type { Body } from '../astro/types';

export const G = 0.00980665; // standard gravity, km/s²
export const DRIVE_SETTINGS = [1, 1.5, 2, 2.5, 3] as const;
// Only the Uncharted transfer planner offers the efficient cruise settings.
export const LOW_DRIVES = [0.05, 0.1, 0.25, 0.5, 0.75] as const;
export const TRANSFER_DRIVES = [...LOW_DRIVES, ...DRIVE_SETTINGS] as const;
/** Shared with the economy estimates and departure ranking. At low power
 * take the additional engine time mostly out of the coast. The square-root
 * floor leaves room to turn and brake even on a short lunar crossing. */
export const cruiseSpeed = (range: number, drive: number, pace = 1) =>
  (range < 1e6 ? 4 + 2 * Math.max(0, drive - 1) : 64 + 20 * Math.max(0, drive - 1)) * pace;
export function transferDuration(range: number, drive: number, cruise = cruiseSpeed(range, drive)) {
  const limit = drive * G;
  return Math.max(range / cruise + cruise / limit, (drive < 1 ? 2.4 : 6) * Math.sqrt(range / limit), 600);
}
export const MAX_THRUST = 3 * G;
export const FORMATIONS = ['Wedge', 'Line', 'Column'] as const;
export type Shape = (typeof FORMATIONS)[number];
export const FLIGHT_RATES = [1, 120, 600, 3000, 18000, 86400, 432000, 4320000, 43200000] as const;
export const launchable = (body: Body) => !!body.massKg && (body.kind === 'planet' || body.id === 'moon');
