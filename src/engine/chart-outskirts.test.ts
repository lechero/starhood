import { expect, it } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { norm } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { FlightSimulation } from '../lib/flight/simulation';
import { livingSol } from '../lib/world/system';
import { capitals } from './capitals';
import { OrbitInput } from './camera';
import { chartFlight, chartRuler, lensAt, lensRange, morphCharts, near } from './chart-glide';
import { fleetObserver } from './fleet-observer';
import { Navigation } from './guidance';
import { localFrame, orbitScale } from './ship-local';
import { OrbitalPorts } from './ship-ports';
import { solarFrame } from './ship-solar';
import { CameraTravel, LOCAL_SYSTEM, NAV_WIDE, SOLAR_FIT, SOLAR_MAX, SOLAR_MIN, chartZoom, orbitReach } from './ship-zoom';

const [width, height] = [1720, 788];

function status() {
  const nav = new Navigation(new FlightSimulation(livingSol, 'earth', J2000), () => {}, false, undefined, true);
  const deck = new OrbitalPorts(J2000).snapshot(nav.snapshot());
  return fleetObserver(
    deck,
    capitals.find((ship) => ship.hull === 'avendahl')!,
  )!;
}

function charts(km: number, polar = 0.4) {
  const { ship, status: s } = status();
  const scale = orbitScale(s, 'earth');
  const draw = (follow: object) =>
    localFrame(s, width, height, chartZoom(scale, km), 0.4, 'earth', polar, scale, { ...ship, ...follow });
  return {
    s,
    bare: draw({}),
    local: draw({ admiral: true }),
    solar: solarFrame(s, width, height, km, 0.4, false, polar, { ...ship, admiral: true }),
  };
}

it('shows every world with the Admiral, however far past the range of the chart', () => {
  for (const km of [0.31, 0.65].map((au) => au * 149597870.7)) {
    const { s, bare, local } = charts(km);
    const past = local.planets.filter((p) => p.km > local.reach);
    expect(past.map((p) => p.body.id)).toEqual(expect.arrayContaining(['mars', 'jupiter', 'neptune']));
    const marked = new Map(local.beyond.flatMap((mark) => mark.members.map((p) => [p.id, p] as const)));
    for (const p of past) {
      expect(bare.planets.find((q) => q.body === p.body)!.visible).toBe(false);
      expect(p.away).toBe(true);
      // On the view in her own place, or marked at its edge. Never both.
      expect(p.visible, p.body.id).toBe(!marked.has(p.body.id));
      const there = s.bodies.find((b) => b.body === p.body)!.position;
      const offset = subtract(there, local.ring.position);
      expect(p.km).toBeCloseTo(norm(offset), 0);
      const at = local.project(offset);
      expect([p.x, p.y]).toEqual([at.x, at.y]);
      expect(marked.get(p.body.id)?.km ?? p.km).toBe(p.km);
    }
    expect(local.sun!.km).toBeCloseTo(norm(local.ring.position), 0);
  }
});

it('leaves a chart with nobody to follow as it was', () => {
  const { s } = charts(SOLAR_FIT);
  const frame = localFrame(s, width, height, 2.6, 0.4, 'earth', 0.4, orbitScale(s, 'earth'));
  expect(frame.sun).toBeUndefined();
  expect(frame.resolve).toBe(1);
  for (const p of frame.planets) if (p.km > frame.reach) expect(p.visible).toBe(false);
});

it('zooms the orbit chart at one pace in kilometres across every fit', () => {
  const { s } = charts(SOLAR_FIT);
  const scale = orbitScale(s, 'earth');
  const surface = Object.assign(new EventTarget(), { hasPointerCapture: () => false }) as unknown as HTMLElement;
  const input = new OrbitInput(surface, () => {});
  const from = orbitReach(scale, 1.6),
    to = orbitReach(scale, 3.4);
  Object.assign(input, { minDistance: 0.1, maxDistance: 4, zoomFrequency: 14 });
  input.setDistance(1.6);
  input.setRuler(chartRuler(scale));
  expect(input.distance).toBeCloseTo(1.6);
  // Keep the goal a fixed way ahead, as a steady wheel does.
  const levels: number[] = [];
  for (let i = 0; i < 1200; i++) {
    input.zoomTo(chartZoom(scale, orbitReach(scale, input.distance) * 1.5));
    input.update(1 / 120);
    const km = orbitReach(scale, input.distance);
    if (km > to) break;
    if (km > from * 3) levels.push(Math.log(km));
  }
  expect(Math.exp(levels[0])).toBeLessThan(orbitReach(scale, LOCAL_SYSTEM));
  expect(Math.exp(levels.at(-1)!)).toBeGreaterThan(orbitReach(scale, NAV_WIDE));
  const pace = levels.slice(1).map((v, i) => v - levels[i]);
  expect(Math.max(...pace) / Math.min(...pace)).toBeLessThan(1.05);
  const { distance } = input;
  input.setRuler();
  expect(input.distance).toBeCloseTo(distance);
});

