import type { Vec3 } from '../../lib/astro/kepler';
import { fixtures, placed } from './canon';
import { apron, bay, lift, liftTop, slot } from './airframes';
import { black, graphite, gunmetal, HullBuilder, iron, navy, slate, zinc } from './mesh';

import { bands, halfBeam, section, stations, surface } from './profile';
export { driveOffsets, halfBeam, metresPerUnit, section, surface } from './profile';

// Crown to keel: the armor runs from light gunmetal to near black.
const tones = [zinc, gunmetal, gunmetal, graphite, graphite, iron];
export const sides = [-1, 1];
export { launchTubes } from './airframes';

// Both the skin cut and the moving guns use the drawn tunnel centres.
export const railWells = sides.flatMap((side) =>
  [...fixtures.quadRails].reverse().map((gun) => {
    const { x, y } = placed(gun);
    return { x, y: side * y, side };
  }),
);
export const wellRadius = 1.05;

// Wells let into the crown plating, each over a span of the keel and of one
// side: the apron, the recovery lift and the launch slot. A well without a
// depth keeps the camber of its aft edge as its floor. The lift shaft
// goes down to B deck.
const wells = [
  { from: apron.aft, to: apron.fore, inner: 0, outer: apron.half, paint: slate },
  { from: lift.x - lift.half, to: lift.x + lift.half, inner: lift.y - lift.half, outer: lift.y + lift.half, depth: liftTop },
  { from: slot.aft, to: slot.fore, inner: slot.inner, outer: slot.outer, level: true },
];
// The chart marker keeps every break of the keel line and the full beam.
const marker = [0, 2, 4, 6, 8, 10, 12, 14, 16, 17, 19, 22, 25, 27, 29, 30, 32, 34, 35, 36, 37, 38, 39, 40];

type Frame = ReturnType<typeof section>;
// Frames of the full hull, stern to bow. Each well begins and ends on one.
const ribs = (() => {
  const xs = stations.flatMap(([x], i) => {
    if (!i) return [x];
    const start = stations[i - 1][0],
      // Spend subdivisions on the tight bow and stern.
      n = Math.ceil((x - start) / (x > 88 || x < -100 ? 1.8 : 2.9));
    return Array.from({ length: n }, (_, k) => start + ((x - start) * (k + 1)) / n);
  });
  const breaks = wells.flatMap((w) => [w.from, w.to]);
  for (const x of breaks) {
    const near = xs.findIndex((v) => Math.abs(v - x) < 0.6);
    if (near > 0 && !breaks.includes(xs[near])) xs[near] = x;
    else if (near < 0) xs.push(x);
  }
  return xs.sort((a, b) => a - b);
})();
// The plating as built, between frames: its height over a point of the
// plan and its half breadth at a height. Fittings sit on these.
function between(x: number, at: (rib: number) => number) {
  const i = Math.min(ribs.length - 1, Math.max(1, ribs.findIndex((v) => v >= x)));
  const t = (x - ribs[i - 1]) / (ribs[i] - ribs[i - 1]);
  return at(ribs[i - 1]) * (1 - t) + at(ribs[i]) * t;
}
export const plating = (x: number, y: number, under = false) => between(x, (rib) => surface(rib, Math.abs(y), under));
export const breadth = (x: number, z: number) => between(x, (rib) => halfBeam(rib, z));

// Pass livery = false for the armor alone, without painted panels.
export function skin(b: HullBuilder, symbol = false) {
  const xs = symbol ? marker.map((i) => stations[i][0]) : ribs;
  const frames = xs.map((x) => section(x));
  for (const s of sides) {
    const point = ({ x, w, top, belt, bottom }: Frame, [u, v]: number[]): Vec3 => [
      x,
      s * w * u,
      belt + v * (v > 0 ? top - belt : belt - bottom),
    ];
    const paths = frames.map((f) => bands(f.x));
    for (let j = 0; j < tones.length; j++) {
      const strip = (f: Frame, i: number) => {
        const band = paths[i][j];
        return (symbol ? [band[0], band.at(-1)!] : band).map((uv) => point(f, uv));
      };
      const rows = frames.map(strip);
      if (j || symbol) b.patch(rows, tones[j]);
      else crown(b, frames, rows, s);
      for (const i of [0, frames.length - 1])
        b.patch(
          rows[i].map((p) => [p, [frames[i].x, 0, frames[i].belt]]),
          iron,
        );
    }
  }
  // The cut sits behind the circular collar, clear of the keel below.
  if (!symbol) for (const { x, y } of railWells) b.cutShaft(x, y, wellRadius + 0.04, plating(x, y) - 2);
}

