import { expect, it } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { norm } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { FlightSimulation } from '../lib/flight/simulation';
import { livingSol } from '../lib/world/system';
import { capitals } from './capitals';
import { OrbitInput } from './camera';
import { chartFlight, chartRuler, lensAt, lensRange, morphCharts, near } from './chart-glide';
import { Outskirts, outskirt, spread } from './chart-outskirts';
import { fleetObserver } from './fleet-observer';
import { Navigation } from './guidance';
import { localFrame, orbitScale } from './ship-local';
import { OrbitalPorts } from './ship-ports';
import { solarFrame } from './ship-solar';
import { CameraTravel, LOCAL_SYSTEM, NAV_WIDE, SOLAR_FIT, SOLAR_MAX, SOLAR_MIN, chartZoom, orbitReach } from './ship-zoom';

const [width, height] = [1720, 788];
const canvas = { width, height };

function status() {
  const nav = new Navigation(new FlightSimulation(livingSol, 'earth', J2000), () => {}, false, undefined, true);
  const deck = new OrbitalPorts(J2000).snapshot(nav.snapshot());
  return fleetObserver(
    deck,
    capitals.find((ship) => ship.hull === 'avendahl')!,
  )!;
}

function charts(km: number, polar = 0.4, blocked: Parameters<Outskirts['begin']>[2] = [], size = canvas) {
  const { ship, status: s } = status();
  const scale = orbitScale(s, 'earth');
  const outskirts = () => {
    const chart = new Outskirts();
    chart.begin(size.width, size.height, blocked, 1 / 60, true);
    return chart;
  };
  const draw = (follow: object) =>
    localFrame(s, size.width, size.height, chartZoom(scale, km), 0.4, 'earth', polar, scale, { ...ship, ...follow });
  return {
    s,
    bare: draw({}),
    local: draw({ outskirts: outskirts() }),
    solar: solarFrame(s, size.width, size.height, km, 0.4, false, polar, { ...ship, outskirts: outskirts() }),
  };
}

it('keeps a world where the scale puts it until the edge of the canvas slows it to a stop', () => {
  const bearing = 0.3;
  let last = 0;
  for (let r = 0; r < 6000; r += 4) {
    const { open, clear } = outskirt(r, bearing, canvas, [], 340, 20);
    expect(clear).toBe(open);
    if (r < 700) expect(open).toBe(r);
    // Never a jump, and never back towards the middle.
    expect(open).toBeGreaterThanOrEqual(last);
    expect(open - last).toBeLessThanOrEqual(4 + 1e-9);
    expect(Math.cos(bearing) * open).toBeLessThanOrEqual(width / 2 - 20);
    expect(Math.sin(bearing) * open).toBeLessThanOrEqual(height / 2 - 20);
    last = open;
  }
});

it('steps in from under an instrument and passes one that is only on the way', () => {
  const panel = { x: 700, y: 0, w: 200, h: 120 };
  expect(outskirt(690, 0, canvas, [panel], 340, 20).clear).toBe(580);
  expect(outskirt(5000, 0, canvas, [{ ...panel, x: 500 }], 340, 20).clear).toBeGreaterThan(830);
  // The ring itself is as far in as a world outside it goes.
  expect(outskirt(400, 0, canvas, [{ ...panel, x: 300, w: 400 }], 340, 20).clear).toBe(340);
});

it('eases round an instrument that opens, and jumps there for reduced motion', () => {
  const panel = { x: 700, y: 0, w: 200, h: 120 };
  const chart = new Outskirts();
  const place = (blocked: (typeof panel)[], still = false) => {
    chart.begin(width, height, blocked, 1 / 60, still);
    return chart.place('mars', { x: 690, y: 0 }, 340, 20).x;
  };
  expect(place([])).toBe(690);
  const path = Array.from({ length: 90 }, () => place([panel]));
  expect(path[0]).toBeLessThan(690);
  expect(path[0]).toBeGreaterThan(660);
  expect(path).toEqual([...path].sort((a, b) => b - a));
  expect(path.at(-1)).toBe(580);
  expect(chart.moving).toBe(false);
  expect(place([], true)).toBe(690);
});

