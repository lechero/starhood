import type { Vec3 } from '../../lib/astro/kepler';
import { fixtures, placed } from './canon';
import { bay, launchTubes, tubeBore } from './airframes';
import { plating, ribs, wells } from './frames';
import { boreDepth, tubeMouth, tubeRadius, tubes } from './launchers';
import { black, graphite, gunmetal, HullBuilder, iron, navy, slate, zinc } from './mesh';

import { bands, section, stations } from './profile';
export { breadth, plating } from './frames';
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

// The chart marker keeps every break of the keel line and the full beam.
const marker = [0, 2, 4, 6, 8, 10, 12, 14, 16, 17, 19, 22, 25, 27, 29, 30, 32, 34, 35, 36, 37, 38, 39, 40];

type Frame = ReturnType<typeof section>;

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
  if (symbol) return;
  // The cut sits behind the circular collar, clear of the keel below.
  for (const { x, y } of railWells) b.cutShaft(x, y, wellRadius + 0.04, plating(x, y) - 2);
  // Every cut comes before the first liner: see HullBuilder.geometry.
  for (const { x, y, z } of tubes) b.cutBore(y, z, tubeRadius + 0.02, x - 5, x + 5, boreSteps);
  for (const s of sides)
    for (const { walls, door } of launchTubes)
      b.cutWell(
        [
          [door.aft[0], s * walls[0]],
          [door.aft[1], s * walls[1]],
          [door.fore[1], s * walls[1]],
          [door.fore[0], s * walls[0]],
        ],
        tubeBore.floor - 1,
      );
  for (const tube of tubes) bore(b, tube);
  for (const s of sides) launchBores(b, s);
}

// The launch tubes of one side: two level bores from the launch airlocks at
// the head of the bay to their doors, with a wall between them. The roof
// ends where the crown comes down to it and the floor where the crown comes
// down to that, so each meets the plating along an edge of its door.
export const tubeBack = bay.fore + 0.24;
function launchBores(b: HullBuilder, s: number) {
  const { floor, roof } = tubeBore,
    lid = roof - 0.04;
  for (const { walls, door } of launchTubes) {
    const edge = (x: number[]) => walls.map((y, i): Vec3 => [x[i], s * y, plating(x[i], y)]);
    const level = (z: number) => walls.map((y): Vec3 => [tubeBack, s * y, z]);
    b.patch([level(lid), edge(door.aft)], navy);
    b.patch([level(floor), edge(door.fore)], black);
    b.patch([level(lid), level(floor)], black);
  }
  // Three walls: inboard, between the tubes, outboard. Each stands from the
  // floor to the roof and then to the falling plating, out to the lip.
  const [inner, outer] = launchTubes;
  for (const [y, aft, fore] of [
    [inner.walls[0], inner.door.aft[0], inner.door.fore[0]],
    [inner.walls[1], inner.door.aft[1], inner.door.fore[1]],
    [outer.walls[1], outer.door.aft[1], outer.door.fore[1]],
  ]) {
    const steps = Math.ceil(fore - aft);
    const xs = [tubeBack, ...Array.from({ length: steps + 1 }, (_, i) => aft + ((fore - aft) * i) / steps)];
    b.patch(
      xs.map((x): Vec3[] => [
        [x, s * y, x <= aft ? lid : Math.max(floor, Math.min(lid, plating(x, y)))],
        [x, s * y, floor],
      ]),
      navy,
    );
  }
}

// A torpedo bore runs level through the armor to its breech. The liner
// starts on the plating just outside the cut, so no gap shows at the lip.
const boreSteps = 24;
function bore(b: HullBuilder, tube: (typeof tubes)[number]) {
  const dir = tube.aft ? -1 : 1,
    back = tube.x - dir * boreDepth;
  const throat = tubeMouth(tube, tubeRadius, boreSteps).map(([x, y, z]): Vec3 => [x - dir * 0.22, y, z]);
  const breech = throat.map(([, y, z]): Vec3 => [back, y, z]);
  b.patch([tubeMouth(tube, tubeRadius + 0.05, boreSteps), throat, breech], navy);
  b.patch([breech, breech.map((): Vec3 => [back, tube.y, tube.z])], black);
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
    // A sunk floor is flat below the rim.
    const base = well.depth ? Math.min(...cut.map((row) => height(row, well.outer))) - well.depth : undefined;
    const floor = (y: number) => base ?? height(cut[0], y);
    const paint = well.deck ? slate : black;
    const wall = (rim: Vec3[]) =>
      b.patch(
        rim.map((p): Vec3[] => [p, [p[0], p[1], floor(s * p[1])]]),
        well.deck ? graphite : navy,
      );
    for (const y of well.inner ? [well.inner, well.outer] : [well.outer])
      wall(cut.map((row) => [row[0][0], s * y, height(row, y)]));
    const sill = across(cut[0], well.inner, well.outer);
    wall(across(cut.at(-1)!, well.inner, well.outer));
    if (base !== undefined) wall(sill);
    b.patch(cut.map((row) => sill.map(([, y]): Vec3 => [row[0][0], y, floor(s * y)])), paint);
  }
  b.patch(rows.slice(start), tones[0]);
}
