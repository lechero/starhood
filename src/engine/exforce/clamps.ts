import type { Vec3 } from '../../lib/astro/kepler';
import { collarMetres, type Clamp } from './docking';
import { HullBuilder } from './parts';

// The clamp that closes on a docking collar. It is drawn in metres about the
// middle of its own face: +Z towards the guest, +X ahead. So a clamp is the same
// size on every carrier, as the collar is on every ship. The maker of a carrier
// picks the paint, and may draw jaws of its own.
export type Metric = (x: number, y: number, z: number) => Vec3;
export type Draw = (b: HullBuilder, m: Metric) => void;

const tau = 2 * Math.PI;
const inMetres = (metres: number, draw: Draw) => () => {
  const b = new HullBuilder(),
    f = 400 / metres;
  draw(b, (x, y, z) => [x * f, y * f, z * f]);
  return b.geometry();
};

// A turned part that stands on the axis of the clamp: rows of height and radius,
// each with a paint of its own from there on.
export function post(b: HullBuilder, m: Metric, rows: number[][], paint: number, { n = 20, glow = 0, x = 0, y = 0 } = {}) {
  b.shell(
    rows.map(([z, r]) => Array.from({ length: n }, (_, i) => m(x + r * Math.cos((i * tau) / n), y + r * Math.sin((i * tau) / n), z))),
    (j) => rows.slice(0, j + 1).findLast((row) => row.length > 2)?.[2] ?? paint,
    { glow },
  );
}
// A block with a plan of its own at each height: rows of height, near and far
// edge along X, and half width.
export function wedge(b: HullBuilder, m: Metric, rows: [z: number, x0: number, x1: number, half: number][], paint: number, top = paint, glow = 0) {
  const loops = rows.map(([z, x0, x1, w]) => [m(x0, -w, z), m(x1, -w, z), m(x1, w, z), m(x0, w, z)]);
  for (let j = 1; j < loops.length; j++)
    for (let i = 0; i < 4; i++) {
      const k = (i + 1) % 4;
      b.quad(loops[j - 1][i], loops[j - 1][k], loops[j][k], loops[j][i], paint);
    }
  const [low, high] = [loops[0], loops.at(-1)!];
  b.quad(low[0], low[3], low[2], low[1], paint);
  b.quad(high[0], high[1], high[2], high[3], top, glow);
}

export type Style = {
  // How far the telescope runs out, in metres, and in how many stages.
  reach: number;
  stages?: number;
  // Radius of the widest and the slimmest stage.
  mast?: [number, number];
  jaws?: number;
  open?: number;
  paint: number;
  metal: number;
  dark: number;
  // The ring of light round the seal, and the lamps that show the way in.
  lit: number;
  lamp?: number;
  jaw?: Draw;
};
// How deep the socket must be that swallows the telescope.
export const socket = ({ reach, stages = 4 }: Pick<Style, 'reach' | 'stages'>) => reach / stages + 9;

export function clampFor(metres: number, style: Style): Clamp {
  const { stages = 4, jaws = 4, paint, metal, dark, lit, lamp = 0xffe9c4, open = 0.75 } = style;
  const [wide, slim] = style.mast ?? [13, 8.6],
    deep = socket(style),
    r = collarMetres;
  // The last stage carries the head, the others end in a guide ring.
  const stage = (i: number): Draw => (b, m) => {
    const q = wide + ((slim - wide) * (i + 1)) / stages,
      top = i === stages - 1 ? -7 : -8.5 + (stages - i) * 0.2;
    post(b, m, [[top - deep, q], [top - 2.6, q, i % 2 ? paint : metal], [top - 2.6, q + 0.9, dark], [top, q + 0.9], [top, q - 0.6], [top - 0.4, 0]], i % 2 ? metal : paint);
    // Keys down the sides stop the stages from turning in each other.
    for (let k = 0; k < 3; k++) {
      const a = ((k + 0.5) * tau) / 3,
        [c, s] = [Math.cos(a), Math.sin(a)];
      const key = (z: number, out: number, w: number) => m(c * (q + out) - s * w, s * (q + out) + c * w, z);
      for (const [w0, w1] of [[-0.9, 0.9]]) b.quad(key(top - deep, 0.35, w0), key(top - deep, 0.35, w1), key(top - 3, 0.35, w1), key(top - 3, 0.35, w0), dark);
    }
  };
  const head: Draw = (b, m) => {
    post(b, m, [[-9, slim * 0.8], [-8.4, r * 1.2], [-6, r * 1.5, paint], [-2.4, r * 1.56], [-1.4, r * 1.44, metal], [-1.1, r * 1.12], [-0.05, r * 1.06, dark], [-0.05, r * 0.92]], metal, { n: 28 });
    // The seal, the ring of light and the hatch behind it.
    post(b, m, [[-0.05, r * 0.92], [-0.9, r * 0.86]], lit, { n: 28, glow: 1.6 });
    post(b, m, [[-0.9, r * 0.86], [-1, r * 0.6, metal], [-0.4, r * 0.55], [-0.4, r * 0.3, dark], [-1.2, r * 0.26], [-1.3, 0]], dark, { n: 20 });
    // Four latches inside the ring, and four lamps for the pilot outside it.
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4,
        [c, s] = [Math.cos(a), Math.sin(a)];
      post(b, m, [[-1, 0.9], [0.5, 0.7], [0.9, 0.2]], metal, { n: 6, x: c * r * 0.72, y: s * r * 0.72 });
      post(b, m, [[-3, 1.3], [-1.6, 1.3], [-1.6, 0]], lamp, { n: 8, glow: 2, x: c * r * 1.72, y: s * r * 1.72 });
      post(b, m, [[-5, 1.7], [-2.6, 1.7], [-2.6, 1.3]], dark, { n: 8, x: c * r * 1.72, y: s * r * 1.72 });
    }
  };
  // A knuckle on its pin, a finger, and a pad that lies on the rim of the collar.
  const jaw: Draw = (b, m) => {
    wedge(b, m, [[-7.4, r * 1.18, r * 1.86, 3.1], [-3, r * 1.12, r * 1.92, 3.1], [-0.6, r * 1.08, r * 1.6, 2.6], [1.1, r * 1.05, r * 1.34, 2]], metal, paint);
    wedge(b, m, [[-6.6, r * 1.84, r * 2.02, 1.7], [-3.4, r * 1.9, r * 2.08, 1.7]], dark);
    for (const side of [-1, 1]) {
      const pin = (a: number, q: number, y: number) => m(r * 1.52 + q * Math.cos(a), side * y, -5 + q * Math.sin(a));
      const rim = (q: number, y: number) => Array.from({ length: 10 }, (_, i) => pin((i * tau) / 10, q, y));
      b.shell([rim(1.8, 3), rim(1.8, 3.9), rim(1.2, 4.2), rim(0.01, 4.2)], dark);
    }
    b.quad(m(r * 1.06, -1.7, 1.16), m(r * 1.3, -1.7, 1.16), m(r * 1.3, 1.7, 1.16), m(r * 1.06, 1.7, 1.16), lit, 1.2);
  };
  return {
    stages: Array.from({ length: stages }, (_, i) => inMetres(metres, stage(i))),
    head: inMetres(metres, head),
    jaw: inMetres(metres, style.jaw ?? jaw),
    jaws,
    hinge: [(r * 1.52 * 400) / metres, (-5 * 400) / metres],
    open,
  };
}
