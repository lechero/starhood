import { expect, it } from 'vitest';
import { jdFromIso } from '../lib/astro/time';
import { planCourse } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { FlightSimulation } from '../lib/flight/simulation';
import { livingSol } from '../lib/world/system';
import { drawCourse } from './course-ink';
import { courseWells, sampleAt, timeMarks } from './course-wells';
import { previewSky } from './route-preview';
import { courseFrame, courseTracks, transitBearing, transitTilt } from './ship-course';

const epoch = jdFromIso('2026-12-31T06:23:24Z');
const plan = (to: string, drive: number, share?: number, from = 'earth') => {
  const sim = new FlightSimulation(livingSol, from, epoch);
  return planCourse(livingSol, {
    ...sim.order(to, drive),
    fuel: 1e9,
    mass: { dryKg: 1, tankKg: 1e9, cargoKg: 0 },
    constantDrive: true,
    ...(share && { plan: { nodes: [], share } }),
  });
};
const slow = plan('moon', 0.05);

it('measures the well against the drive, and leaves it out when the drive always wins', () => {
  const { origin, target } = courseWells(slow, livingSol.bodies);
  // The pull at this distance is 0.05 G.
  expect(origin!.strong).toBeGreaterThan(28_300);
  expect(origin!.strong).toBeLessThan(28_700);
  expect(target!.strong).toBeCloseTo(3162, -2);
  // The Moon's sphere of influence is some 66,000 km across her centre.
  expect(target!.reach).toBeGreaterThan(60_000);
  expect(target!.reach).toBeLessThan(72_000);
  expect(courseWells(plan('moon', 1), livingSol.bodies).origin!.strong).toBe(0);
});

it('finds when she is free of Earth and when the Moon takes over', () => {
  const { origin, target } = courseWells(slow, livingSol.bodies);
  expect(origin!.at).toBeGreaterThan(slow.departure);
  expect(origin!.at).toBeLessThan(slow.cutoff + 60);
  expect(target!.at).toBeGreaterThan(slow.cutoff);
  expect(target!.at).toBeLessThan(slow.arrival);
  const { i, u } = sampleAt(slow, target!.at!);
  const away = (k: number) => Math.hypot(...subtract(slow.samples[k].position, slow.targetPath[k]));
  expect(away(i) + (away(i + 1) - away(i)) * u).toBeCloseTo(target!.reach!, 3);
  // From the Moon she is inside Earth's sphere all the way.
  expect(courseWells(plan('earth', 0.05, undefined, 'moon'), livingSol.bodies).target!.at).toBeUndefined();
});

it('counts time in even steps of one unit, never crowding the arrival', () => {
  const trip = (hours: number) =>
    timeMarks({ departure: 1000, arrival: 1000 + hours * 3600 } as typeof slow).map((m) => m.label);
  expect(trip(28.3)).toEqual(['+6h', '+12h', '+18h', '+24h']);
  expect(trip(12.2)).toEqual(['+3h', '+6h', '+9h']);
  expect(trip(26 * 24)).toEqual(['+5d', '+10d', '+15d', '+20d']);
  expect(trip(0.9)).toEqual(['+10m', '+20m', '+30m', '+40m', '+50m']);
  expect(timeMarks({ departure: 1000, arrival: 1000 + 28.3 * 3600 } as typeof slow)[0].elapsed).toBe(1000 + 6 * 3600);
});

function labels(c: typeof slow, width: number, height: number) {
  const sky = previewSky(c, epoch, 'Windfall');
  const path = courseTracks(c);
  const eye = { azimuth: transitBearing(path, width, height), polar: transitTilt, distance: 1 };
  const f = courseFrame(sky, path, width, height, eye, 'Route', true);
  const said: string[] = [];
  const ctx = new Proxy(
    {
      fillText(text: string) {
        said.push(text);
      },
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: (s: string) => ({ width: 6 * s.length }),
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  ) as unknown as CanvasRenderingContext2D;
  drawCourse(ctx, f, sky, true, true, true, { route: true });
  return said;
}

it('names the well, the escape and the capture on the chart to the Moon', () => {
  const said = labels(slow, 1200, 800);
  for (const text of ['Depart', 'Free of Earth', 'Gravity well · 28,500 km', 'Moon’s gravity', 'Capture at Moon'])
    expect(said).toContain(text);
  // The same hours stand on her track and on the Moon's.
  expect(said.filter((text) => text === '+12h')).toHaveLength(2);
  expect(said).not.toContain('Escape from Earth');
});

it('shows the climb close up where a berth is narrower than a pixel', () => {
  const said = labels(plan('mars', 0.05), 1200, 800);
  expect(said).toContain('Escape from Earth');
  expect(said).toContain('Capture at Mars');
  expect(said.some((text) => text.startsWith('Free after '))).toBe(true);
});
