import type { Vec3 } from '../../lib/astro/kepler';
import type { EngineId } from '../../lib/uncharted/types';
import type { HullMesh } from '../../lib/flight/ship-model';
import {
  amber,
  at,
  carbon,
  drum,
  ice,
  navy,
  outlet,
  pearl,
  pit,
  point,
  shade,
  sides,
  silver,
  slab,
  slate,
  steel,
  tube,
  turn,
  white,
  type Ctx,
} from '../classes/kit';
import { magpieBells } from '../classes/magpie';
import type { DriveLook } from '../player-hull';

// The engines Windfall can hang, each with its own bells and its own plume.
// The pair she was built with are drawn by her class hull. Any other engine
// takes their place on the same two mounts on her stern face, at station 19,
// so that part of her hull is left out while it hangs there. Hull units:
// stations from 0 at the stern, +Y to port, +Z up.

/** One bell: where its axis is, the radius of its lip, and the stations of its lip and its root. */
export interface Mouth {
  y: number;
  z: number;
  r: number;
  lip: number;
  root: number;
}
/** How much further aft an engine's bells reach at each tier of the drive line. */
const longer = [0, 0.9, 0.9, 2];
const mounts = [-15, 15] as const;
const face = 19;

/** The bells of each engine at a tier of the drive line. */
export function mouthsOf(id: EngineId, tier = 0): Mouth[] {
  const more = longer[Math.min(3, tier)];
  if (id === 'lantern')
    return mounts.flatMap((y) => [
      { y, z: 0, r: 2.95, lip: 2.6 - more, root: 15.4 },
      ...Array.from({ length: 6 }, (_, i): Mouth => {
        const a = (i * Math.PI) / 3 + Math.PI / 6;
        return { y: y + 6.15 * Math.cos(a), z: 6.15 * Math.sin(a), r: 2.95, lip: 2.6 - more, root: 15.4 };
      }),
    ]);
  if (id === 'hotfoot') return mounts.map((y) => ({ y, z: 0, r: 11.4, lip: 4 - more, root: 17.6 }));
  if (id === 'hush') return mounts.map((y) => ({ y, z: 0, r: 7.6, lip: 6, root: 18 }));
  if (id === 'torch') return [{ y: 0, z: 0, r: 15.2, lip: 1.4 - more, root: 15 }];
  return magpieBells.y.map((y) => ({ y, z: 0, r: magpieBells.r, lip: outlet, root: magpieBells.root }));
}

/** Her hull without the two bells it is drawn with: what is left is the plain face they hang on. */
export function withoutBells(model: HullMesh): HullMesh {
  const { vertices, colors, normals, glow } = model,
    keep: number[] = [];
  for (let t = 0; t < colors.length; t++) {
    let aft = Infinity,
      on = true;
    for (let i = 9 * t; i < 9 * t + 9; i += 3) {
      aft = Math.min(aft, vertices[i] + 120);
      on &&= magpieBells.y.some((y) => Math.hypot(vertices[i + 1] - y, vertices[i + 2]) < magpieBells.r + 0.1);
    }
    if (!(on && aft < face - 0.05)) keep.push(t);
  }
  const some = <A extends Float32Array | Uint32Array>(from: A, each: number): A => {
    const out = new (from.constructor as new (n: number) => A)(keep.length * each);
    keep.forEach((t, i) => out.set(from.subarray(t * each, (t + 1) * each), i * each));
    return out;
  };
  return { ...model, vertices: some(vertices, 9), colors: some(colors, 1), normals: some(normals, 9), glow: some(glow, 3) };
}

interface Finish {
  metal: number;
  /** The lit bed, and the heart of it. */
  hot: number;
  heart: number;
  seg: number;
  /** A dark lip and petals, as the class hull's own bells have. */
  petals?: boolean;
}
/** A bell with a dark throat and a lit bed in it, and a collar where it meets her. */
function nozzle(c: Ctx, { y, z, r, lip, root }: Mouth, { metal, hot, heart, seg, petals = true }: Finish) {
  const along = (t: number) => lip + (root - lip) * t;
  const ring = (profile: number[][], paint: number, o: { glow?: number; coat?: (s: number, i: number) => number } = {}) =>
    turn(c, y, z, profile.map(([t, w]) => [along(t), r * w]), paint, { seg, ...o });
  ring([[1.02, 0.5], [0.94, 0.62], [0.86, 0.62], [0.82, 0.48]], slate);
  ring([[0.98, 0.4], [0.8, 0.52], [0.56, 0.72], [0.3, 0.9], [0.08, 0.99], [0, 1]], metal, {
    coat: petals ? (s, i) => (s < along(0.08) ? carbon : (i >> 1) % 2 ? metal : shade(metal, -0.24)) : undefined,
  });
  ring([[0, 1], [0, 0.93], [0.22, 0.8], [0.46, 0.58]], pit);
  ring([[0.46, 0.58], [0.42, 0.4], [0.4, 0]], hot, { glow: 1.9 });
  ring([[0.39, 0.3], [0.37, 0]], heart, { glow: 2.6 });
}
/** A hoop round an axis: a band of a width, standing so far off it. */
const hoop = (c: Ctx, y: number, s: number, r: number, wide: number, thick: number, paint: number, seg = 18, z = 0) =>
  turn(
    c,
    y,
    z,
    [
      [s + wide / 2, r],
      [s + wide / 2 - 0.12, r + thick],
      [s - wide / 2 + 0.12, r + thick],
      [s - wide / 2, r],
    ],
    paint,
    { seg },
  );

