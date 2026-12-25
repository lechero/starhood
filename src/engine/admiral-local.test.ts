import { expect, it } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { FlightSimulation } from '../lib/flight/simulation';
import { livingSol } from '../lib/world/system';
import { blockSize, gridPoint, localPrimary, type GridPin } from './admiral-local';
import { LOCAL_LIMIT_KM } from './admiral-zoom';
import { fleetKey } from './capitals';
import { facilityKey } from './facilities';
import { Navigation } from './guidance';
import { localFrame, orbitScale } from './ship-local';
import { OrbitalPorts, type DeckStatus } from './ship-ports';
import { chartZoom } from './ship-zoom';

const simulation = new FlightSimulation(livingSol, 'earth', J2000);
const nav = new Navigation(simulation, () => {}, false, undefined, true);
const ports = new OrbitalPorts(J2000);
function state(t = 0) {
  simulation.clock.elapsed = t;
  simulation.sync();
  return ports.snapshot(nav.snapshot());
}

function chart(s: DeckStatus, km: number, pin?: GridPin, angle = 0.6, polar = 0.9, seed = 'earth') {
  const scale = orbitScale(s, seed);
  return localFrame(
    s,
    880,
    640,
    chartZoom(scale, km),
    angle,
    seed,
    polar,
    scale,
    { admiral: true, hullSize: 44 },
    undefined,
    { mix: 1, pin },
  );
}

it('centers the most massive body inside the requested radius, including when a lunar view opens to Earth', () => {
  const s = state();
  const lunar = chart(s, 10_000, undefined, 0, 0, 'moon');
  expect(lunar.id).toBe('moon');
  const wider = chart(s, 500_000, undefined, 0, 0, 'moon');
  expect(wider.id).toBe('earth');
  expect(wider.view.screen(wider.planets.find((p) => p.body.id === 'earth')!)).toMatchObject({ x: 0, y: 0 });
  expect(wider.planets.find((p) => p.body.id === 'moon')?.visible).toBe(true);
  expect(localPrimary(s, 'earth', LOCAL_LIMIT_KM)).toBe('earth');
  const moon = chart(s, 500_000, { key: 'moon', host: 'moon' });
  expect(moon.id).toBe('moon');
  expect(moon.grid?.reading.center.name).toBe('Moon');
  expect(s.reference).toBe('earth');
});

it('widens a lunar close-up to fit Earth on recenter and leaves a wider range intact', () => {
  const s = state();
  const earth = { key: 'earth', host: 'earth' };
  const frame = chart(s, 2085, earth, 0.6, 0.9, 'moon');
  expect(frame.reach).toBeCloseTo(frame.ring.host.radiusKm * 1.2);
  expect(chart(s, 500_000, earth, 0.6, 0.9, 'moon').reach).toBeCloseTo(500_000);
});

it('keeps the chosen vessel or station on the center pixel through time, zoom and rotation', () => {
  for (const t of [0, 731]) {
    const s = state(t);
    const before = [...s.state.position];
    for (const km of [8_000, 32_000, 2_000_000]) {
      const vessel = chart(s, km, { key: 'fleet/intrepid', host: 'earth' }, t * 0.01);
      const intrepid = vessel.fleet.find((p) => fleetKey(p.ship) === 'fleet/intrepid')!;
      expect(vessel.view.screen(intrepid)).toMatchObject({ x: 0, y: 0 });
      expect(intrepid.km).toBe(0);
      const moon = vessel.planets.find((p) => p.body.id === 'moon')!;
      expect(moon.km).toBeCloseTo(Math.hypot(...moon.offset.map((x, i) => x - intrepid.offset[i])), 5);
      expect(vessel.grid?.reading.center.name).toBe('Intrepid');
      const key = facilityKey(vessel.facilities[2].port);
      const station = chart(s, km, { key, host: 'earth' }, 1.53, t ? 1.1 : 0);
      const at = station.project(station.facilities[2].offset);
      expect(station.view.screen(at)).toMatchObject({ x: 0, y: 0 });
      expect(station.orbitAt(at)).toBeCloseTo(1);
      const flagship = chart(s, km, { key: 'aurora', host: 'earth' });
      expect(flagship.view.screen(flagship.ship)).toMatchObject({ x: 0, y: 0 });
    }
    expect(s.state.position).toEqual(before);
  }
});

it('keeps uniform physical blocks through the outer radius and inverts the cursor on the rotated plane', () => {
  const s = state();
  for (const km of [8_000, 95_000, 505_000, LOCAL_LIMIT_KM, 3_000_000]) {
    const frame = chart(s, km, undefined, -0.5, 2.4);
    expect(frame.reach).toBeCloseTo(Math.min(km, LOCAL_LIMIT_KM), 5);
    const block = frame.grid!.reading.block;
    expect(block).toBe(blockSize(frame.reach));
    expect(frame.reach / block).toBeGreaterThan(3);
    expect(frame.reach / block).toBeLessThan(7);
    const v: Vec3 = [block, -2 * block, 0];
    const point = frame.project(v);
    const vector = gridPoint(point, frame.reach / frame.radius, frame.angle, frame.polar)!;
    for (let i = 0; i < 3; i++) expect(vector[i]).toBeCloseTo(v[i], 6);
    expect(frame.project(v.map((x) => 2 * x) as Vec3).x).toBeCloseTo(2 * point.x, 6);
    expect(gridPoint(point, frame.reach / frame.radius, frame.angle, Math.PI / 2)).toBeUndefined();
  }
});