it('draws two worlds on one bearing apart, and lets them change places without a jump', () => {
  const world = (bearing: number, km: number) => {
    const chart = new Outskirts();
    chart.begin(width, height, [], 1 / 60, true);
    const at = chart.place('w', { x: Math.cos(bearing) * 4000, y: Math.sin(bearing) * 4000 }, 340, 26);
    return { ...at, size: 12, km };
  };
  let last: number[] | undefined;
  for (let turn = -0.1; turn <= 0.1; turn += 0.0005) {
    const [a, b] = [world(0.02, 9), world(0.02 + turn, 30)];
    spread([a, b], { x: 0, y: 0 }, canvas, 340);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(24);
    for (const w of [a, b]) expect(Math.abs(w.x) + w.size).toBeLessThanOrEqual(width / 2);
    const now = [a.x, a.y, b.x, b.y];
    if (last) for (const [i, v] of now.entries()) expect(Math.abs(v - last[i])).toBeLessThan(9);
    last = now;
  }
});

it('eases a world aside when another comes to its place', () => {
  const chart = new Outskirts();
  const draw = (other: number) => {
    chart.begin(width, height, [], 1 / 60, false);
    const near = { ...chart.place('mars', { x: 0, y: 0 }, 340, 26), x: 400, y: 0, size: 12, km: 9 };
    const far = { ...chart.place('ceres', { x: 4000, y: 4000 * other }, 340, 26), size: 12, km: 30 };
    const wait = { ...chart.place('psyche', { x: 4000, y: 0 }, 340, 26), size: 12, km: 20 };
    chart.spread([near, far, wait], { x: 0, y: 0 }, 340);
    expect([near.x, near.y]).toEqual([400, 0]);
    return [wait.x, wait.y];
  };
  const [x] = draw(0.4);
  expect(chart.moving).toBe(false);
  const path = Array.from({ length: 80 }, () => draw(0.005));
  expect(path[0][0]).toBeGreaterThan(x - 12);
  expect(path[0][0]).toBeLessThan(x);
  expect(Math.hypot(path[79][0] - x, path[79][1])).toBeGreaterThan(12);
  expect(chart.moving).toBe(false);
});

it('shows the worlds past the range of the chart outside its ring, with how far they are', () => {
  for (const km of [0.31, 0.65].map((au) => au * 149597870.7)) {
    const { s, bare, local } = charts(km);
    const past = local.planets.filter((p) => p.km > local.reach);
    expect(past.map((p) => p.body.id)).toEqual(expect.arrayContaining(['mars', 'jupiter', 'neptune']));
    for (const p of past) {
      expect(bare.planets.find((q) => q.body === p.body)!.visible).toBe(false);
      expect(p.visible, p.body.id).toBe(true);
      const [x, y] = [p.x - local.view.centre.x, p.y - local.view.centre.y];
      expect(Math.hypot(x, y), p.body.id).toBeGreaterThanOrEqual(local.radius - 1);
      expect(Math.abs(x) + p.size).toBeLessThanOrEqual(width / 2);
      expect(Math.abs(y) + p.size).toBeLessThanOrEqual(height / 2);
      const there = s.bodies.find((b) => b.body === p.body)!.position;
      expect(p.km).toBeCloseTo(norm(subtract(there, local.ring.position)), 0);
    }
    expect(local.sun!.km).toBeCloseTo(norm(local.ring.position), 0);
  }
});

it('keeps every world on a phone, tilted flat, and clear of its neighbours', () => {
  for (const polar of [0.05, 0.6, 1.5]) {
    const phone = { width: 390, height: 604 };
    const { local, solar } = charts(0.36 * 149597870.7, polar, [], phone);
    for (const chart of [local, solar]) {
      const worlds = chart.planets.filter((p) => p.visible && p.body.id !== 'earth' && p.body.id !== 'moon');
      for (const p of worlds) {
        expect(Math.abs(p.x - chart.view.centre.x), p.body.id).toBeLessThanOrEqual(195);
        expect(Math.abs(p.y - chart.view.centre.y), p.body.id).toBeLessThanOrEqual(302);
      }
    }
    const past = local.planets.filter((p) => p.visible && p.away);
    expect(past.length).toBeGreaterThan(5);
    for (const [i, a] of past.entries())
      for (const b of past.slice(i + 1))
        expect(Math.hypot(a.x - b.x, a.y - b.y), a.body.id + ' ' + b.body.id).toBeGreaterThan(a.size + b.size);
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
