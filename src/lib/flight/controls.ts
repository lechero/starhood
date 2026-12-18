import type { Body } from '../astro/types';

export const G = 0.00980665; // standard gravity, km/s²
export const DRIVE_SETTINGS = [1, 1.5, 2, 2.5, 3] as const;
export const MAX_THRUST = 3 * G;
export const FORMATIONS = ['Wedge', 'Line', 'Column'] as const;
export type Shape = (typeof FORMATIONS)[number];
export const FLIGHT_RATES = [1, 120, 600, 3000, 18000, 86400, 432000, 4320000, 43200000] as const;
export const launchable = (body: Body) => !!body.massKg && (body.kind === 'planet' || body.id === 'moon');
