import { expect, it } from 'vitest';
import { livingSol } from '../lib/world/system';
import { lagrangePoints, voyageSol } from '../lib/flight/lagrange';
import { J2000, TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { FlightSimulation } from '../lib/flight/simulation';
import { Navigation } from './guidance';
import { chartZoom } from './ship-zoom';
import { globeMask, hides, splitLine, type Placed } from './globe-mask';
import { localFrame, orbitScale } from './ship-local';
import { OrbitalPorts } from './ship-ports';
import { circularTrack } from './ship-tracks';

const disc = { x: 40, y: -25, r: 100 };
// An orbit about the globe, `tilt` of it open to the eye.
const orbit = (radius: number, tilt: number, steps = 96): Placed[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i * TAU) / steps;
    return {
      x: disc.x + radius * Math.cos(a),
      y: disc.y + radius * Math.sin(a) * tilt,
      depth: -radius * Math.sin(a) * Math.sqrt(1 - tilt * tilt),
    };
  });
const off = (p: { x: number; y: number }) => Math.hypot(p.x - disc.x, p.y - disc.y);

it('carries an orbit across the near side of its world and takes it down behind the far side', () => {
  const runs = splitLine(orbit(130, 0.3), disc);
  const hidden = runs.filter((run) => run.hidden);
  expect(hidden).toHaveLength(1);
  // It goes down at the limb and comes up at the limb, to a part of a pixel.
  for (const end of [hidden[0].points[0], hidden[0].points.at(-1)!]) expect(off(end)).toBeCloseTo(disc.r, 1);
  for (const p of hidden[0].points) expect(off(p)).toBeLessThan(disc.r + 0.1);
  // The near half crosses the middle of the globe in full.
  const near = runs.filter((run) => !run.hidden).flatMap((run) => run.points);
  expect(Math.min(...near.map(off))).toBeLessThan(45);
  // The pieces join, and each says how far along the line it begins.
  for (let i = 1; i < runs.length; i++) {
    expect(runs[i].points[0]).toBe(runs[i - 1].points.at(-1));
    expect(runs[i].hidden).toBe(!runs[i - 1].hidden);
    expect(runs[i].from).toBeGreaterThan(runs[i - 1].from);
  }
});

it('hides nothing of an orbit open to the eye, and nothing at all with no globe on the view', () => {
  expect(splitLine(orbit(130, 1), disc)).toHaveLength(1);
  expect(splitLine(orbit(130, 0.3)).some((run) => run.hidden)).toBe(false);
  expect(splitLine([], disc)).toEqual([]);
});

it('finds a small globe in front of one long stretch of a line', () => {
  const far = [
    { x: disc.x - 90_000, y: disc.y + 20, depth: 5_000 },
    { x: disc.x + 60_000, y: disc.y + 20, depth: 5_000 },
  ];
  const runs = splitLine(far, disc);
  expect(runs.map((run) => run.hidden)).toEqual([false, true, false]);
  expect(off(runs[1].points[0])).toBeCloseTo(disc.r, 0);
  expect(
    splitLine(
      far.map((p) => ({ ...p, depth: -5_000 })),
      disc,
    ),
  ).toHaveLength(1);
});

it('keeps a place on the ground in sight on the near side, and hides the inside of the world', () => {
  const ground = (x: number, side: number) => ({
    x: disc.x + x,
    y: disc.y,
    depth: side * Math.sqrt(disc.r ** 2 - x * x),
  });
  for (const x of [0, 30, -70, 95]) {
    expect(hides(disc, ground(x, -1))).toBe(false);
    expect(hides(disc, ground(x, 1))).toBe(true);
  }
  expect(hides(disc, { x: disc.x, y: disc.y, depth: 0 })).toBe(true);
});

it('meets the globe of a chart exactly where its orbits say the ground is', () => {
  const sim = new FlightSimulation(livingSol, 'earth', J2000);
  const status = new OrbitalPorts(J2000).snapshot(new Navigation(sim, () => {}, false, undefined, true).snapshot());
  const scale = orbitScale(status, 'earth');
  for (const km of [4_800, 9_000, 27_000])
    for (const [angle, polar] of [
      [0.4, 0.6],
      [2.2, 1.95],
    ]) {
      const frame = localFrame(status, 1440, 760, chartZoom(scale, km), angle, 'earth', polar, scale, {
        admiral: true,
        hullSize: 84,
      });
      const mask = globeMask(frame);
      // No track on the ground reaches past the limb of the globe that is drawn.
      const radius = frame.ring.host.radiusKm;
      const ground = circularTrack([radius, 0, 0], [0, radius, 0], 1).map(mask.place);
      const edge = mask.disc!;
      expect(edge).toBeDefined();
      for (const p of ground) expect(Math.hypot(p.x - edge.x, p.y - edge.y)).toBeLessThan(edge.r + 1e-3);
      const height: Vec3 = [0, 0, radius];
      expect(mask.hides(height)).toBe(Math.cos(polar) < 0);
      // Straight over the near side is in sight and straight under the far side is not.
      const eye: Vec3 = [Math.sin(angle) * Math.sin(polar), -Math.cos(angle) * Math.sin(polar), Math.cos(polar)];
      const along = (share: number) => eye.map((v) => v * radius * share) as Vec3;
      expect(mask.hides(along(1.07))).toBe(false);
      expect(mask.hides(along(-1.07))).toBe(true);
    }
});

it('hides nothing behind the buoy of a balance point, which has no globe', () => {
  const sim = new FlightSimulation(voyageSol, 'earth', J2000);
  const status = new OrbitalPorts(J2000).snapshot(new Navigation(sim, () => {}, false, undefined, true).snapshot());
  for (const { id } of lagrangePoints) {
    const scale = orbitScale(status, id);
    const follow = { admiral: true, hullSize: 84, centerHost: true };
    const frame = localFrame(status, 1440, 760, 1, 0.4, id, 0.6, scale, follow);
    // Her marker is on the view, and big enough to cut a line that went behind it.
    expect(frame.planets.find((p) => p.body.id === id)).toMatchObject({ visible: true });
    const mask = globeMask(frame);
    expect(mask.disc).toBeUndefined();
    expect(mask.hides([0, 0, 0])).toBe(false);
  }
});
