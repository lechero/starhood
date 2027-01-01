import { TAU } from '../lib/astro/constants';
import type { HullId, UseId } from '../lib/uncharted/old-hulls';
import { StationKit, type P } from './station-kit';

// The old ships that change hands at the balance points, as they are found and
// as the hull works hands them back. In metres, bow along +Y and deck along +Z.
// What a ship was can still be read in what she became: the same hull, other
// paint, and where the engines were, a dock or a garden.

const white = 0xe9edf2,
  cream = 0xdccfae,
  alloy = 0xbfc8d2,
  steel = 0x66727f,
  iron = 0x3c444e,
  dark = 0x1f262f,
  soot = 0x0e1216,
  rust = 0x8f5236,
  bare = 0xb08a66,
  primer = 0xa4553d,
  cloth = 0xb9b4a4,
  gold = 0xe2a93f,
  amber = 0xff9a3c,
  warm = 0xffcb8c,
  red = 0xff4f43,
  green = 0x66e69a,
  leaf = 0x2c9a5e,
  lime = 0x86cf58,
  water = 0x3f8fae,
  flame = 0x8fe4ff;
const cells = [0x29508e, 0x244481];
const sides = [-1, 1];
const noise = (n: number) => {
  const x = Math.sin(n * 91.7 + 4.3) * 43758.5453;
  return x - Math.floor(x);
};

export interface HullLook {
  /** What she was made into. Without it she is as she was found. */
  use?: UseId;
  /** In percent. The less, the more of her is rust and patches. */
  sound?: number;
  seed?: number;
  /** Under covers, with her bells capped. */
  sheeted?: boolean;
  /** Her paint when she was new. */
  paint?: number;
  /** Share of the steps round a barrel. A portrait has them all. */
  fine?: number;
}
interface Shape {
  /** Half the beam and half the depth amidships, and where the stern and the bow end. */
  w: number;
  h: number;
  stern: number;
  bow: number;
  paint: number;
  /** Her own colours after the works. */
  fresh: number;
}
export const hullShapes: Record<HullId, Shape> = {
  mule: { w: 13, h: 11, stern: -44, bow: 45, paint: 0xb98a35, fresh: 0xe8b23a },
  pelican: { w: 15, h: 15, stern: -58, bow: 61, paint: 0x6f8f8c, fresh: 0x59b9a6 },
  starling: { w: 12, h: 12, stern: -54, bow: 56, paint: 0x3f5b4e, fresh: 0x2f8a68 },
  ox: { w: 30, h: 24, stern: -104, bow: 106, paint: 0x84503b, fresh: 0xd76a3a },
  cathedral: { w: 44, h: 44, stern: -205, bow: 214, paint: 0x8d8674, fresh: 0xd9c184 },
};

