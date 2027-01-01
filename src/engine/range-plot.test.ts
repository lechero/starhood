import { expect, it } from 'vitest';
import { AU_KM, J2000 } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { planCourse } from '../lib/flight/navigation';
import { FlightSimulation } from '../lib/flight/simulation';
import { livingSol } from '../lib/world/system';
import { fleetCompass } from './admiral-fleet';
import { Navigation } from './guidance';
import { PLOT_LIMIT_KM } from './plot-ruler';
import {
  CROWDED,
  FLAT_AT,
  FLAT_FROM,
  drawPlotRings,
  drawTriangle,
  plotPlaces,
  plotRanges,
  plotShows,
  plotTarget,
  rangePlot,
  sightline,
} from './range-plot';
import { solarProjection } from './ship-solar';
import { OrbitalPorts } from './ship-ports';

const size = (v: Vec3) => Math.hypot(...v);
const views = [
  [1400, 900],
  [390, 640],
] as const;
const points: Vec3[] = [
  [3, 1, 0],
  [-40, 12, 9],
  [500, -900, -300],
  [-4000, 6000, 5200],
  [11_000, 12_000, -14_000],
];

function docked() {
  const nav = new Navigation(new FlightSimulation(livingSol, 'earth', J2000), () => {}, false, undefined, true);
  return new OrbitalPorts(J2000).snapshot(nav.snapshot());
}

/** On her way to another world, `part` of the way through the flight. */
function underWay(to: string, part: number) {
  const sim = new FlightSimulation(livingSol, 'earth', J2000);
  const nav = new Navigation(sim, () => {}, false, undefined, true);
  const course = planCourse(sim.gravity.layout.system, sim.order(to, 1));
  sim.execute(course);
  sim.clock.elapsed = course.departure + part * (course.arrival - course.departure);
  sim.clock.paused = true;
  sim.sync();
  return new OrbitalPorts(J2000).snapshot(nav.snapshot());
}

