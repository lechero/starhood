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
// so that part of her hull is left out while it hangs there. Work on one in a
// yard shows too: each step adds something of its own, in blue steel or in
// gold, and a longer plume. Hull units: stations from 0 at the stern, +Y to
// port, +Z up.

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
  if (id === 'bonfire') return [{ y: 0, z: 0, r: 9.4, lip: 6.4 - 0.5 * more, root: 15.6 }];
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
const hoop = (c: Ctx, y: number, s: number, r: number, wide: number, thick: number, paint: number, seg = 18, z = 0, glow = 0) =>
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
    { seg, glow },
  );

/** What a step in the yard is made of: hard alloy, tempered blue, and solar sheet with its gold side out. */
const blued = 0x49669c,
  foil = 0xd9a63a;
/** The wall of a bell at a share of the way from its lip to its root, as `nozzle` draws it. */
const wallAt = (r: number, t: number) => r * (t < 0.3 ? 1 - t / 3 : t < 0.56 ? 0.9 - (t - 0.3) * 0.69 : 0.72 - (t - 0.56) * 0.83);

/** The pair she was built with is drawn by her class hull. What a yard has done to it goes round it. */
function twins(c: Ctx, _tier: number, mark: number) {
  for (const { y, r, lip, root } of mark ? mouthsOf('twins') : []) {
    const on = (t: number) => lip + (root - lip) * t;
    hoop(c, y, on(0.34), wallAt(r, 0.34) - 0.1, 1.5, 0.75, blued, 20);
    if (mark < 2) continue;
    hoop(c, y, on(0.66), wallAt(r, 0.66), 1.2, 0.8, blued, 20);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8, rib = (t: number): Vec3 => point(on(t), y + (wallAt(r, t) + 0.5) * Math.cos(a), (wallAt(r, t) + 0.5) * Math.sin(a));
      tube(c, rib(0.34), rib(0.66), 0.42, foil, { seg: 5 });
    }
  }
}

function lantern(c: Ctx, tier: number, mark: number) {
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
    if (mark >= 1) hoop(c, y, 12.6, 8.3, 1.5, 0.7, blued);
    // Twelve petals of foil stand round each seven, open a little aft.
    for (let i = 0; i < (mark >= 2 ? 12 : 0); i++) {
      const a = (i * Math.PI) / 6, b = a + Math.PI / 7.4, s = bells[0].lip + 7.4, e = bells[0].lip + 2.9;
      const at4 = ([[s, 8.9, a], [s, 8.9, b], [e, 10.3, b], [e, 10.3, a]] as const).map(([f, r, w]) => point(f, y + r * Math.cos(w), r * Math.sin(w)));
      c.b.quad(at4[0], at4[1], at4[2], at4[3], foil);
      c.b.quad(at4[3], at4[2], at4[1], at4[0], shade(foil, -0.3));
    }
    if (mark >= 3) hoop(c, y, 15, 8.75, 0.9, 0.5, ice, 20, 0, 1.2);
  }
}

function hotfoot(c: Ctx, tier: number, mark: number) {
  for (const mouth of mouthsOf('hotfoot', tier)) {
    const { y, r, lip, root } = mouth;
    nozzle(c, mouth, { metal: 0x8a5a3c, hot: amber, heart: 0xfff0c8, seg: 20 });
    drum(c, 15.6, face + 0.5, y, 0, 7.8, slate, { seg: 18, head: 1 });
    // Cooling hoops stand off the bell, and four pipes feed them from her stern.
    const wall = (t: number) => wallAt(r, t);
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
    if (mark >= 1) hoop(c, y, lip + (root - lip) * 0.84, wall(0.84) - 0.1, 1.5, 0.9, blued, 20);
    for (let i = 0; i < (mark >= 2 ? 12 : 0); i++) {
      const a = (i * Math.PI) / 6 + Math.PI / 12, fin = (t: number, r: number): Vec3 => point(lip + (root - lip) * t, y + r * Math.cos(a), r * Math.sin(a));
      const plate = [fin(0.09, wall(0.09) - 0.2), fin(0.09, wall(0.09) + 1.5), fin(0.46, wall(0.46) + 1.2), fin(0.46, wall(0.46) - 0.2)] as const;
      c.b.quad(plate[0], plate[1], plate[2], plate[3], silver);
      c.b.quad(plate[3], plate[2], plate[1], plate[0], steel);
    }
    if (mark >= 3) hoop(c, y, lip + 1.5, r - 0.2, 1, 1.2, foil, 24);
  }
}

