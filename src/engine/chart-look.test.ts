import { expect, it } from 'vitest';
import { AU_KM, J2000 } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { FlightSimulation } from '../lib/flight/simulation';
import { subtract } from '../lib/flight/propagator';
import { livingSol } from '../lib/world/system';
import { facilityKey } from './facilities';
import { Navigation } from './guidance';
import { shipOf } from './capitals';
import { lookAhead, lookBearing, lookHost, lookPlace, lookPlaces, lookRange, lookScale, lookSpan, SUN, type Look } from './chart-look';
import { localFrame, orbitScale } from './ship-local';
import { OrbitalPorts, type DeckStatus } from './ship-ports';
import { chartDepth, solarFrame, solarPlace, solarProjection, solarRadius } from './ship-solar';
import { tacticalProjection } from './ship-tactical';
import { chartZoom } from './ship-zoom';
import { authorityFor } from './vessel-roster';

const simulation = new FlightSimulation(livingSol, 'earth', J2000);
const nav = new Navigation(simulation, () => {}, false, undefined, true);
const ports = new OrbitalPorts(J2000);
const s = ports.snapshot(nav.snapshot());

const [WIDTH, HEIGHT, FOCAL] = [1200, 800, 900];
const LIFT = 160;
const angleOf = (azimuth: number) => tacticalProjection(100, 100, azimuth, 0, 0).angle;

// The chart about one place, turned towards another as the deck turns it.
function orbits(look: Look, km: number, mix = 1, pan?: { x: number; y: number }) {
  const seed = lookHost(s, look.from) ?? 'earth';
  const scale = orbitScale(s, seed);
  const at = lookPlace(s, look.from)!.position;
  const way = subtract(lookPlace(s, look.to!)!.position, at);
  const draw = (radius: number) => {
    const eye = lookBearing(way, (Math.hypot(...way) * radius) / km, FOCAL, LIFT);
    return localFrame(s, WIDTH, HEIGHT, chartZoom(scale, km), angleOf(eye.azimuth!), seed, eye.polar, scale,
      { admiral: true, hullSize: 44, pan }, undefined, undefined, { at, focal: FOCAL, mix });
  };
  // The deck goes by the radius of its last frame.
  return { frame: draw(draw(HEIGHT / 2 - 12).radius), at };
}
const world = (frame: ReturnType<typeof orbits>['frame'], id: string) => frame.planets.find((p) => p.body.id === id)!;

it('draws a place far off where a lens of that focal length has it, and a near one as the flat chart does', () => {
  expect(lookScale(0, FOCAL)).toBe(1);
  // Far along a line of sight that leaves the axis at 45°, it nears the focal length from the middle.
  const far = 1e9;
  expect(far * lookScale(far, FOCAL)).toBeCloseTo(FOCAL, 2);
  // At our backs nothing turns inside out.
  expect(lookScale(-1e9, FOCAL)).toBeGreaterThan(0);
  for (let d = -5000; d < 5000; d += 100) expect(lookScale(d, FOCAL)).toBeGreaterThan(lookScale(d + 100, FOCAL));
});

it.each([
  { from: 'moon', to: 'earth', km: 10_400 },
  { from: 'moon', to: SUN, km: 10_400 },
  { from: 'earth', to: SUN, km: 60_000 },
  { from: 'earth', to: 'moon', km: 60_000 },
  { from: 'aurora', to: SUN, km: 60_000 },
])('looks from $from towards $to with the one in the middle and the other above it', ({ from, to, km }) => {
  const { frame, at } = orbits({ from, to }, km);
  const { centre, screen } = frame.view;
  const middle = frame.project(subtract(at, frame.ring.position));
  expect(screen(middle).x).toBeCloseTo(0, 6);
  expect(screen(middle).y).toBeCloseTo(0, 6);
  const target = screen(to === SUN ? frame.sun! : world(frame, to));
  expect(target.visible).toBe(true);
  expect(target.x).toBeCloseTo(0, 3);
  expect(target.y).toBeCloseTo(-LIFT, 0);
  expect(Number.isFinite(centre.x)).toBe(true);
});

it('opens a sky the flat chart of the same range has no room for', () => {
  const flat = orbits({ from: 'moon', to: 'earth' }, 10_400, 0).frame;
  const { frame } = orbits({ from: 'moon', to: 'earth' }, 10_400);
  // To keep her ship at Earth on the view, the flat one shrinks the Moon to a mark.
  expect(flat.sun?.visible ?? false).toBe(false);
  expect(world(flat, 'moon').size).toBeLessThan(20);
  expect(frame.radius).toBeGreaterThan(6 * flat.radius);
  expect(world(frame, 'moon').size).toBeGreaterThan(50);
});

