import { TAU } from '../lib/astro/constants';
import type { UseId } from '../lib/uncharted/old-hulls';
import type { Fit } from '../lib/uncharted/refits';
import type { Gear, Motion } from './hull-gear';
import type { P, StationKit } from './station-kit';

// What every old ship is drawn with: paints, bells, lamps, a garden under glass
// and the patches on a worn plate. The ships themselves are in old-hulls.ts and
// company-hulls.ts.

export const paints = {
  white: 0xe9edf2,
  cream: 0xdccfae,
  alloy: 0xbfc8d2,
  steel: 0x66727f,
  iron: 0x3c444e,
  dark: 0x1f262f,
  soot: 0x0e1216,
  rust: 0x8f5236,
  bare: 0xb08a66,
  primer: 0xa4553d,
  cloth: 0xb9b4a4,
  gold: 0xe2a93f,
  amber: 0xff9a3c,
  warm: 0xffcb8c,
  red: 0xff4f43,
  green: 0x66e69a,
  leaf: 0x2c9a5e,
  lime: 0x86cf58,
  water: 0x3f8fae,
  flame: 0x8fe4ff,
};
const { white, alloy, steel, iron, dark, soot, rust, bare, primer, cloth, gold, amber, warm, red, green, leaf, lime, flame } = paints;
export const cells = [0x29508e, 0x244481];
export const sides = [-1, 1];
const noise = (n: number) => {
  const x = Math.sin(n * 91.7 + 4.3) * 43758.5453;
  return x - Math.floor(x);
};

export interface HullLook {
  /** What she was made into. Without it she is as she was found. */
  use?: UseId;
  /** What a ship of ours was refitted with. */
  fit?: Fit;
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
export interface Shape {
  /** Half the beam and half the depth amidships, and where the stern and the bow end. */
  w: number;
  h: number;
  stern: number;
  bow: number;
  paint: number;
  /** Her own colours after the works. */
  fresh: number;
}
/** The tools, set for one ship: her paint, her wear, and how finely she is drawn. */
export function hullTools(k: StationKit, shape: Shape, look: HullLook) {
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
  // The small things are for a ship that is looked at by herself.
  const near = !sketched && !sheeted && fine > 0.85;
  const girder = (a: P, b: P, size: number, tone: number, bays: number) =>
    sketched ? k.tube(a, b, size * 0.34, tone, { sides: 4 }) : k.truss(a, b, size, tone, { bays });

  const gears: Gear[] = [];
  /** Something that moves, or glows while she is hot. It is drawn at rest. */
  const gear = (motion: Motion, draw: () => void) => {
    const from = k.count;
    draw();
    gears.push({ ...motion, from, to: k.count });
  };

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
    // The wall inside is dark at the lip, blue farther in, and white where the fire stands.
    const inside = sheeted ? [[n * 0.93, n * 1.8, cloth, 0], [0, n * 1.9]]
      : use ? [[n * 0.93, n * 1.8, iron, 0.1], [n * 0.8, n * 1.3, 0x3f8fb8, 0.45], [n * 0.62, n * 0.9, flame, 0.9], [n * 0.34, n * 0.55, white, 1.9], [0, n * 0.45]]
      : [[n * 0.93, n * 1.8, soot, 0], [n * 0.55, n * 0.8], [0, n * 0.4]];
    k.lathe([x, y, z], [0, -1, 0], [
      [n * 0.5, -n * 0.5, trim, 0], [n * 0.5, 0], [n * 0.36, n * 0.25, old ? rust : steel, 0], [n * 0.66, n * 0.8], [n, n * 1.8],
    ], steel, { steps: steps(18) });
    gear({ how: 'heat' }, () => k.lathe([x, y, z], [0, -1, 0], [[n, n * 1.8, steel, 0], ...inside], steel, { steps: steps(18) }));
    // Hoops that hold the cooling pipes, and a lip that has seen some heat.
    if (near)
      for (const [reach, far, wide, tone] of [[0.6, 0.66, 0.05, old ? iron : alloy], [0.82, 1.2, 0.05, old ? iron : alloy], [1.01, 1.74, 0.06, old ? rust : bare]])
        k.lathe([x, y, z], [0, -1, 0], [[n * reach, n * (far - wide)], [n * (reach + 0.07), n * far], [n * (reach + 0.05), n * (far + wide)]], tone, { steps: steps(16) });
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
    // The bar of her radar goes round halfway up.
    if (near)
      gear({ how: 'spin', at: [x, y, z], axle: [0, 0, 1], pace: 1.5, phase: r(x + y) }, () => {
        k.box(x, y, z + tall * 0.56, tall * 0.5, thick * 2.2, thick * 2.6, old ? bare : white);
        k.box(x, y, z + tall * 0.56 - thick * 1.9, thick * 3, thick * 3, thick * 1.4, iron);
      });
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
  return { use, old, flies, sheeted, sketched, near, wear, coat, plain, trim, r, steps, girder, barrel, patches, lamp, lit, bell, dock, mast, wing, garden, science, sheet, gear, gears };
}
export type HullTools = ReturnType<typeof hullTools>;