function hush(c: Ctx, tier: number, mark: number) {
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
    for (const side of mark ? sides : []) {
      // Foil inside the mouth, a second plate outside the first, and two more pipes to take the cold round again.
      c.b.box(at(aft + 1.1), y, side * (wide - 0.62), 2, 2 * wide - 1.4, 0.16, foil);
      c.b.box(at(aft + 1.1), y + side * (wide - 0.62), 0, 2, 0.16, 2 * wide - 1.4, foil);
      c.b.box(at(aft + 0.7), y, side * (wide + 0.62), 0.5, 2 * wide + 1.3, 0.16, foil);
      c.b.box(at(aft + 0.7), y + side * (wide + 0.62), 0, 0.5, 0.16, 2 * wide + 1.3, foil);
      if (mark < 2) continue;
      for (const s of [8.75, 14.25]) {
        c.b.box(at(s), y, side * (wide + 0.95), 4, 2 * wide - 4, 0.3, blued);
        c.b.box(at(s), y + side * (wide + 0.95), 0, 4, 0.3, 2 * wide - 4, blued);
      }
      if (mark < 3) continue;
      for (const z of [-2.4, 2.4]) tube(c, point(aft + 2.4, y + z, side * (wide + 1.5)), point(face + 0.2, y + z, side * (wide + 1.5)), 0.5, ice, { glow: 0.25, seg: 6 });
    }
  }
}

function torch(c: Ctx, tier: number, mark: number) {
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
  const wall = (s: number) => wallAt(r, (s - lip) / (mouth.root - lip));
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
  if (mark >= 1) hoop(c, 0, far + 1.9, wall(far + 1.9) - 0.1, 1.5, 1.5, blued, 28);
  if (mark < 2) return;
  hoop(c, 0, lip + 2, r - 0.5, 0.8, 1.3, foil, 32);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6, r = wall(near) + 1.5;
    tube(c, point(near - 1.1, r * Math.cos(a), r * Math.sin(a)), point(near + 2.2, r * Math.cos(a), r * Math.sin(a)), 0.95, white, { seg: 8, ends: foil });
  }
}

/** The rings of the bonfire, from the chamber aft: how far they stand astern of each other and how wide each is. */
const rings = [[12.4, 12.6], [8.6, 15.6], [4.8, 18.8], [1, 22.2]] as const;
/**
 * A short bell that only starts the fire, and four open rings that hold it. No
 * wall would last. What is hot never touches the ship: it is held off by the
 * rings, and between them it is open to the dark.
 */
