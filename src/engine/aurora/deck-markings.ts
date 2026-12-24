import type { Vec3 } from '../../lib/astro/kepler';
import { laneHalf, launchTubes, lift } from './airframes';
import { black, gold, graphite, ice, navy, silver, steel, white, type HullBuilder } from './mesh';
import { plating } from './shell';

// Flush paint on each berth. Keep the centre bare for the landing shoes.
// The two apron circles and four lift markings repeat on both sides.
// Pass k to fit the whole mark to a smaller platform.
export function landingMark(b: HullBuilder, x: number, y: number, z: number, n: number, shuttle = false, k = 1) {
  const size = shuttle ? 1.7 : 1;
  const point = (u: number, v: number): [number, number, number] => [x + u * size * k, y + v * k, z + 0.006];
  function bar(u: number, v: number, w: number, h: number, paint: number, glow = 0.25) {
    b.quad(point(u, v), point(u + w, v), point(u + w, v + h), point(u, v + h), paint, glow);
  }
  for (const s of [-1, 1]) {
    bar(-2.39, s * 1.78, 4.78, 0.05, silver);
    for (let j = 0; j < 9; j++) {
      const u = -2.32 + j * 0.54;
      bar(u, s * 1.94, 0.23, 0.038, j % 4 ? gold : ice, j % 4 ? 0.48 : 1.3);
    }
    for (const a of [-1, 1]) {
      bar(a * 2.38, s * 1.78, 0.06, -s * 0.64, white);
      const arc = Array.from({ length: 10 }, (_, j) => {
        const angle = 0.19 + j * 0.13;
        const edge = (r: number) => point(a * 1.32 * r * Math.cos(angle), s * r * Math.sin(angle));
        return [edge(1.48), edge(1.53)];
      });
      b.patch(arc, gold, 0.52);
    }
    for (let j = 0; j < 3; j++) {
      const u = 2.2 + j * 0.27;
      b.quad(point(u, s * 0.55), point(u + 0.12, s * 0.55), point(u + 0.3, 0), point(u + 0.18, 0), white, 0.55);
    }
  }
  // Stencilled stand number at the aft end, facing the approach.
  for (const [u, v, w, h] of stencil(n)) bar(-2.9 + u, v - 0.38, w, h, white, 0.48);
}

// The seven strokes of a stencilled digit, and those that make 1 to 4.
const strokes = [
  [0, 0.68, 0.46, 0.09],
  [0.37, 0.38, 0.09, 0.38],
  [0.37, 0, 0.09, 0.39],
  [0, 0, 0.46, 0.09],
  [0, 0, 0.09, 0.39],
  [0, 0.38, 0.09, 0.38],
  [0, 0.34, 0.46, 0.09],
];
const digits = [
  [1, 2],
  [0, 1, 6, 4, 3],
  [0, 1, 6, 2, 3],
  [5, 6, 1, 2],
];
const stencil = (n: number) => digits[n - 1].map((i) => strokes[i]);

// A stencilled number painted on cambered plating about a point, each
// stroke laid on the plating under it.
export function deckNumber(b: HullBuilder, x: number, y: number, n: number, k = 1) {
  const point = (u: number, v: number): Vec3 => {
    const p = x + (u - 0.23) * k,
      q = y + (v - 0.385) * k;
    return [p, q, plating(p, q) + 0.05];
  };
  for (const [u, v, w, h] of stencil(n))
    b.quad(point(u, v), point(u + w, v), point(u + w, v + h), point(u, v + h), white, 0.48);
}

// The recovery lift's platform, drawn about its own centre for the moving
// deck and in place for a ship that stands still.
export function liftPlatform(b: HullBuilder, side: number, x = 0, y = 0, z = 0) {
  const size = 2 * lift.half - 0.08;
  b.box(x, y, z - 0.17, size, size, 0.34, steel);
  b.box(x, y, z - 0.02, size - 0.24, size - 0.24, 0.05, navy);
  for (const s of [-1, 1]) {
    b.box(x, y + s * 1.72, z + 0.012, 2.9, 0.1, 0.02, silver);
    for (const a of [-1, 1]) b.box(x + a * 1.78, y + s * 1.3, z + 0.012, 0.1, 0.7, 0.02, gold, 0.5);
  }
  landingMark(b, x + 0.15, y, z + 0.006, side < 0 ? 1 : 2, false, 0.6);
}

// The station of the after or forward edge of a tube door, a distance
// off the centreline.
export const doorEdge = (tube: (typeof launchTubes)[number], edge: 'aft' | 'fore', y: number) =>
  tube.door[edge][0] + ((tube.door[edge][1] - tube.door[edge][0]) * (y - tube.walls[0])) / (tube.walls[1] - tube.walls[0]);

// The door over one launch tube, flush in the bow plating: a parallelogram
// from the after edge of the mouth to the forward one.
export function laneDoor(b: HullBuilder, side: number, lead: boolean) {
  const tube = launchTubes[lead ? 0 : 1];
  const rows = (half: number, proud: number, across: number[]) =>
    Array.from({ length: 7 }, (_, i) =>
      across.map((f): Vec3 => {
        const y = tube.y + f * half,
          aft = doorEdge(tube, 'aft', y);
        const x = aft + ((doorEdge(tube, 'fore', y) - aft) * i) / 6;
        return [x, side * y, plating(x, y) + proud];
      }),
    );
  b.patch(rows(laneHalf - 0.02, 0.04, [-1, 0, 1]), graphite);
  b.patch(rows(0.05, 0.06, [-1, 1]), gold, 0.5);
}

// The leaf of one spacecraft lock, hung from its top edge so a moving deck
// can roll it up into the lintel. Drawn in place for a ship that stands still.
export function lockDoor(b: HullBuilder, lock: { w: number; h: number }, x = 0, y = 0, top = 0) {
  const { w, h } = lock;
  b.box(x, y, top - h / 2, 0.1, w, h, black);
  for (let i = 0; i < 5; i++)
    b.box(x - 0.065, y, top - h + (h * (i + 0.6)) / 5.4, 0.05, w * 0.84, h / 9, i === 4 ? steel : navy);
}

// The tow line of one apron lane: dashes from the aft spot to the fore
// stand and on to the lock sill, with a stop bar short of the door.
export function towLine(b: HullBuilder, y: number, z: number, from: number, to: number, stand: number) {
  for (let x = from; x < to - 0.5; x += 0.9) {
    // Leave the painted stand clear for the landing shoes.
    if (Math.abs(x + 0.25 - stand) < 2.3) continue;
    b.box(x + 0.25, y, z + 0.012, 0.5, 0.07, 0.02, gold, 0.55);
  }
  b.box(to - 0.35, y, z + 0.012, 0.09, 1.5, 0.02, white, 0.6);
}

// Corner brackets for a fighter's touchdown spot behind a shuttle stand.
// The stand's own number lies inside them.
export function spotMark(b: HullBuilder, x: number, y: number, z: number, length = 3.5, width = 2.5) {
  for (const a of [-1, 1])
    for (const s of [-1, 1]) {
      b.box(x + a * (length / 2 - 0.3), y + s * (width / 2), z + 0.012, 0.6, 0.07, 0.02, ice, 0.9);
      b.box(x + a * (length / 2), y + s * (width / 2 - 0.25), z + 0.012, 0.07, 0.5, 0.02, ice, 0.9);
    }
}
