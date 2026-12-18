import type { Body } from '../astro/types';

export const MAX_THRUST = 0.005; // km/s²
export const FORECAST_STEPS = 360;
export const TRAIL_POINTS = 240;
export const FLIGHT_RATES = [1, 30, 120, 600, 3000, 18000] as const;
export type Control = 'left' | 'right' | 'pitchUp' | 'pitchDown' | 'rollLeft' | 'rollRight' | 'thrust' | 'reverse';
export const launchable = (body: Body) => !!body.massKg && (body.kind === 'planet' || body.id === 'moon');