it('carries a range from one lens to the next and cuts only where there is nothing to pass', () => {
  const { s } = charts(SOLAR_FIT);
  const scale = orbitScale(s, 'earth');
  for (const lens of ['ship', 'tactical', 'navigation', 'solar'] as const)
    for (const km of [700, 30000, 4e6])
      expect(lensRange(lens, lensAt(lens, km, scale, 1.2), scale, 1.2) / km, lens).toBeCloseTo(1);
  expect(near('tactical', 'navigation', 512, 660)).toBe(true);
  expect(near('tactical', 'solar', 512, SOLAR_FIT)).toBe(false);
  expect(near('navigation', 'solar', 660, SOLAR_FIT)).toBe(true);
  expect(near('cinematic', 'solar', 0, SOLAR_FIT)).toBe(false);
});

it('shares a logarithmic range across Orbit and Sol on long presets, even mid-reversal', () => {
  const { s } = charts(SOLAR_FIT);
  const scale = orbitScale(s, 'earth');
  expect(near('navigation', 'solar', scale.stations, SOLAR_MAX, true)).toBe(false);
  expect(near('solar', 'navigation', SOLAR_MAX, scale.stations, true)).toBe(false);
  const travel = new CameraTravel();
  travel.update('navigation', 0, true);
  const halfway = travel.update('solar', 0.375, false, true);
  expect(halfway.solar).toBeCloseTo(0.5);
  const at = (mix: number) => chartFlight(scale, 1, SOLAR_MAX, mix);
  const mid = at(halfway.solar);
  expect(orbitReach(scale, mid.orbit)).toBeCloseTo(Math.sqrt(scale.stations * SOLAR_MAX));
  expect(mid.solar).toBe(SOLAR_MIN);
  expect(at(travel.update('navigation', 0, false, true).solar)).toEqual(mid);
  expect(at(travel.update('navigation', 0.1, false, true).solar).orbit).toBeLessThan(mid.orbit);
  expect(at(travel.update('navigation', 0, true, true).solar).orbit).toBe(1);
  expect(at(travel.update('solar', 0, true, true).solar).solar).toBe(SOLAR_MAX);
});

it('turns the orbit chart into the solar one with every world in one place on both', () => {
  type Chart = { view: { centre: { x: number; y: number } } };
  const on = (chart: Chart, p: { x: number; y: number }) => [p.x - chart.view.centre.x, p.y - chart.view.centre.y];
  const at = (t: number) => {
    const { s, local, solar } = charts(1.1 * 149597870.7);
    const alone = { local: local.planets.map((p) => on(local, p)), solar: solar.planets.map((p) => on(solar, p)) };
    morphCharts(local, solar, t);
    return { s, local, solar, alone };
  };
  for (const t of [0, 0.5, 1]) {
    const { local, solar, alone } = at(t);
    for (const [i, p] of local.planets.entries()) {
      const j = solar.planets.findIndex((q) => q.body === p.body);
      if (j < 0) continue;
      const [x, y] = on(local, p);
      expect(on(solar, solar.planets[j])[0]).toBeCloseTo(x);
      expect(on(solar, solar.planets[j])[1]).toBeCloseTo(y);
      expect(x).toBeCloseTo(alone.local[i][0] * (1 - t) + alone.solar[j][0] * t);
    }
    const [host] = [local.ring.position];
    const [a, b] = [on(local, local.project([0, 0, 0])), on(solar, solar.project(host))];
    expect(a[0]).toBeCloseTo(b[0]);
    expect(a[1]).toBeCloseTo(b[1]);
  }
});