function bonfire(c: Ctx, tier: number) {
  const [mouth] = mouthsOf('bonfire', tier);
  nozzle(c, mouth, { metal: shade(slate, -0.2), hot: 0xc79bff, heart: white, seg: 22, petals: false });
  // The chamber, with a shoe on each of the two mounts and a yoke between them.
  drum(c, 13.4, face + 0.5, 0, 0, 8.2, navy, { seg: 24, head: 1.6 });
  hoop(c, 0, 15.2, 8.1, 1.2, 0.6, foil, 24);
  for (const y of mounts) {
    drum(c, 15.4, face + 0.5, y, 0, 6.6, slate, { seg: 16, head: 1.4 });
    hoop(c, y, 17.5, 6.5, 1.1, 0.5, c.paint, 16);
    for (const z of [-3.2, 3.2]) tube(c, point(17, y * 0.62, z), point(17, y * 0.3, z), 1, steel, { seg: 7 });
  }
  const arms = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4 + Math.PI / 8);
  for (const [i, [s, r]] of rings.entries()) {
    // A coil: white winding, a dark keeper on its back, and eight cold clamps.
    const thick = 1.15 + 0.14 * i;
    turn(c, 0, 0, [[s + thick, r], [s + 0.6 * thick, r + 0.8 * thick], [s - 0.6 * thick, r + 0.8 * thick], [s - thick, r], [s - 0.6 * thick, r - 0.8 * thick], [s + 0.6 * thick, r - 0.8 * thick], [s + thick, r]], i % 2 ? pearl : white, { seg: 28, coat: (_s, k) => (k % 7 === 3 ? shade(pearl, -0.25) : i % 2 ? pearl : white) });
    hoop(c, 0, s, r + 0.7 * thick, 0.9, 0.7, i === rings.length - 1 && tier >= 1 ? c.paint : slate, 28);
    for (const a of arms) c.b.box(at(s), (r + 1.3 * thick) * Math.cos(a), (r + 1.3 * thick) * Math.sin(a), 2.1 * thick, 1.3, 1.3, blued);
  }
  // Eight spars carry them, each in steps from ring to ring, with the feed along every other one.
  const back = (i: number, a: number, more = 0): Vec3 => point(rings[i][0], (rings[i][1] + 1.7 + more) * Math.cos(a), (rings[i][1] + 1.7 + more) * Math.sin(a));
  for (const [k, a] of arms.entries()) {
    const foot = Math.abs(Math.cos(a)) > 0.6 ? point(17.2, Math.sign(Math.cos(a)) * 17.4, 5.6 * Math.sin(a)) : point(17.2, 7.6 * Math.cos(a), 7.6 * Math.sin(a));
    tube(c, foot, back(0, a), 0.75, white, { seg: 6, open: true });
    for (let i = 0; i + 1 < rings.length; i++) {
      tube(c, back(i, a), back(i + 1, a), 0.62, white, { seg: 5, open: true });
      if (k % 2) tube(c, back(i, a + 0.07, 0.3), back(i + 1, a + 0.07, 0.3), 0.3, 0xc79bff, { glow: 0.9, seg: 4, open: true });
    }
  }
  // The steps of the drive: a cold jacket on one ring, then on two, then on three.
  for (let i = 0; i < Math.min(3, tier); i++) hoop(c, 0, rings[i][0] + 1.9, rings[i][1] - 0.2, 0.8, 1.2, silver, 28);
}

const draws: Record<EngineId, (c: Ctx, tier: number, mark: number) => void> = { twins, lantern, hotfoot, hush, torch, bonfire };
/** An engine on her two mounts, at a tier of the drive line and after so many steps in a yard. Of the pair her class hull draws, only what was done to it. */
export function drawEngine(c: Ctx, id: EngineId, tier: number, mark = 0) {
  draws[id](c, tier, mark);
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
  torch: { at: [0], sheath: [0.62, 0.74, 0.95], core: [1, 1, 1], mouth: 12, flare: 0.06, reach: 6, lamp: 0xa9c4ff, size: 1.5 },
  bonfire: { at: [0], sheath: [0.62, 0.3, 1], core: [1, 0.9, 1], mouth: 11, flare: 0.1, reach: 8.5, lamp: 0xc79bff, size: 2 },
};
/** The built pair as Aurora's burn, for a yard to sharpen. */
const pair: DriveLook = { at: [-15, 15], sheath: [0.09, 0.58, 1], core: [0.92, 1, 1], mouth: 6, flare: 0.14, reach: 1, lamp: 0x54dfff, size: 1 };
/** What each step does to the plume: longer and closer for most, and for the cold one fainter. */
const sharper: Partial<Record<EngineId, (look: DriveLook, mark: number) => DriveLook>> = {
  hush: (look, mark) => ({ ...look, sheath: dim(look.sheath, 1 - 0.18 * mark), core: dim(look.core, 1 - 0.18 * mark), size: look.size * (1 - 0.14 * mark) }),
  hotfoot: (look, mark) => ({ ...look, core: [1, Math.min(1, 0.86 + 0.04 * mark), 0.5 + 0.13 * mark], reach: look.reach * (1 + 0.16 * mark), size: look.size * (1 + 0.06 * mark) }),
};
const dim = (ink: DriveLook['core'], by: number) => ink.map((v) => v * by) as [number, number, number];
const burning = new Map<string, DriveLook | undefined>();
/** How an engine burns after so many steps. Nothing: as every ship of this view does. The same answer is the same object, so a view can tell that nothing changed. */
export function burnOf(id: EngineId, mark = 0): DriveLook | undefined {
  const key = id + mark;
  if (!burning.has(key)) {
    const look = burns[id] ?? (mark ? pair : undefined);
    burning.set(key, look && mark ? (sharper[id] ?? ((l, n) => ({ ...l, reach: l.reach * (1 + 0.22 * n), flare: l.flare * (1 - 0.12 * n), size: l.size * (1 + 0.05 * n) })))(look, mark) : look);
  }
  return burning.get(key);
}