function lantern(c: Ctx, tier: number) {
  for (const y of mounts) {
    // One drum on each mount feeds the seven, with a pipe to each.
    drum(c, 14.2, face + 0.5, y, 0, 8.6, white, { seg: 18, head: 1.6 });
    hoop(c, y, 17, 8.5, 1.4, 0.4, c.paint);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3,
        on = (r: number, s: number): Vec3 => point(s, y + r * Math.cos(a), r * Math.sin(a));
      tube(c, on(8.9, 18.6), on(8.9, 13.6), 0.42, amber, { glow: 0.5, seg: 5 });
      tube(c, on(8.9, 13.8), on(6.4, 11.4), 0.42, silver, { seg: 5 });
    }
  }
  const bells = mouthsOf('lantern', tier);
  for (const mouth of bells) nozzle(c, mouth, { metal: pearl, hot: 0xbfdcff, heart: white, seg: 9, petals: false });
  // A band holds each seven together at their lips, and one more for every step of the drive.
  for (const y of mounts) {
    hoop(c, y, bells[0].lip + 2.4, 9, 1, 0.35, slate);
    if (tier >= 1) hoop(c, y, bells[0].lip + 5.2, 8.35, 0.9, 0.5, c.paint);
    if (tier >= 3) hoop(c, y, bells[0].lip + 0.9, 9.05, 0.7, 0.5, silver);
  }
}

function hotfoot(c: Ctx, tier: number) {
  for (const mouth of mouthsOf('hotfoot', tier)) {
    const { y, r, lip, root } = mouth;
    nozzle(c, mouth, { metal: 0x8a5a3c, hot: amber, heart: 0xfff0c8, seg: 20 });
    drum(c, 15.6, face + 0.5, y, 0, 7.8, slate, { seg: 18, head: 1 });
    // Cooling hoops stand off the bell, and four pipes feed them from her stern.
    const wall = (t: number) => r * (t < 0.3 ? 1 - t / 3 : t < 0.56 ? 0.9 - (t - 0.3) * 0.69 : 0.72 - (t - 0.56) * 0.83);
    const hoops = [0.07, 0.2, 0.34, 0.48, 0.62, ...(tier >= 2 ? [0.74] : [])];
    for (const [i, t] of hoops.entries())
      hoop(c, y, lip + (root - lip) * t, wall(t) - 0.1, 0.8, 1, i === 0 && tier >= 1 ? c.paint : i % 2 ? silver : steel, 20);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const on = (t: number): Vec3 =>
        point(lip + (root - lip) * t, y + (wall(t) + 0.9) * Math.cos(a), (wall(t) + 0.9) * Math.sin(a));
      for (let j = 0; j + 1 < hoops.length; j++) tube(c, on(hoops[j]), on(hoops[j + 1]), 0.4, amber, { glow: 0.5, seg: 5 });
      tube(c, on(hoops.at(-1)!), point(face + 0.4, y + 7.4 * Math.cos(a), 7.4 * Math.sin(a)), 0.4, amber, { glow: 0.5, seg: 5 });
    }
    if (tier >= 1) hoop(c, y, 17.4, 7.7, 1, 0.5, c.paint, 20);
    if (tier >= 3) hoop(c, y, lip + 0.5, r - 0.1, 0.9, 0.6, carbon, 20);
  }
}

function hush(c: Ctx, tier: number) {
  const aft = 0.6 - longer[Math.min(3, tier)] * 0.7;
  for (const mouth of mouthsOf('hush', tier)) {
    const { y } = mouth,
      wide = 9.4,
      skin = shade(slate, -0.3);
    nozzle(c, mouth, { metal: slate, hot: 0x2f6fa8, heart: ice, seg: 14, petals: false });
    drum(c, 16.4, face + 0.5, y, 0, 6.4, slate, { seg: 14, head: 0.8 });
    // A square shroud round each bell. What is hot inside is not seen from abeam.
    for (const side of sides) {
      slab(c, aft, face + 0.4, y, 2 * wide, side * wide - 0.5, side * wide + 0.5, skin, { round: 0.3, bevel: 0.4 });
      slab(c, aft, face + 0.4, y + side * wide, 1, -wide, wide, skin, { round: 0.3, bevel: 0.4 });
      // Ribs round the outside, and a line of her paint on the after edge.
      for (const s of [6, 11.5, 17]) {
        c.b.box(at(s), y, side * (wide + 0.7), 0.9, 2 * wide + 1.6, 0.5, steel);
        c.b.box(at(s), y + side * (wide + 0.7), 0, 0.9, 0.5, 2 * wide + 1.6, steel);
      }
      c.b.box(at(aft + 1.4), y, side * (wide + 0.56), 1.1, 2 * wide, 0.2, c.paint);
    }
    // Cold vanes across the mouth, one more with every other step of the drive.
    const vanes = tier >= 3 ? [-6, -2, 2, 6] : tier >= 1 ? [-5, 0, 5] : [-3.4, 3.4];
    for (const z of vanes) slab(c, aft + 0.8, aft + 3.8, y, 2 * wide, z - 0.3, z + 0.3, navy, { round: 0.1, bevel: 0.1 });
    // The coolant that takes the heat forward, along the deck edge.
    for (const side of sides) tube(c, point(aft + 3, y + side * 6, wide + 0.9), point(face + 0.6, y + side * 6, 8.4), 0.45, ice, { glow: 0.3, seg: 5 });
  }
}