it('gives Earth her true size in the sky of the Moon', () => {
  const { frame } = orbits({ from: 'moon', to: 'earth' }, 10_400);
  const earth = world(frame, 'earth');
  const away = Math.hypot(...earth.offset);
  // Up to the slant of the view, and the small step back the eye takes from the Moon.
  expect(earth.size / ((6371 * FOCAL) / away)).toBeGreaterThan(0.85);
  expect(earth.size / ((6371 * FOCAL) / away)).toBeLessThan(1.1);
  expect(earth.depth).toBeGreaterThan(world(frame, 'moon').depth);
});

it('leaves out what is behind the eye, and turns about the same place at every bearing', () => {
  const at = lookPlace(s, 'moon')!.position;
  const scale = orbitScale(s, 'moon');
  const way = subtract(lookPlace(s, 'earth')!.position, at);
  const azimuth = lookBearing(way, 1e5, FOCAL, LIFT).azimuth!;
  for (const turn of [0, 1, 2, Math.PI]) {
    const frame = localFrame(s, WIDTH, HEIGHT, chartZoom(scale, 10_400), angleOf(azimuth + turn), 'moon', 1.4, scale,
      { admiral: true, hullSize: 44 }, undefined, undefined, { at, focal: FOCAL, mix: 1 });
    const moon = frame.view.screen(world(frame, 'moon'));
    expect(Math.hypot(moon.x, moon.y)).toBeLessThan(1e-6);
    expect(world(frame, 'earth').visible).toBe(turn === 0);
  }
});

it('lets a far world go down behind the one in the middle, with no arrow to it', () => {
  const at = lookPlace(s, 'moon')!.position;
  const scale = orbitScale(s, 'moon');
  const way = subtract(lookPlace(s, 'earth')!.position, at);
  const km = 10_400;
  // Level with it, Earth is right behind the Moon.
  const { azimuth } = lookBearing(way, 1e5, FOCAL, 0);
  const polar = Math.PI / 2 + Math.atan2(way[2], Math.hypot(way[0], way[1]));
  const frame = localFrame(s, WIDTH, HEIGHT, chartZoom(scale, km), angleOf(azimuth!), 'moon', polar, scale,
    { admiral: true, hullSize: 44 }, undefined, undefined, { at, focal: FOCAL, mix: 1 });
  const [moon, earth] = [world(frame, 'moon'), world(frame, 'earth')];
  expect(Math.hypot(earth.x - moon.x, earth.y - moon.y)).toBeLessThan(moon.size);
  expect(earth.visible).toBe(false);
  expect(frame.beyond.flatMap(({ members }) => members.map(({ id }) => id))).not.toContain('earth');
});

it('draws the moon a look is from as a globe in the middle, though its orbit is far past the chart', () => {
  const at = lookPlace(s, 'europa')!;
  const scale = orbitScale(s, 'jupiter');
  const km = 9_400;
  const way = subtract(lookPlace(s, 'jupiter')!.position, at.position);
  const { azimuth, polar } = lookBearing(way, (Math.hypot(...way) * 354) / km, FOCAL, 130);
  const frame = localFrame(s, WIDTH, HEIGHT, chartZoom(scale, km), angleOf(azimuth!), 'jupiter', polar, scale,
    { admiral: true, hullSize: 44 }, undefined, undefined, { at: at.position, from: 'europa', to: 'jupiter', focal: FOCAL, mix: 1 });
  const [europa] = frame.globes;
  expect(frame.globes).toHaveLength(1);
  expect(europa.visible).toBe(true);
  expect(Math.hypot(europa.x - frame.axis.x, europa.y - frame.axis.y)).toBeLessThan(0.5);
  expect(europa.size).toBeCloseTo((frame.radius * at.radius) / frame.reach, 3);
  // Jupiter is past it, up the view.
  expect(world(frame, 'jupiter').y).toBeLessThan(europa.y);
  expect(world(frame, 'jupiter').visible).toBe(true);
});

it('slides the whole chart by a pan, and keeps the axis of the camera on the place it is about', () => {
  const pan = { x: 90, y: -40 };
  const { frame } = orbits({ from: 'moon', to: 'earth' }, 10_400, 1, pan);
  const axis = frame.view.screen(frame.axis);
  expect(axis.x).toBeCloseTo(90, 6);
  expect(axis.y).toBeCloseTo(-40, 6);
  const moon = frame.view.screen(world(frame, 'moon'));
  expect(moon.x).toBeCloseTo(90, 6);
  expect(moon.y).toBeCloseTo(-40, 6);
});

it('is the flat chart until the lens has eased in', () => {
  const flat = orbits({ from: 'earth', to: SUN }, 60_000, 0).frame;
  const scale = orbitScale(s, 'earth');
  const plain = localFrame(s, WIDTH, HEIGHT, chartZoom(scale, 60_000), flat.angle, 'earth', flat.polar, scale,
    { admiral: true, hullSize: 44 });
  const p: Vec3 = [12_000, -30_000, 4000];
  const [a, b] = [flat.project(p), plain.project(p)];
  // The same shape at the same scale: only the middle of the view is another.
  expect(a.x / flat.radius).toBeCloseTo(b.x / plain.radius, 6);
  expect(a.y / flat.radius).toBeCloseTo(b.y / plain.radius, 6);
});