// The crown band of one side, crown to shoulder at every frame, with the
// wells cut out of it and walled down to their floors.
function crown(b: HullBuilder, frames: Frame[], rows: Vec3[][], s: number) {
  // Height of the plating a given distance off the centreline.
  const height = (row: Vec3[], y: number) => {
    for (let i = 1; i < row.length; i++) {
      const a = row[i - 1],
        c = row[i];
      if (y <= s * c[1]) return a[2] + ((c[2] - a[2]) * (y - s * a[1])) / (s * c[1] - s * a[1]);
    }
    return row.at(-1)![2];
  };
  // Clip the original cross-section at each well. Resampling it at
  // equal intervals bridged the bends and left cracks at the end frames.
  const across = (row: Vec3[], from: number, to: number) =>
    row.map(([, v]): Vec3 => {
      const y = Math.max(from, Math.min(to, s * v));
      return [row[0][0], s * y, height(row, y)];
    });
  let start = 0;
  for (const well of wells) {
    const lo = frames.findIndex((f) => f.x === well.from),
      hi = frames.findIndex((f) => f.x === well.to);
    b.patch(rows.slice(start, lo + 1), tones[0]);
    start = hi;
    const cut = rows.slice(lo, hi + 1);
    const edge = (row: Vec3[]) => s * row.at(-1)![1];
    if (well.inner)
      b.patch(
        cut.map((row) => across(row, 0, well.inner)),
        tones[0],
      );
    b.patch(
      cut.map((row) => across(row, well.outer, edge(row))),
      tones[0],
    );
    // A level floor lies where the plating is lowest at the fore end, so
    // the lane runs out onto the deck. A sunk one is flat below the rim.
    const base = well.level
      ? height(cut.at(-1)!, well.outer)
      : well.depth
        ? Math.min(...cut.map((row) => height(row, well.outer))) - well.depth
        : undefined;
    const floor = (y: number) => base ?? height(cut[0], y);
    const paint = well.paint ?? black;
    const wall = (rim: Vec3[]) =>
      b.patch(
        rim.map((p): Vec3[] => [p, [p[0], p[1], floor(s * p[1])]]),
        well.paint ? graphite : navy,
      );
    for (const y of well.inner ? [well.inner, well.outer] : [well.outer])
      wall(cut.map((row) => [row[0][0], s * y, height(row, y)]));
    const sill = across(cut[0], well.inner, well.outer);
    if (well.level) {
      // Continue the open channel under the crown to the bay. A wall at
      // the aft edge of the door would slice through every departing wing.
      const back = bay.fore + 0.24;
      const roof = sill.map(([, y, z]): Vec3 => [back, y, z]);
      wall(roof);
      b.patch([roof, sill], navy);
      for (const i of [0, sill.length - 1]) wall([roof[i], sill[i]]);
      // The floor rises to meet the complete curved lip without a step.
      const lip = across(cut.at(-1)!, well.inner, well.outer);
      const bed = (x: number) => lip.map(([, y]): Vec3 => [x, y, floor(s * y)]);
      b.patch([bed(back), bed(well.to - 2.6), lip], paint);
    } else {
      wall(across(cut.at(-1)!, well.inner, well.outer));
      if (base !== undefined) wall(sill);
      b.patch(cut.map((row) => sill.map(([, y]): Vec3 => [row[0][0], y, floor(s * y)])), paint);
    }
  }
  b.patch(rows.slice(start), tones[0]);
}