export function oldHull(k: StationKit, hull: HullId, look: HullLook = {}) {
  const shape = hullShapes[hull];
  const { use, seed = 1, sheeted = false, fine = 1 } = look;
  const old = !use;
  const wear = old ? 1 - (look.sound ?? 60) / 100 : 0;
  const coat = old ? (look.paint ?? shape.paint) : shape.fresh;
  const plain = old ? bare : white;
  const trim = old ? iron : alloy;
  const flies = !use || use === 'freighter' || use === 'tanker' || use === 'liner';
  const r = (n: number) => noise(seed * 13.7 + n);
  const steps = (n: number) => Math.max(6, Math.round(n * fine));
  // In a long row nobody counts the battens, so a girder is one bar there.
  const sketched = k.detail < 0.6;
  const girder = (a: P, b: P, size: number, tone: number, bays: number) =>
    sketched ? k.tube(a, b, size * 0.34, tone, { sides: 4 }) : k.truss(a, b, size, tone, { bays });

  const barrel = (at: P, radius: number, span: number, tone: number, o: { head?: number; lit?: boolean } = {}) =>
    k.capsule(at, 'y', radius, span, tone, {
      head: o.head ?? 0.6,
      steps: steps(28),
      ...(o.lit && !sheeted && { cells: { u: 2.6, v: 2.8 } }),
    });
  /** Plates of another colour round a barrel. */
  const patches = (at: P, radius: number, span: number, n: number) => {
    for (let i = 0; i < n * (0.5 + wear * 2); i++) {
      const from = r(i * 3 + radius) * TAU,
        y = (r(i * 3 + 1 + span) - 0.5) * span * 0.74,
        long = span * (0.05 + 0.1 * r(i * 3 + 2));
      const tone = [rust, bare, primer, steel][Math.floor(r(i * 5 + 7) * 4)];
      k.lathe(at, 'y', [[radius * 1.012, y - long], [radius * 1.012, y + long]], tone, {
        start: from, sweep: 0.35 + 0.75 * r(i * 7 + 3), steps: Math.max(3, steps(7)),
      });
    }
  };
  const lamp = (x: number, y: number, z: number, size: number, tone: number, level = 2) => {
    if (!sheeted) k.ball(x, y, z, size, tone, level);
  };
  const lit = (x: number, y: number, z: number, w: number, d: number, h: number, tone = warm) =>
    k.box(x, y, z, w, d, h, sheeted ? dark : tone, 0, sheeted ? 0 : old ? 0.55 : 1.4);
  const bell = (x: number, y: number, z: number, n: number) => {
    k.lathe([x, y, z], [0, -1, 0], [
      [n * 0.5, -n * 0.5, trim, 0], [n * 0.5, 0], [n * 0.36, n * 0.25, old ? rust : steel, 0], [n * 0.66, n * 0.8], [n, n * 1.8],
      [n * 0.93, n * 1.8, sheeted ? cloth : use ? flame : soot, use ? 0.75 : 0], ...(sheeted ? [[0, n * 1.9]] : [[n * 0.55, n * 0.8], [0, n * 0.4]]),
    ], steel, { steps: steps(18) });
  };
  /** Where the engines were, a platform has a dock for whoever calls. */
  const dock = (y: number, n: number) => {
    k.lathe([0, y, 0], [0, -1, 0], [
      [n, -n * 0.5, alloy, 0], [n, n * 0.1], [n * 0.72, n * 0.35, shape.fresh, 0], [n * 0.72, n * 0.8], [n * 0.9, n * 0.95, white, 0], [n * 0.9, n * 1.15], [n * 0.6, n * 1.15, green, 1.2], [0, n * 0.9],
    ], alloy, { steps: steps(22) });
    for (let i = 0; i < 6; i++) {
      const a = (TAU * i) / 6;
      lamp(n * 0.92 * Math.cos(a), y - n * 1.05, n * 0.92 * Math.sin(a), n * 0.07, i % 2 ? green : amber);
    }
  };
  const mast = (x: number, y: number, z: number, tall: number, thick: number) => {
    k.tube([x, y, z], [x, y, z + tall], thick, trim, { sides: 4, r2: thick * 0.4 });
    lamp(x, y, z + tall, thick * 1.7, red);
  };
  const wing = (x: number, y: number, z: number, w: number, d: number) => {
    k.box(x, y, z, w, d, w * 0.02 + 0.3, cells[Math.abs(Math.round(y)) % 2]);
    k.box(x, y, z - w * 0.02 - 0.3, w * 1.03, d * 1.05, 0.4, alloy);
  };
  /** Beds under a vault of glass along her back, from `a` to `b`. */
  const garden = (a: number, b: number, radius: number, z: number, bays: number) => {
    const long = (b - a) / bays;
    for (let i = 0; i < bays; i++) {
      const y = a + long * (i + 0.5);
      k.lathe([0, y, z], 'y', [[radius, -long * 0.46], [radius, long * 0.46]], [leaf, lime, 0x3fae76][i % 3], {
        start: Math.PI * 0.03, sweep: Math.PI * 0.94, steps: steps(14), glow: 0.34,
      });
      // Ribs, a ridge lamp, and mirrors on either side that throw the Sun in.
      k.lathe([0, a + long * i, z], 'y', [[radius * 1.05, -radius * 0.03], [radius * 1.05, radius * 0.03]], white, { start: 0, sweep: Math.PI, steps: steps(14) });
      k.box(0, y, z + radius * 1.04, radius * 0.08, long * 0.9, radius * 0.05, warm, 0, 1.1);
      for (const s of sides) {
        const x = s * radius * 1.16;
        k.quad([x, y - long * 0.43, z + radius * 0.1], [x, y + long * 0.43, z + radius * 0.1], [s * radius * 2.05, y + long * 0.43, z + radius * 0.92], [s * radius * 2.05, y - long * 0.43, z + radius * 0.92], 0xf4dfa4, 0.3);
        k.tube([s * radius * 0.9, y, z], [s * radius * 1.7, y, z + radius * 0.58], radius * 0.025, steel, { sides: 3 });
      }
    }
    k.box(0, (a + b) / 2, z - radius * 0.04, radius * 2.1, b - a, radius * 0.12, white);
  };
  /** Dishes, a gilded eye and a long boom for what must not feel her shake. */
  const science = (y: number, z: number, n: number) => {
    k.pod(0, y, z, n * 1.5, n * 1.8, n * 0.9, white, { round: 0.5 });
    lit(0, y + n * 0.2, z + n * 0.1, n * 1.54, n * 0.9, n * 0.22);
    for (const s of sides) {
      const head: P = [s * n * 1.5, y - n * 0.5, z + n * 1.1];
      k.tube([s * n * 0.5, y - n * 0.5, z + n * 0.2], head, n * 0.07, steel, { sides: 5 });
      k.dish(head, [s * 0.5, 0.35, 0.8], n * 0.95, n * 0.26, white, shape.fresh);
      lamp(head[0] + s * n * 0.24, head[1] + n * 0.18, head[2] + n * 0.42, n * 0.07, amber);
    }
    k.truss([0, y + n * 0.9, z + n * 0.2], [0, y + n * 4.2, z + n * 0.6], n * 0.26, steel, { bays: 9 });
    k.pod(0, y + n * 4.3, z + n * 0.62, n * 0.5, n * 0.6, n * 0.5, gold, { round: 0.6 });
    lamp(0, y + n * 4.8, z + n * 0.62, n * 0.09, flame);
  };
  /** Cloths over the worst of it, tied down. */
  const sheet = (at: P, w: number, d: number, h: number) => {
    k.pod(...at, w, d, h, cloth, { round: 0.5 });
    for (const s of [-0.3, 0, 0.3]) k.box(at[0], at[1] + d * s, at[2], w * 1.02, d * 0.02 + 0.4, h * 1.02, iron);
  };

  if (hull === 'mule') {
    girder([0, -30, 0], [0, 30, 0], 6, trim, steps(9));
    for (let i = 0; i < 5; i++)
      for (const s of sides) {
        const y = -23 + i * 11.2;
        k.tube([s * 1, y - 5.4, -5], [s * 13, y - 5.4, -5], 0.45, trim, { sides: 3 });
        // Half her racks are empty when she is sold. Nobody sells a full ship.
        if (use === 'laboratory' ? i > 2 : old && r(i * 2 + s) < 0.42) continue;
        const tone = old ? [rust, bare, steel, coat][Math.floor(r(i + s * 9) * 4)] : [coat, 0xd9563c, 0x3f9f83, white][(i * 2 + (s + 1) / 2) % 4];
        k.pod(s * 8.2, y, 0, 10, 10, 12, tone, { round: 0.18 });
        if (!sketched) for (const e of [-3, 0, 3]) k.box(s * 13.3, y + e, 0, 0.3, 0.5, 10.5, iron);
      }
    k.pod(0, 36, 1, 16, 15, 14, coat, { round: 0.6 });
    lit(0, 41, 3.4, 13.6, 2.6, 3);
    k.pod(0, 33, 10, 7, 7, 6, plain, { round: 0.5 });
    lit(0, 35, 10.6, 7.2, 2.4, 1.6);
    mast(3, 30, 12, 9, 0.35);
    k.dish([-3.4, 29.5, 14], [-0.3, 0.3, 1], 2.8, 0.8, plain, trim);
    k.pod(0, -34, 0, 20, 11, 17, plain, { round: 0.35 });
    if (old) k.box(7, -34, 8.7, 5, 7, 0.5, primer);
    if (flies) {
      bell(0, -40, 0, 4.6);
      for (const s of sides) bell(s * 7.4, -40, -2, 2.7);
    } else dock(-40, 7);
    if (use === 'laboratory') {
      science(8, 8, 8);
      for (const s of sides) for (let j = 0; j < 2; j++) wing(s * (20 + j * 13.5), 16, 0, 12.5, 15);
      k.tube([-38, 16, -0.6], [38, 16, -0.6], 0.6, alloy, { sides: 5 });
    }
    if (sheeted) sheet([0, 4, 7.6], 22, 30, 5);
  } else if (hull === 'pelican') {
    k.tube([0, -46, 0], [0, 40, 0], 3, trim, { sides: steps(10) });
    const grown = use === 'greenhouse';
    for (let i = 0; i < 4; i++) {
      const y = -31 + i * 21;
      const tone = old ? [plain, cloth, coat, rust][Math.floor(r(i * 4) * 4)] : i % 2 ? white : coat;
      k.ball(0, y, 0, 11.6, grown ? (i % 2 ? white : water) : tone, old ? 0 : 0.02);
      k.lathe([0, y, 0], 'y', [[11.9, -1.6], [12.2, -1.2], [12.2, 1.2], [11.9, 1.6]], old ? iron : use === 'tanker' ? amber : gold, { steps: steps(28) });
      if (old) k.lathe([0, y, 0], 'y', [[9.5, 6.9], [11, 4]], rust, { start: r(i) * TAU, sweep: 1.2, steps: 5 });
      for (const a of [0.8, 2.34, 3.94, 5.48])
        k.pipe([[10 * Math.cos(a), y - 10.5, 10 * Math.sin(a)], [13.4 * Math.cos(a), y, 13.4 * Math.sin(a)], [10 * Math.cos(a), y + 10.5, 10 * Math.sin(a)]], 0.55, trim, { sides: 3 });
    }
    // The beak, with a pouch under it where the pumps are.
    k.lathe([0, 42, 1], 'y', [[9, -5, coat, 0], [9.5, 0], [7.6, 9], [3, 17], [0.4, 19]], coat, { steps: steps(24) });
    k.pod(0, 45, -7, 9, 14, 7, old ? rust : gold, { round: 0.8 });
    lit(0, 48, 7.8, 9, 3, 1.8);
    mast(0, 39, 10, 9, 0.4);
    k.pod(0, -47, 0, 22, 9, 15, plain, { round: 0.5 });
    if (flies) for (const s of sides) bell(s * 6.4, -52, 0, 4);
    else dock(-52, 7);
    k.pipe([[4, -40, 12], [5, -20, 14.6], [4, 0, 13.6], [5, 20, 14.6], [3, 36, 9]], 0.9, old ? bare : amber, { sides: 5 });
    if (use === 'tanker')
      for (const s of sides) {
        k.truss([s * 4, -8, 10], [s * 27, 2, 17], 2.4, amber, { bays: 7 });
        k.pipe([[s * 5, -9, 9], [s * 16, -6, 9], [s * 27, 2, 15]], 0.7, soot, { sides: 5 });
        k.lathe([s * 27, 2, 17], [0, 1, 0], [[1, 0, steel, 0], [1.6, 2], [3.6, 6, white, 0], [3, 6, flame, 1], [0.8, 2]], steel, { steps: steps(14) });
      }
    if (grown) garden(-41, 42, 12.8, 2.5, 7);
    if (sheeted) for (const y of [-20, 22]) sheet([0, y, 9.5], 18, 18, 9);
  } else if (hull === 'starling') {
    barrel([0, 2, 0], 10.4, 92, coat, { head: 1.7, lit: true });
    for (const s of sides)
      for (const z of [-2.6, 1, 4.6]) k.box(s * (10.5 - Math.abs(z) * 0.14), -2, z, 0.5, 62, 1.5, sheeted ? dark : old ? 0xc28b4c : warm, 0, sheeted ? 0 : old ? 0.3 : 1.15);
    k.lathe([0, 0, 0], 'y', [[10.6, 22], [10.8, 23], [10.8, 26], [10.5, 27]], old ? cream : gold, { steps: steps(30) });
    if (old) patches([0, 0, 0], 10.4, 76, 5);
    // The promenade: a long gallery on her back, under what used to be glass.
    k.pod(0, 5, 10.6, 9, 46, 5, old ? cream : white, { round: 0.7 });
    for (let i = 0; i < 6; i++) lit(0, -13 + i * 7, 12.5, 7.4, 4.4, 1.5, old && r(i) > 0.5 ? dark : use ? flame : warm);
    for (const s of sides) {
      k.quad([s * 9, -38, 0], [s * 9, -12, 0], [s * 26, -36, -2], [s * 26, -47, -2], coat);
      k.quad([s * 9, -38, -1.2], [s * 9, -12, -1.2], [s * 26, -36, -2.8], [s * 26, -47, -2.8], iron);
      if (flies) {
        k.capsule([s * 26, -41, -2.4], 'y', 3.1, 20, plain, { head: 0.9, steps: steps(16) });
        bell(s * 26, -50, -2.4, 2.9);
      } else lamp(s * 26, -41, -2.4, 1.2, amber);
      lamp(s * 26.4, -33, -2.4, 0.8, s > 0 ? green : red);
    }
    k.quad([0, -44, 10], [0, -22, 10], [0, -38, 24], [0, -47, 24], old ? rust : gold);
    if (flies) bell(0, -45, 0, 5);
    else dock(-46, 7.5);
    if (use === 'liner') {
      k.ball(0, 35, 8, 7.4, flame, 0.5);
      k.hoop(0.1, 0, 0.1, white);
      for (let i = 0; i < 12; i++) lamp(0, -18 + i * 4, 13.8, 0.45, warm);
    }
    if (use === 'laboratory') {
      science(12, 13.5, 8.5);
      for (const s of sides) for (let j = 0; j < 3; j++) wing(s * 20, -4 + j * 13, 0, 17, 11.5);
    }
    if (sheeted) sheet([0, 6, 9.8], 14, 50, 8);
  } else if (hull === 'ox') {
    const bays = 6;
    const open = use === 'drydock';
    for (const s of sides) {
      k.pod(s * 25.5, 0, 0, 7, 152, 36, coat, { round: 0.3 });
      k.box(s * 25.5, 0, 19, 8, 150, 2.4, plain);
      for (let i = 0; i <= bays; i++) k.box(s * 29.6, -72 + i * 24, 0, 2, 3, 37, trim);
      if (old) for (let i = 0; i < 4 + 7 * wear; i++) k.box(s * 29.2, -64 + r(i + s * 3) * 128, -11 + r(i * 2 + s) * 22, 0.7, 7 + 14 * r(i * 3), 5 + 9 * r(i * 4), [rust, bare, primer, steel][i % 4]);
      // Her horns: two cranes that once emptied the holds.
      if (!open) {
        girder([s * 22, 74, 18], [s * 27, 98, 38], 4, old ? gold : amber, 6);
        girder([s * 27, 98, 38], [s * 10, 112, 30], 3, old ? gold : amber, 5);
        k.tube([s * 10, 112, 30], [s * 10, 112, 18], 0.4, dark, { sides: 3 });
        k.ball(s * 10, 112, 16, 2.4, iron);
      }
    }
    k.box(0, 0, -19, 52, 152, 3, iron);
    if (!open) {
      for (let i = 0; i <= bays; i++) k.box(0, -72 + i * 24, -1, 46, 2.4, 36, trim);
      for (let i = 0; i < bays; i++) {
        const y = -60 + i * 24;
        if (use === 'freighter') {
          // Boxes in the holds now, three across and two deep.
          for (const x of [-15, 0, 15]) for (const e of [-5.4, 5.4]) k.pod(x, y + e, 6 + 4 * ((i + x / 15 + 3) % 2), 13.6, 10, 26, [coat, white, 0x3f9f83, 0xe2b23f, 0x8a939c][Math.abs(i * 2 + x / 15 + (e > 0 ? 3 : 1)) % 5], { round: 0.12 });
        } else if (use === 'greenhouse') continue;
        else if (r(i * 6) < 0.55) {
          k.lathe([0, y, -6], [0, 0, 1], [[21, 0], [12, 8], [3, 13], [0, 13.4]], [0x5d5046, 0x6b4a3a, 0x4b4f55][i % 3], { steps: 9, crease: 4 });
        } else k.box(0, y, -13, 42, 20, 2, rust);
      }
      if (use === 'greenhouse') garden(-72, 72, 24, 8, 8);
    } else {
      // Both ends are off, and the frames that hold a smaller ship run the whole way through.
      for (let i = 0; i < 7; i++) {
        const y = -72 + i * 24;
        k.pipe([[-29, y, -18], [-31, y, 14], [-20, y, 34], [20, y, 34], [31, y, 14], [29, y, -18]], 2, i % 2 ? amber : white, { sides: 4 });
        for (const s of sides) {
          k.box(s * 17, y, 31, 9, 2.4, 1.6, warm, 0, 1.7);
          if (i % 2) k.tube([s * 21, y, 15], [s * 9.5, y, 15], 1.3, amber, { sides: 5 });
        }
      }
      k.truss([-20, -72, 35], [-20, 72, 35], 3, steel, { bays: 20 });
      k.truss([20, -72, 35], [20, 72, 35], 3, steel, { bays: 20 });
      barrel([0, 2, 15], 9.4, 92, white, { head: 1.1, lit: true });
      k.lathe([0, 4, 15], 'y', [[9.7, -3], [9.7, 3]], shape.fresh, { steps: steps(20) });
      for (const s of sides) bell(s * 4.6, -44, 15, 3.4);
      k.box(0, 16, 33, 44, 8, 4, amber);
      for (const s of sides) k.ball(s * 29, 78, 22, 1.6, s > 0 ? green : red, 2);
    }
    if (!open) {
      k.pod(0, 84, 4, 42, 18, 30, coat, { round: 0.45 });
      k.pod(0, 82, 23, 26, 12, 9, plain, { round: 0.5 });
      lit(0, 85, 24, 26.4, 7, 2.6);
      mast(9, 80, 27, 14, 0.6);
    }
    if (!open) {
      k.pod(0, -84, 0, 50, 17, 38, plain, { round: 0.4 });
      if (flies) for (const x of [-15, 15]) for (const z of [-9, 9]) bell(x, -93, z, 6.6);
      else dock(-92, 13);
    } else
      for (const s of sides) {
        k.pod(s * 25, -84, 0, 11, 16, 30, white, { round: 0.5 });
        lit(s * 25, -84, 9, 11.4, 9, 3);
      }
    if (sheeted) for (const y of [-38, 6, 46]) sheet([0, y, 20], 48, 36, 9);
  } else {
    const [nave, towers] = [30, 6];
    barrel([0, -4, 0], nave, 318, coat, { head: 1.1, lit: true });
    if (old) patches([0, -4, 0], nave, 260, 11);
    const ringed = use === 'habitat';
    for (let i = 0; i < 7; i++) {
      const y = -128 + i * 41;
      k.collar([0, y, 0], 'y', nave, 3.4, 2.4, i % 2 ? plain : trim);
      if (use === 'drydock' && i > 1 && i < 6) continue;
      // Buttresses that fly from the nave to an outer row of tanks.
      for (let j = 0; j < towers; j++) {
        const a = (TAU * (j + 0.5)) / towers;
        const at = (n: number, d: number): P => [n * Math.cos(a), y + d, n * Math.sin(a)];
        k.pipe([at(nave, 13), at(nave + 11, 10), at(nave + 18, 0)], 1.5, plain, { sides: 4 });
        k.tube(at(nave, 0), at(nave + 18, 0), 1.2, trim, { sides: 4 });
      }
    }
    for (let j = 0; j < towers; j++) {
      const a = (TAU * (j + 0.5)) / towers,
        x = (nave + 21) * Math.cos(a),
        z = (nave + 21) * Math.sin(a);
      if (use !== 'drydock') {
        k.capsule([x, -6, z], 'y', 5.4, 262, old ? [bare, cream, steel][Math.floor(r(j) * 3)] : j % 2 ? white : gold, { head: 1.6, steps: steps(14) });
        lamp(x, 128, z, 1.9, j % 2 ? red : amber);
      }
      // Spires round the bow.
      k.lathe([x * 0.62, 138, z * 0.62], 'y', [[5, 0, plain, 0], [4.4, 24], [0.6, 62]], plain, { steps: 8 });
      lamp(x * 0.62, 201, z * 0.62, 1.4, warm);
    }
    // The great window in the bow, and the lantern over it.
    k.lathe([0, 150, 0], 'y', [[22, 0, trim, 0], [22, 9], [17, 11, sheeted ? dark : use ? 0xffc76a : 0xb07b3c, sheeted ? 0 : use ? 1 : 0.34], [5, 15, plain, 0], [4, 34], [1, 64]], trim, { steps: steps(24) });
    for (let i = 0; i < 12; i++) {
      const a = (TAU * i) / 12;
      k.tube([5 * Math.cos(a), 165.4, 5 * Math.sin(a)], [18 * Math.cos(a), 161, 18 * Math.sin(a)], 0.8, trim, { sides: 3 });
    }
    k.lathe([0, -168, 0], 'y', [[18, -18, plain, 0], [26, -6], [30, 8]], plain, { steps: steps(24) });
    if (flies) {
      for (let i = 0; i < 6; i++) bell(22 * Math.cos((TAU * i) / 6), -182, 22 * Math.sin((TAU * i) / 6), 8.4);
      bell(0, -184, 0, 11);
    } else dock(-186, 19);
    if (ringed) {
      for (const [y, n] of [[-62, 92], [36, 104]]) {
        const wheel = Array.from({ length: 15 }, (_, i) => [n + 11 * Math.cos((TAU * i) / 14), 13 * Math.sin((TAU * i) / 14)]);
        for (let s = 0; s < 12; s++)
          k.lathe([0, y, 0], 'y', wheel, s % 3 ? white : coat, { start: (TAU * s) / 12, sweep: TAU / 12, steps: steps(9), crease: 4, ...(s % 3 && { glow: -1, cells: { u: 4.4, v: 4.2 } }) });
        k.hoop(n - 11.4, y, 2.6, lime, 0.5, 5);
        for (let s = 0; s < 6; s++) {
          const a = (TAU * s) / 6;
          k.tube([30 * Math.cos(a), y, 30 * Math.sin(a)], [(n - 10) * Math.cos(a), y, (n - 10) * Math.sin(a)], 4, s % 2 ? alloy : white, { sides: 8 });
        }
      }
      for (const a of [0.5, 1.57, 2.64]) k.ball(29 * Math.cos(a), 92, 29 * Math.sin(a), 12, leaf, 0.42);
    }
    if (use === 'greenhouse') garden(-132, 128, 46, 12, 9);
    if (use === 'drydock') {
      // The middle of the nave is cut away on one side, with cradles along it.
      for (let i = 0; i < 5; i++) {
        const y = -70 + i * 36;
        k.pipe([[-30, y, 8], [-66, y, 26], [-66, y, 88], [66, y, 88], [66, y, 26], [30, y, 8]], 3.2, i % 2 ? amber : white, { sides: 4 });
        for (const s of sides) k.box(s * 40, y, 84, 18, 4, 2.4, warm, 0, 1.7);
      }
      for (const s of sides) k.truss([s * 66, -74, 88], [s * 66, 78, 88], 6, steel, { bays: 18 });
      barrel([0, 2, 56], 12, 118, white, { head: 1.3, lit: true });
      k.lathe([0, 10, 56], 'y', [[12.4, -5], [12.4, 5]], 0xd9563c, { steps: steps(22) });
      for (const s of sides) bell(s * 6, -58, 56, 4.4);
    }
    if (old && !sheeted) for (const s of sides) k.quad([s * 52, -120, 0], [s * 52, -70, 0], [s * 96, -74, 0], [s * 96, -112, 0], iron);
    if (!old && use !== 'greenhouse' && !ringed) for (const s of sides) for (let j = 0; j < 3; j++) wing(s * 74, -118 + j * 23, -14, 40, 20);
    if (sheeted) for (const y of [-92, -10, 72]) sheet([0, y, 20], 76, 62, 44);
  }
}

/** Draw something from its own middle, then set it down: so large, turned so, over there. */
export function setDown(k: StationKit, at: P, size: number, turn: { x?: number; y?: number; z?: number }, draw: () => void, detail = 1) {
  const from = k.count,
    full = k.detail;
  // A ship in a row of fifty needs less of everything.
  k.detail = full * detail;
  draw();
  k.detail = full;
  const { x: rx = 0, y: ry = 0, z: rz = 0 } = turn;
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
  k.warp(from, k.count, (x, y, z) => {
    // Roll about her keel first, then pitch, then swing.
    const [x1, z1] = [x * cy + z * sy, z * cy - x * sy];
    const [y2, z2] = [y * cx - z1 * sx, y * sx + z1 * cx];
    return [at[0] + size * (x1 * cz - y2 * sz), at[1] + size * (x1 * sz + y2 * cz), at[2] + size * z2];
  });
}

export function oldHullGeometry(hull: HullId, look: HullLook = {}, detail = 1) {
  const k = new StationKit(detail);
  oldHull(k, hull, look);
  return k.geometry();
}