/** A canvas that keeps what is written on it. */
function paper() {
  const words: { text: string; x: number; y: number }[] = [];
  const ctx = new Proxy({ globalAlpha: 1 } as Record<string, unknown>, {
    get: (o, name) =>
      name === 'fillText'
        ? (text: string, x: number, y: number) => words.push({ text, x, y })
        : name === 'measureText'
          ? (text: string) => ({ width: text.length * 6.2 })
          : name in o
            ? o[name as string]
            : () => ({ addColorStop() {} }),
    set: (o, name, value) => ((o[name as string] = value), true),
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, words };
}

it('shows everything in its true direction, and only its distance is bent', () => {
  for (const [w, h] of views)
    for (const polar of [0, 0.6, 1.2]) {
      const plot = rangePlot(PLOT_LIMIT_KM, w, h, 0.7, polar);
      const plain = solarProjection(1, 1, 0.7, polar);
      for (const v of points) {
        const p = plot.at(v);
        const q = plain(v.map((n) => n / size(v)) as Vec3);
        const share = plot.ruler.share(size(v)) * plot.radius;
        expect(p.x).toBeCloseTo(q.x * share, 6);
        expect(p.y).toBeCloseTo(q.y * share, 6);
      }
    }
});

it('stands a contact over or under the place it has in her level, on the ring of its range there', () => {
  const plot = rangePlot(PLOT_LIMIT_KM, 1400, 900, 0.7, 1);
  for (const [x, y, z] of points) {
    const foot = plot.foot([x, y, z]);
    expect(foot).toEqual(plot.foot([x, y, -z]));
    const ring = plot.toward(Math.hypot(x, y), Math.atan2(y, x));
    expect(Math.hypot(foot.x - ring.x, foot.y - ring.y)).toBeLessThan(1e-6);
    if (!z) continue;
    expect(plot.at([x, y, Math.abs(z)]).y).toBeLessThan(foot.y);
    expect(plot.at([x, y, -Math.abs(z)]).y).toBeGreaterThan(foot.y);
  }
});

it('keeps what is past the rim just outside it, in order of distance', () => {
  const plot = rangePlot(512, 1400, 900, 0, 0);
  let last = plot.radius;
  for (const km of [600, 2000, 30_000, AU_KM]) {
    const p = plot.at([km, 0, 0]);
    const out = Math.hypot(p.x, p.y);
    expect(out).toBeGreaterThanOrEqual(last);
    expect(out).toBeLessThanOrEqual(plot.radius * 1.2 + 1e-6);
    last = out;
  }
});

it('takes the place of the camera of the hulls little by little', () => {
  const lens = ([x, y]: Vec3) => ({ x: x * 1000, y: y * 1000 });
  expect(rangePlot(4, 1400, 900, 0, 0, lens).at([1, 2, 0])).toEqual({ x: 1000, y: 2000 });
  expect(rangePlot(FLAT_FROM, 1400, 900, 0, 0, lens).flat).toBe(0);
  const flat = rangePlot(FLAT_AT, 1400, 900, 0, 0, lens);
  expect(flat.at([1, 2, 0])).toEqual(rangePlot(FLAT_AT, 1400, 900, 0, 0).at([1, 2, 0]));
});

it('reads the range and the bearing of any point of her level back', () => {
  const plot = rangePlot(PLOT_LIMIT_KM, 1400, 900, 0.7, 0.9);
  for (const [x, y] of points) {
    const back = plot.levelAt(plot.at([x, y, 0]))!;
    expect(back[0] / x).toBeCloseTo(1, 6);
    expect(back[1] / y).toBeCloseTo(1, 6);
  }
  expect(plot.levelAt({ x: plot.radius * 1.1, y: 0 })).toBeUndefined();
  // Edge on, a point of the view is no one place of the level.
  expect(rangePlot(PLOT_LIMIT_KM, 1400, 900, 0, Math.PI / 2).levelAt({ x: 10, y: 0 })).toBeUndefined();
});

it('draws round ranges with room between them, up to the rim', () => {
  for (const [w, h] of views)
    for (const reach of [32, 512, 2500, PLOT_LIMIT_KM, 460_000, 0.43 * AU_KM]) {
      const plot = rangePlot(reach, w, h, 0, 1);
      const rings = plotRanges(plot, 30);
      expect(rings.length).toBeGreaterThan(2);
      expect(rings.at(-1)!.km).toBe(reach);
      for (const [i, ring] of rings.entries()) {
        expect(ring.r).toBeGreaterThanOrEqual(30);
        if (i) expect(ring.r - rings[i - 1].r).toBeGreaterThan(18);
        if (ring.km !== reach) expect([1, 2, 5]).toContain(Number(ring.km.toExponential()[0]));
      }
    }
});

it('measures the triangle: level, height, straight line, and whether it closes', () => {
  const line = sightline([3000, 4000, -1200], [-3, -4, 0]);
  expect(line.level).toBe(5000);
  expect(line.height).toBe(-1200);
  expect(line.slant ** 2).toBeCloseTo(line.level ** 2 + line.height ** 2, 3);
  expect(line.closing).toBeCloseTo((5 * 5000) / line.slant, 9);
  expect(sightline([3000, 0, 0], [2, 0, 0]).closing).toBeCloseTo(-2, 9);
  expect(sightline([3000, 0, 0]).closing).toBeUndefined();
  const earth = { name: 'Earth', at: [10_000, 0, 0] as Vec3, radius: 6371 };
  expect(sightline([30_000, 0, 0], undefined, [earth as never]).hidden).toBe('Earth');
  expect(sightline([0, 30_000, 0], undefined, [earth as never]).hidden).toBeUndefined();
});

it('writes the three sides beside the triangle without covering each other, on a desk and on a phone', () => {
  for (const [w, h] of views)
    for (const polar of [0.5, 1, 1.3])
      for (const v of points.slice(2)) {
        const plot = rangePlot(PLOT_LIMIT_KM, w, h, 0.7, polar);
        const { ctx, words } = paper();
        const target = { at: v, velocity: [0.4, -1, 0.2] as Vec3, mark: plot.at(v), foot: plot.foot(v) };
        const { taken, write } = drawTriangle(ctx, plot, target, { blocked: [], near: 20, units: 'km' as never });
        expect(words).toHaveLength(0);
        write();
        const text = words.map((p) => p.text).join(' | ');
        expect(text).toMatch(/Closing|Opening/);
        for (const [i, a] of taken.entries()) {
          expect(Math.abs(a.x) + a.w / 2).toBeLessThanOrEqual(w / 2 + 1);
          for (const b of taken.slice(0, i))
            expect(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2).toBe(true);
        }
      }
});

it('names every ring it has room for', () => {
  const plot = rangePlot(PLOT_LIMIT_KM, 1400, 900, 0.7, 1);
  const { ctx, words } = paper();
  drawPlotRings(ctx, plot, { near: 60, bands: [], blocked: [] }).write();
  const text = words.map((p) => p.text);
  expect(text).toContain('25,000 km');
  expect(text).toContain('1,000 km');
});

it('places the stations and the world of her orbit, and leaves the Moon to the chart', () => {
  const s = docked();
  const plot = rangePlot(PLOT_LIMIT_KM, 1400, 900, 0.7, 1);
  const places = plotPlaces(s, 'earth', plot);
  const earth = places.find((p) => p.key === 'earth')!;
  expect(earth.shown).toBe(1);
  expect(size(earth.at)).toBeCloseTo(
    size(s.orbitFor('earth').position.map((n, i) => n - s.state.position[i]) as Vec3),
    3,
  );
  expect(places.filter((p) => p.kind === 'station').length).toBeGreaterThan(5);
  expect(places.some((p) => p.key === 'moon' && p.shown > 0)).toBe(false);
  const shows = plotShows(places);
  expect(shows('earth')).toBe(true);
  expect(shows('moon')).toBe(false);
  // The station she lies at is under her own mark.
  const berth = places.find((p) => p.kind === 'station')!.key;
  expect(plotPlaces(s, 'earth', plot, { berth }).some((p) => p.key === berth)).toBe(false);
  // Every thing on it can be picked, and the triangle goes to where its mark is.
  for (const place of places) {
    const goal = plotTarget(place.key, plot, places, [], [])!;
    expect(goal.mark).toEqual(plot.at(place.at));
    expect(goal.name).toBe(place.name);
  }
  expect(plotTarget('nothing', plot, places, [], [])).toBeUndefined();
});

it('folds the Moon and the way stations into the Earth once they have no room beside it', () => {
  const s = underWay('mars', 0.4);
  const away = size(s.orbitFor('earth').position.map((n, i) => n - s.state.position[i]) as Vec3);
  expect(away).toBeGreaterThan(0.1 * AU_KM);
  const plot = rangePlot(1.3 * away, 1400, 900, 0.7, 1);
  const places = plotPlaces(s, 'earth', plot);
  const at = (key: string) => places.find((p) => p.key === key)!;
  const gap = Math.hypot(
    plot.at(at('moon').at).x - plot.at(at('earth').at).x,
    plot.at(at('moon').at).y - plot.at(at('earth').at).y,
  );
  expect(gap).toBeLessThan(CROWDED * 0.75);
  expect(at('earth')).toMatchObject({ shown: 1 });
  expect(at('moon')).toMatchObject({ shown: 0, merged: true });
  // It is not at the rim either: the bearing of the Earth stands for both.
  expect(plotShows(places)('moon')).toBe(true);
  // Picked, it is shown all the same.
  expect(plotPlaces(s, 'earth', plot, { picked: 'moon' }).find((p) => p.key === 'moon')!.shown).toBe(1);
  // Between the two each has its own mark.
  const between = underWay('moon', 0.5);
  const near = plotPlaces(between, 'moon', rangePlot(460_000, 1400, 900, 0.7, 1));
  for (const key of ['earth', 'moon'])
    expect(
      near.find((p) => p.key === key),
      key,
    ).toMatchObject({ shown: 1 });
});

it('puts the ships of the fleet where they are, near and far, above and below', () => {
  const s = docked();
  for (const [w, h] of views) {
    const plot = rangePlot(PLOT_LIMIT_KM, w, h, 0.7, 1);
    const marks = fleetCompass(s, 'earth', w, h, 0.7, 1, new Map(), [], [], undefined, undefined, false, false, plot);
    const within = marks.filter((p) => p.km < PLOT_LIMIT_KM * 0.98);
    expect(within.length).toBeGreaterThan(3);
    for (const mark of within) {
      expect(mark.set, mark.ship.name).toBe(true);
      const p = plot.at(mark.at);
      expect(Math.hypot(mark.x - p.x, mark.y - p.y), mark.ship.name).toBeLessThan(1e-6);
      expect(mark.km).toBeCloseTo(size(mark.at), 6);
      expect(mark.below).toBe(mark.at[2] < 0);
      const goal = plotTarget(mark.key, plot, [], [{ ...mark, id: mark.key, name: mark.ship.name }], [])!;
      expect(goal.mark).toMatchObject({ x: mark.x, y: mark.y });
      expect(goal.velocity).toBe(mark.velocity);
    }
  }
});