it.each(['earth', 'mars', 'jupiter'])('looks from %s towards the Sun on the chart of the system', (from) => {
  const at = lookPlace(s, from)!.position;
  const reach = 0.3 * Math.hypot(...at);
  const way = solarPlace(at).map((v) => -v) as Vec3;
  const radius = HEIGHT / 2 - 12;
  const eye = lookBearing(way, (Math.hypot(...way) * radius) / solarRadius(reach), FOCAL, LIFT);
  const frame = solarFrame(s, WIDTH, HEIGHT, reach, angleOf(eye.azimuth!), true, eye.polar,
    { admiral: true, hullSize: 44 }, 0, { at, focal: FOCAL, mix: 1 });
  const sun = frame.view.screen(frame.sun);
  expect(frame.sunShown).toBe(true);
  expect(sun.x).toBeCloseTo(0, 3);
  expect(sun.y).toBeCloseTo(-LIFT, 0);
  const here = frame.view.screen(frame.planets.find((p) => p.body.id === from)!);
  expect(Math.hypot(here.x, here.y)).toBeLessThan(1e-6);
});

it('keeps far worlds on the scale of the chart they are drawn on', () => {
  const far: Vec3 = [3 * AU_KM, 4 * AU_KM, 0];
  expect(Math.hypot(...solarPlace(far))).toBeCloseTo(solarRadius(5 * AU_KM), 0);
  expect(solarPlace([0.4 * AU_KM, 0, 0])).toEqual([0.4 * AU_KM, 0, 0]);
  // Up on the flat chart is away from the eye on a tilted one.
  const up = solarProjection(1, 1, 0.3, 1);
  const depth = chartDepth(0.3, 1);
  const v: Vec3 = [Math.sin(0.3), -Math.cos(0.3), 0];
  expect(up(v).y).toBeGreaterThan(0);
  expect(depth(v)).toBeLessThan(0);
});

it('knows where every kind of place is, and which world has it on its chart', () => {
  const ring = s.orbitFor('earth');
  const [station] = localFrame(s, WIDTH, HEIGHT, 1, 0, 'earth', 0, orbitScale(s, 'earth'), { admiral: true }).facilities;
  const key = facilityKey(station.port);
  expect(lookHost(s, key)).toBe('earth');
  expect(Math.hypot(...subtract(lookPlace(s, key)!.position, ring.position))).toBeCloseTo(Math.hypot(...station.offset), 3);
  expect(lookHost(s, 'europa')).toBe('jupiter');
  expect(lookPlace(s, 'europa')!.radius).toBeCloseTo(1560.8, -1);
  expect(lookHost(s, 'aurora')).toBeUndefined();
  expect(lookPlace(s, SUN)!.position).toEqual([0, 0, 0]);
  expect(lookPlace(s as DeckStatus, 'station/nowhere/3')).toBeUndefined();
});

it('lists every place to look from, and keeps one chosen that is far from the rest', () => {
  const groups = lookPlaces(s, 'earth', 'Windfall', ['station/mars/2', 'moon', undefined]);
  const keys = groups.flatMap(({ places }) => places.map(({ key }) => key));
  expect(new Set(keys).size).toBe(keys.length);
  for (const key of ['aurora', SUN, 'earth', 'moon', 'ceres', 'europa', 'station/mars/2']) expect(keys).toContain(key);
  for (const { places } of groups) for (const { key, name } of places) {
    expect(name).toBeTruthy();
    expect(lookPlace(s, key), key).toBeDefined();
  }
  // Not a way to find a raider that no sensor has seen.
  const ships = groups.find(({ name }) => name.startsWith('Ships'))!.places;
  expect(ships.length).toBeGreaterThan(0);
  expect(ships.every(({ key }) => authorityFor(shipOf(key)!) !== 'hostile')).toBe(true);
});

it('looks ahead to where she is bound, or else to the Sun', () => {
  expect(lookAhead('aurora')).toBe(SUN);
  expect(lookAhead('aurora', 'mars')).toBe('mars');
  expect(lookAhead('mars', 'mars')).toBe(SUN);
  expect(lookAhead(SUN)).toBe('aurora');
});

it('opens round the place looked from, well short of the one looked at', () => {
  expect(lookRange(10_400, 384_000)).toBe(10_400);
  expect(lookRange(60_000, 100_000)).toBe(30_000);
  expect(lookRange(60_000, 0)).toBe(60_000);
  // From a globe to a ship close about it, the globe leaves room for her.
  expect(lookRange(27_000, 25_000, 17_500)).toBe(17_500);
  expect(lookRange(27_000, 384_000, 17_500)).toBe(27_000);
  expect(lookRange(10_000, 25_000, 17_500)).toBe(10_000);
  expect(lookSpan(100)).toBeGreaterThan(100);
});