function torch(c: Ctx, tier: number) {
  const [mouth] = mouthsOf('torch', tier),
    { r, lip } = mouth;
  nozzle(c, mouth, { metal: silver, hot: 0xdff2ff, heart: white, seg: 28 });
  // The chamber, and a shoe on each of the two mounts.
  drum(c, 12.6, face + 0.5, 0, 0, 7.2, slate, { seg: 20, head: 1.6 });
  for (const y of mounts) {
    drum(c, 16.2, face + 0.5, y, 0, 6.6, steel, { seg: 14, head: 1 });
    hoop(c, y, 17.6, 6.5, 1, 0.4, c.paint, 14);
  }
  // The cage: two hoops round the bell, and struts from both shoes to the after one.
  const wall = (s: number) => {
    const t = (s - lip) / (mouth.root - lip);
    return r * (t < 0.3 ? 1 - t / 3 : t < 0.56 ? 0.9 - (t - 0.3) * 0.69 : 0.72 - (t - 0.56) * 0.83);
  };
  const [near, far] = [lip + 3, lip + 7.6];
  hoop(c, 0, near, wall(near) - 0.1, 1.1, 1, steel, 28);
  hoop(c, 0, far, wall(far) - 0.1, 1, 1, steel, 28);
  for (const side of sides)
    for (const a of [-1.15, -0.5, 0.5, 1.15]) {
      const on = (s: number): Vec3 => point(s, side * (wall(s) + 0.6) * Math.cos(a), (wall(s) + 0.6) * Math.sin(a));
      const foot = point(17.4, side * (15 + 4.4 * Math.cos(a)), 6 * Math.sin(a));
      tube(c, on(near), on(far), 0.6, white, { seg: 6 });
      tube(c, on(far), foot, 0.7, white, { seg: 6 });
    }
  // What feeds it runs round the root. One hoop in her paint, and one more, for the steps of the drive.
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    tube(c, point(13.6, 6.6 * Math.cos(a), 6.6 * Math.sin(a)), point(far, (wall(far) + 0.4) * Math.cos(a), (wall(far) + 0.4) * Math.sin(a)), 0.45, amber, { glow: 0.6, seg: 5 });
  }
  if (tier >= 1) hoop(c, 0, lip + 1, r - 0.3, 1, 0.5, c.paint, 28);
  if (tier >= 3) hoop(c, 0, lip + 5.2, wall(lip + 5.2) - 0.1, 0.9, 1.3, silver, 28);
}

const draws: Partial<Record<EngineId, (c: Ctx, tier: number) => void>> = { lantern, hotfoot, hush, torch };
/** An engine on her two mounts, at a tier of the drive line. Nothing for the pair her class hull draws. */
export function drawEngine(c: Ctx, id: EngineId, tier: number) {
  draws[id]?.(c, tier);
}

/**
 * Where a shutter closes the throat of a bell: astern of the lit bed, where
 * the throat is still wide enough to see. Hull units.
 */
export function shutterIn({ r, lip, root }: Mouth) {
  const inward = 0.35;
  return { s: lip + inward * (root - lip), r: r * (0.8 + ((0.58 - 0.8) * (inward - 0.22)) / (0.46 - 0.22)) + 0.08 };
}

/** How each engine burns, for the view that draws the plume. The built pair burn as every ship of this view does. */
export const burns: Partial<Record<EngineId, DriveLook>> = {
  lantern: { at: [-15, 15], sheath: [0.4, 0.56, 0.74], core: [0.95, 1, 1], mouth: 6.5, flare: 0.07, reach: 2.1, lamp: 0xcfe6ff, size: 0.9 },
  hotfoot: { at: [-15, 15], sheath: [1, 0.34, 0.05], core: [1, 0.86, 0.5], mouth: 9, flare: 0.2, reach: 0.62, lamp: 0xff8a2c, size: 1.25 },
  hush: { at: [-15, 15], sheath: [0.03, 0.12, 0.3], core: [0.12, 0.3, 0.5], mouth: 5.4, flare: 0.16, reach: 0.8, lamp: 0x1f4c7c, size: 0.55 },
  torch: { at: [0], sheath: [0.62, 0.74, 0.95], core: [1, 1, 1], mouth: 12, flare: 0.06, reach: 6, lamp: 0xffffff, size: 2.1 },
};
