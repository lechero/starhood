import { expect, it } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { FIELD_MARK, type FieldPicture } from '../lib/flight/chart-field';
import { FlightSimulation } from '../lib/flight/simulation';
import { livingSol } from '../lib/world/system';
import { drawField, fieldAt, furthestWork } from './field-chart';
import { Navigation } from './guidance';
import { OrbitalPorts } from './ship-ports';

const simulation = new FlightSimulation(livingSol, 'earth', J2000);
const nav = new Navigation(simulation, () => {}, false, undefined, true);
const ports = new OrbitalPorts(J2000);
function ceres(elapsed = 0) {
  simulation.clock.elapsed = elapsed;
  simulation.sync();
  return ports.snapshot(nav.snapshot()).orbitFor('ceres');
}
const length = (v: Vec3) => Math.hypot(...v);
const between = (a: Vec3, b: Vec3) => Math.acos(a.reduce((sum, x, i) => sum + x * b[i], 0) / length(a) / length(b));

it('places a mark at its distance, and turns it at its own rate and not with the berths', () => {
  const place = { angle: 1.1, km: 2_900, turn: (2 * Math.PI) / 80_000 };
  const start = fieldAt(ceres(0), 0, place);
  expect(length(start)).toBeCloseTo(2_900, 3);
  // A quarter of its own round later it is a quarter turn on, whatever the ring did meanwhile.
  expect(between(start, fieldAt(ceres(20_000), 20_000, place))).toBeCloseTo(Math.PI / 2, 5);
  // It lies on the plane the berths circle in.
  const ring = ceres(0);
  const [a, b] = [ring.slots[0], ring.slots[2]];
  const normal = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  expect(Math.abs(normal.reduce((sum, x, i) => sum + x * start[i], 0)) / length(normal as Vec3)).toBeLessThan(1e-6);
});

const loose: FieldPicture = {
  regions: [{ id: 'region/shallows', name: 'The Shallows', km: 2_000, angle: 0.4, turn: 0, span: 0.8, color: '#8fd8ff', tag: '3 OF 6' }],
  rocks: [
    { id: 'rock/a', name: 'Quiet Anvil', km: 2_000, angle: 0.3, turn: 0, color: '#c9b9a2', state: 'seen' },
    { id: 'rock/b', name: 'Patient Walnut', km: 2_000, angle: 0.6, turn: 0, color: '#ffd27a', state: 'base' },
  ],
  craft: [{ name: 'Wren One', km: 2_000, angle: 0.4, turn: 0, since: 0, until: 1_000 }],
};
function draw(onChart: boolean, small = false, picture: FieldPicture = loose) {
  const said: string[] = [];
  const kept: number[][] = [];
  const ctx = new Proxy({} as Record<string, unknown>, { get: (kept, key: string) => kept[key] ?? (() => {}), set: (kept, key: string, value) => ((kept[key] = value), true) });
  const hits = drawField(ctx as unknown as CanvasRenderingContext2D, picture, {
    ring: ceres(0), elapsed: 100, ship: [900, 0, 0], small,
    project: ([x, y]) => ({ x: x / 10, y: y / 10 }),
    onChart: () => onChart,
    reserve: (p, w) => kept.push([p.x, p.y, w]),
    label: (_p, text, _color, _gap, _key, tag) => (said.push(text + (tag ? ' [' + tag.text + ']' : '')), true),
  });
  return { said, hits, kept };
}
it('can be picked by region and by rock, and names what is held before the rest', () => {
  const { said, hits, kept } = draw(true);
  // Names keep off both rocks.
  expect(kept).toHaveLength(2);
  expect(new Set(hits.map((h) => h.id))).toEqual(new Set([FIELD_MARK + 'region/shallows', FIELD_MARK + 'rock/a', FIELD_MARK + 'rock/b']));
  // A rock lies over its region: the pick that was added last is the one on top.
  expect(hits.findLastIndex((h) => h.id.includes('region/'))).toBeLessThan(hits.findIndex((h) => h.id.includes('rock/')));
  expect(said).toEqual(['Patient Walnut', 'Wren One', 'The Shallows [3 OF 6]']);
  expect(draw(true, true).said).toEqual(['Patient Walnut', 'Wren One', 'The Shallows']);
});
it('names a tug after her own craft, where there is room, and leaves her out while she lies at her rock', () => {
  const [wren] = loose.craft;
  const tug = (since: number): FieldPicture => ({ ...loose, craft: [wren, { ...wren, name: 'Teaspoon', since, until: since + 1_000, haul: 'rock/b' }] });
  expect(draw(true, false, tug(0)).said).toEqual(['Patient Walnut', 'Wren One', 'Teaspoon', 'The Shallows [3 OF 6]']);
  expect(draw(true, true, tug(0)).said).not.toContain('Teaspoon');
  expect(draw(true, false, tug(500)).said).not.toContain('Teaspoon');
  // Nobody waits for her, so no view is opened wide for her.
  expect(furthestWork({ ...loose, craft: tug(0).craft.slice(1) })).toBe(0);
});
it('draws nothing that is off the chart', () => {
  expect(draw(false)).toEqual({ said: [], hits: [], kept: [] });
});
it('opens the view of a skip as wide as the craft or the work that is out', () => {
  expect(furthestWork(loose)).toBe(2_000);
  expect(furthestWork(undefined)).toBe(0);
  expect(furthestWork({ ...loose, craft: [] })).toBe(0);
  const [rock] = loose.rocks;
  expect(furthestWork({ ...loose, craft: [], rocks: [{ ...rock, works: true }] })).toBe(rock.km);
});
