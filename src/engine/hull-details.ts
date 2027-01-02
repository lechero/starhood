import { TAU } from '../lib/astro/constants';
import type { HullId } from '../lib/uncharted/old-hulls';
import { bend } from './company-hulls';
import { paints, sides, type HullTools } from './hull-tools';
import type { P, StationKit } from './station-kit';

// What is on a ship when you come close: hatches, ports, rails, tank gauges,
// windows somebody looks out of, and radiators that glow while she is hot. None
// of it changes her outline, and a ship in a row of fifty goes without.
// In metres, bow along +Y and deck along +Z, like the hulls themselves.

const { white, cream, alloy, steel, iron, dark, rust, bare, cloth, gold, amber, warm, red, green, lime, flame } = paints;
const plus = (a: P, b: P, n = 1): P => [a[0] + b[0] * n, a[1] + b[1] * n, a[2] + b[2] * n];

/** The small things every ship has, in the state this one is in. */
function fittings(k: StationKit, t: HullTools) {
  const { old, trim, r, steps, gear } = t;
  const frame = old ? iron : steel, level = (n: number) => (old ? n * 0.3 : n);
  return {
    /** A round hatch with a wheel on it, in a wall that faces `out`. */
    hatch(at: P, out: P, n: number, tone: number = old ? bare : white) {
      k.lathe(at, out, [[n * 1.28, -0.1, frame, 0], [n * 1.28, n * 0.16], [n, n * 0.2, tone, 0], [n * 0.9, n * 0.3], [0, n * 0.34]], tone, { steps: steps(12) });
      k.lathe(at, out, [[n * 0.4, n * 0.36], [n * 0.52, n * 0.44], [n * 0.4, n * 0.52]], old ? rust : amber, { steps: steps(7) });
    },
    /** A lamp of no more than a box: for a row of many. */
    dot(at: P, n: number, tone: number, glow = 1.8) { k.box(...at, n, n, n, tone, 0, level(glow)); },
    /** Lit ports from one end to the other, with some where everybody is asleep. */
    ports(from: P, to: P, n: number, size: P, tone = warm) {
      for (let i = 0; i < n; i++) {
        const f = n > 1 ? i / (n - 1) : 0.5, off = r(from[1] * 3.1 + from[0] + i * 7) < (old ? 0.6 : 0.22);
        k.box(from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f, from[2] + (to[2] - from[2]) * f, ...size, off ? dark : tone, 0, off ? 0 : level(1.3));
      }
    },
    /** A radiator: a dark plate, and pipes across it that glow while she is hot. `u` runs along a pipe to its end, `v` from the middle to the last one. */
    fins(at: P, u: P, v: P, out: P, n: number, thick = 0.22) {
      const lift = (n: number) => plus(at, out, n), corner = (a: number, b: number, n: number) => plus(plus(lift(n), u, a), v, b);
      for (const n of [0.12, -0.12]) k.quad(corner(-1, -1, n), corner(1, -1, n), corner(1, 1, n), corner(-1, 1, n), old ? iron : 0x2b3440);
      for (const s of sides) k.tube(corner(s, -1, 0.1), corner(s, 1, 0.1), thick * 1.5, trim, { sides: 4 });
      gear({ how: 'heat' }, () => {
        for (let i = 0; i < n; i++) { const f = -0.86 + (1.72 * i) / (n - 1); k.tube(corner(-0.97, f, 0.3), corner(0.97, f, 0.3), thick, old ? rust : amber, { sides: 4, glow: level(0.5) }); }
      });
    },
    /** A rail to hold on to, with posts that stand along `up`. */
    rail(path: P[], up: P, tall: number, every: number, tone: number = old ? iron : alloy) {
      k.pipe(path.map((p) => plus(p, up, tall)), 0.11, tone, { sides: 3 });
      for (let i = 1; i < path.length; i++) {
        const [a, b] = [path[i - 1], path[i]], long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(long / every));
        for (let j = 0; j < n; j++) { const p = plus(a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], j / n); k.tube(p, plus(p, up, tall), 0.1, tone, { sides: 3 }); }
      }
    },
    /** Four small jets on a block, for turning her round. */
    jets(at: P, out: P, n: number) {
      k.box(...at, n * 1.5, n * 1.5, n * 1.5, old ? bare : white);
      for (const turn of [[0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as P[]) {
        const way: P = [turn[0] + out[0] * 0.4, turn[1] + out[1] * 0.4, turn[2] + out[2] * 0.4];
        k.lathe(plus(at, out, n * 0.35), way, [[n * 0.2, n * 0.5, steel, 0], [n * 0.52, n * 1.5], [n * 0.4, n * 1.5, dark, 0], [0.01, n * 0.9]], steel, { steps: steps(7) });
      }
    },
    /** How full a tank is: a slit of glass with a light behind what is in it. */
    gauge(at: P, tall: number, full: number, along: 'y' | 'z' = 'z') {
      const box = (from: number, to: number, wide: number, tone: number, glow: number) => {
        const mid = (from + to) / 2, long = to - from;
        if (along === 'z') k.box(at[0], at[1], at[2] + mid, wide, wide, long, tone, 0, glow);
        else k.box(at[0], at[1] + mid, at[2], wide, long, wide, tone, 0, glow);
      };
      box(-tall / 2 - 0.3, tall / 2 + 0.3, 0.7, frame, 0);
      box(-tall / 2, -tall / 2 + tall * full, 1, old ? rust : lime, level(1.1));
    },
    /** Yellow and black, where something may run you over. */
    hazard(from: P, to: P, n: number, size: P) {
      for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; k.box(from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f, from[2] + (to[2] - from[2]) * f, ...size, i % 2 ? dark : old ? bare : amber); }
    },
    /** A cart with a lamp on it, looking for loose bolts along a rail. */
    crawler(at: P, along: P, by: number, n: number, phase: number) {
      if (old) return;
      gear({ how: 'slide', axle: along, by, pace: 2.2 / by, phase }, () => {
        k.pod(...at, n, n * 1.5, n * 0.7, amber, { round: 0.5 });
        k.ball(at[0], at[1] + n * 0.7, at[2] + n * 0.34, n * 0.2, white, 2);
        k.ball(at[0], at[1] - n * 0.7, at[2] + n * 0.34, n * 0.14, red, 2);
      });
    },
    /** A lamp that shows the way, and the cone it stands in. */
    headlight(at: P, n: number) {
      k.lathe(at, 'y', [[n * 1.3, -n * 0.8, frame, 0], [n * 1.3, 0], [n, 0.06, old ? warm : 0xf4fbff, level(1.9)], [0, 0.1]], steel, { steps: steps(12) });
    },
  };
}
type Fittings = ReturnType<typeof fittings>;
type Draw = (k: StationKit, t: HullTools, f: Fittings) => void;

const mule: Draw = (k, t, f) => {
  const { old, use, lit } = t;
  // A face at last: three panes to look out of, two lamps, and the hole a tug pulls her by.
  for (const x of [-4, 0, 4]) lit(x, 43.55, 3.2, 3.4, 0.5, 3, flame);
  k.box(0, 43.6, 5.2, 12.4, 0.7, 0.5, old ? iron : white);
  for (const s of sides) {
    f.headlight([s * 4.4, 43.4, -3.2], 0.9);
    f.ports([s * 8.05, 31, 1.6], [s * 8.05, 40, 1.6], 4, [0.4, 1.3, 1.3]);
    f.jets([s * 8.3, 33, -3.8], [s, 0, 0], 0.8);
    f.jets([s * 10.3, -31, 5.6], [s, 0, 0], 0.8);
    f.hatch([s * 10, -35, -1], [s, 0, 0], 1.7);
    k.box(s * 8.1, 36.4, -1.6, 0.4, 9, 0.7, old ? rust : white);
    f.fins([s * 5, -34, 8.9], [4, 0, 0], [0, 4, 0], [0, 0, 1], 6);
  }
  k.pipe([[-1.4, 43.6, -4.6], [-1, 45, -5.2], [1, 45, -5.2], [1.4, 43.6, -4.6]], 0.34, old ? rust : amber, { sides: 5 });
  f.hatch([0, 38.6, 7.9], [0, 0, 1], 1.5);
  // The walk between the boxes, with a light every few steps and somebody's cart on it.
  k.box(0, 0, 3.9, 2.6, 56, 0.25, old ? iron : steel);
  for (let i = 0; i < 6; i++) lit(i % 2 ? 1.5 : -1.5, -26 + i * 10.4, 4.2, 0.4, 1.3, 0.3);
  if (use !== 'laboratory') f.crawler([0, 0, 4.6], [0, 1, 0], 24, 1.7, 0.2);
};

const pelican: Draw = (k, t, f) => {
  const { old, use, r, lit } = t;
  // Eyes on both sides of the beak, and a seam where the pouch opens.
  for (const s of sides) {
    k.lathe([s * 7.1, 49, 3.4], [s, 0.42, 0.3], [[1.9, -0.6, old ? rust : gold, 0], [1.9, 0.35], [1.45, 0.4, flame, old ? 0.3 : 1.2], [0.7, 0.65, dark, 0], [0, 0.7]], gold, { steps: t.steps(14) });
    f.jets([s * 11.3, -45, 4], [s, 0, 0], 0.8);
    f.fins([s * 11.3, -47.5, -2], [0, 3.4, 0], [0, 0, 4], [s, 0, 0], 6);
    if (use !== 'greenhouse') for (let i = 0; i < 4; i++) f.gauge([s * 11.9, -31 + i * 21, 0], 11, use ? 0.25 + 0.7 * r(i * 5 + s) : 0.1);
    k.pipe([[s * 2.4, 41, -9.6], [s * 3.4, 48, -9.8], [s * 1.6, 54.6, -5]], 0.3, old ? iron : amber, { sides: 4 });
  }
  f.headlight([0, 52.4, -8.2], 1);
  // A manhole on every tank, and a walk over them with a rail for the one who has to look in.
  for (let i = 0; i < 4; i++) if (use !== 'greenhouse') f.hatch([-4.6, -31 + i * 21, 10.7], [-0.4, 0, 0.92], 1.5, old ? bare : cream);
  if (use !== 'greenhouse') for (let i = 0; i < 3; i++) {
    const y = -20.5 + i * 21;
    k.box(-1.6, y, 11.3, 2, 12, 0.24, old ? iron : steel);
    f.rail([[-2.6, y - 6, 11.4], [-2.6, y + 6, 11.4]], [0, 0, 1], 1.5, 3);
  }
  lit(0, -47, 7.7, 9, 1.6, 0.4);
};

const starling: Draw = (k, t, f) => {
  const { old, use, lamp, lit, coat, gear } = t;
  // The bridge looks out of her forehead, in one band of glass with a brow over it.
  const nose = (y: number) => 10.4 * Math.sqrt(Math.max(0, 1 - ((y - 30.3) / 17.7) ** 2));
  if (use !== 'liner') {
    k.lathe([0, 0, 0], 'y', [[nose(39) + 0.22, 39], [nose(41) + 0.24, 41], [nose(42.6) + 0.2, 42.6]], flame, { start: TAU * 0.06, sweep: TAU * 0.38, steps: t.steps(16), glow: old ? 0.25 : 1.1 });
    k.lathe([0, 0, 0], 'y', [[nose(38.4) + 0.5, 38.4], [nose(39) + 0.5, 39]], old ? cream : gold, { start: TAU * 0.05, sweep: TAU * 0.4, steps: t.steps(16) });
  }
  for (const y of [30, -26.4]) k.lathe([0, y, 0], 'y', [[10.5, -0.5], [10.9, 0], [10.5, 0.5]], old ? iron : gold, { steps: t.steps(26) });
  f.headlight([0, 46, -4.6], 0.9);
  for (const s of sides) {
    // Boats, in case. They have been out twice, both times for a party.
    for (let i = 0; i < 4; i++) {
      if (old && i === 2) continue;
      const y = -22 + i * 9;
      k.capsule([s * 8.9, y, -6.9], 'y', 1.25, 6.4, old ? rust : amber, { head: 0.9, steps: t.steps(9) });
      lamp(s * 9.9, y + 2, -6.6, 0.2, white);
    }
    f.hatch([s * 9.7, 26, -3.4], [s, 0, -0.34], 1.6);
    f.hatch([s * 9.7, -30, -3.4], [s, 0, -0.34], 1.3);
    for (const [y, tone] of [[-36, old ? iron : gold], [-44, old ? rust : white]] as const) k.lathe([s * 26, y, -2.4], 'y', [[3.14, -0.7], [3.3, 0], [3.14, 0.7]], tone, { steps: t.steps(16) });
    f.fins([s * 17.4, -36, -0.55], [0, 7, -0.1], [5.4, -3.2, -0.5], [0, 0, 1], 6);
  }
  // Her tail has a light on it, so that the sign can be read.
  for (const s of sides) { k.quad([s * 0.5, -43, 14], [s * 0.5, -32, 14], [s * 0.5, -38.4, 21], [s * 0.5, -44, 21], old ? bare : coat); lit(s * 0.62, -40, 17.4, 0.2, 2.4, 2.4, gold); }
  if (!old) gear({ how: 'spin', at: [0, -23, 13], axle: [0, 0, 1], pace: 1.3 }, () => { k.tube([0, -23, 10], [0, -23, 14.4], 0.3, steel, { sides: 4 }); k.box(0, -23, 14.5, 5, 0.7, 1, white); });
};

const ox: Draw = (k, t, f) => {
  const { old, use, lit, lamp, r } = t;
  const open = use === 'drydock';
  if (!open) {
    // The bridge front: five panes under a visor, two big lamps, two holes for the anchors, a stripe at the chin.
    for (let i = -2; i <= 2; i++) lit(i * 6.4, 93.1, 9.6, 5.6, 0.6, 4, flame);
    k.box(0, 93.8, 12.3, 35, 2, 0.9, old ? iron : white);
    f.hazard([-17, 93.1, -6.6], [17, 93.1, -6.6], 12, [3.1, 0.5, 2.2]);
    for (const s of sides) {
      f.headlight([s * 12.6, 93, 3], 2);
      k.lathe([s * 12.4, 92.9, -2], 'y', [[2, 0, old ? iron : white, 0], [2, 0.5], [1.3, 0.5, dark, 0], [1.2, -0.3], [0, -0.3]], white, { steps: t.steps(14) });
      f.ports([s * 21.1, 78, 8], [s * 21.1, 90, 8], 5, [0.4, 1.5, 1.5]);
      f.hatch([s * 21.1, 84, -2.4], [s, 0, 0], 2.4);
      for (const z of [-11, 0, 11]) f.fins([s * 25.2, -84, z], [0, 7, 0], [0, 0, 4.2], [s, 0, 0], 7);
      f.jets([s * 21.6, 88, -8.6], [s, 0, 0], 1.3);
    }
    f.ports([-10, 88.1, 24], [10, 88.1, 24], 6, [2.4, 0.4, 1.8], flame);
  }
  for (const s of sides) {
    // Every bay has a door, a number in dots and a ladder somebody must climb.
    for (let i = 0; i < 6; i++) {
      const y = -60 + i * 24;
      if (i % 2 === 0) f.hatch([s * 29.1, y - 5, -6], [s, 0, 0], 2.3);
      else k.box(s * 29.15, y, -5, 0.5, 11, 12, old ? iron : white);
      if (i % 2) for (const e of [-3, 0, 3]) k.box(s * 29.4, y + e, -5, 0.5, 0.5, 11, old ? rust : steel);
      for (let d = 0; d <= i; d++) k.box(s * 29.2, y - 8 + (d % 3) * 2.2, 11 - Math.floor(d / 3) * 2.4, 0.4, 1.4, 1.4, old ? cloth : white);
      for (let n = 0; n < 9; n++) k.box(s * 29.5, y + 9, -14 + n * 3.6, 0.5, 2, 0.35, old ? iron : amber);
      lamp(s * 29.6, y - 11.9, 15, 0.7, i % 2 ? amber : warm, r(i) > 0.2 || !old ? 2 : 0);
    }
    if (!open) { f.rail([[s * 28.8, -74, 20.2], [s * 28.8, 74, 20.2]], [0, 0, 1], 1.7, 8); f.crawler([s * 25.5, 0, 21.2], [0, 1, 0], 60, 2.8, s > 0 ? 0 : 0.4); }
  }
};

const cathedral: Draw = (k, t, f) => {
  const { old } = t;
  // Pointed windows round both ends of the nave, as tall as a house, and a door for the faithful.
  for (let i = 0; i < 18; i++) {
    const a = (TAU * (i + 0.5)) / 18, [c, s] = [Math.cos(a), Math.sin(a)], dim = old && i % 3 === 0;
    for (const y of [-148, 142]) {
      if (y > 0 && i % 2) continue;
      const wide = 2.2, at = (e: number, d: number, n: number): P => [n * c - e * s, y + d, n * s + e * c], n = y > 0 ? 26.2 : 30.5;
      k.fan([at(-wide, -6, n), at(wide, -6, n), at(wide, 4, n), at(0, 8, n), at(-wide, 4, n)], dim ? dark : 0xffc76a, dim ? 0 : old ? 0.3 : 1.1);
    }
  }
  for (let i = 0; i < 4; i++) for (const s of sides) f.hatch([s * 30.4, -108 + i * 82, 0], [s, 0, 0], 3.4);
  for (let i = 0; i < 12; i++) { const a = (TAU * i) / 12; f.dot([26.6 * Math.cos(a), -176, 26.6 * Math.sin(a)], 1.4, i % 3 ? warm : red); }
};

const whippet: Draw = (k, t, f) => {
  const { old, use, gear, lit } = t;
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (TAU * i) / 3, at = (n: number, y: number, e = 0): P => [Math.cos(a) * n - Math.sin(a) * e, y, Math.sin(a) * n + Math.cos(a) * e];
    // What she breathes while she is still in somebody's air, and gills that glow for an hour after.
    k.lathe(at(12.5, 0), 'y', [[2.1, 1.4, old ? iron : alloy, 0], [1.5, 4], [0.3, 7.4], [0, 7.6]], alloy, { steps: t.steps(14) });
    k.lathe(at(12.5, -26), 'y', [[3.06, -4.4], [3.2, -4], [3.2, 4], [3.06, 4.4]], old ? iron : 0x2b3440, { steps: t.steps(18) });
    gear({ how: 'heat' }, () => { for (const y of [-29.2, -27.6, -26, -24.4, -22.8]) k.lathe(at(12.5, y), 'y', [[3.24, -0.28], [3.34, 0], [3.24, 0.28]], old ? rust : amber, { steps: t.steps(14), glow: 0.55 }); });
    k.lathe(at(12.5, -12), 'y', [[3.06, -0.5], [3.2, 0], [3.06, 0.5]], old ? iron : gold, { steps: t.steps(16) });
    for (const e of [-1, 1]) k.pipe([at(15.4, -2, e * 1.1), at(15.7, -12, e * 1.1), at(15.4, -20, e * 1.1)], 0.16, old ? iron : alloy, { sides: 3 });
    f.hatch(at(12.5 + 3, -7), at(1, 0), 0.9);
  }
  // Panel lines on the nose, a step for the pilot, and the horn every mail ship carries.
  for (const y of [18.4, 27]) k.lathe([0, 12, 0], 'y', y < 20 ? [[4.86, 5.4], [4.94, 5.7], [4.78, 6]] : [[2.16, 18.4], [2.24, 18.7], [2.02, 19]], old ? iron : white, { steps: t.steps(20) });
  for (const s of sides) { f.ports([s * 4.55, 17, -1.2], [s * 4.1, 23, -1.2], 3, [0.5, 0.8, 0.8]); f.jets([s * 2.1, 31.4, 0], [s, 0, 0], 0.34); }
  if (use !== 'liner') k.lathe([0, 12.9, 0], 'y', [[3.9, -0.4], [4.3, 0], [3.9, 0.4]], old ? rust : gold, { steps: t.steps(18) });
  lit(0, -23.5, 4.62, 2, 3, 0.3, green);
  if (!old) gear({ how: 'spin', at: [0, 40, 0], axle: [0, 1, 0], pace: 3 }, () => { for (let i = 0; i < 3; i++) { const a = (TAU * i) / 3; k.tube([0, 40, 0], [1.5 * Math.cos(a), 40, 1.5 * Math.sin(a)], 0.1, alloy, { sides: 3 }); k.ball(1.5 * Math.cos(a), 40, 1.5 * Math.sin(a), 0.22, gold); } });
};

const parasol: Draw = (k, t, f) => {
  const { old, use, r, lit, trim } = t;
  const tanks = use !== 'habitat', wide = 16.6;
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (TAU * i) / 3, [cx, cz] = [Math.cos(a), Math.sin(a)], out: P = [cx, 0, cz], on = (y: number, turn: number): P => [19.4 * cx + wide * Math.cos(a + turn), y, 19.4 * cz + wide * Math.sin(a + turn)], way = (turn: number): P => [Math.cos(a + turn), 0, Math.sin(a + turn)];
    if (!tanks) continue;
    // A gauge as long as a tram, a manhole at each end, and pipes along the tank to the valves.
    f.gauge(plus(on(-8, 0), out, 0.1), 46, old ? 0.08 : 0.4 + 0.5 * r(i + 2), 'y');
    for (const y of [-34, 33]) f.hatch(on(y, 0.42), way(0.42), 2.2, old ? bare : cream);
    for (const e of [-0.3, 0.55]) k.pipe([on(-50, e), plus(on(-36, e), way(e), 0.6), plus(on(18, e), way(e), 0.6), on(26, e)], 0.5, old ? iron : e > 0 ? amber : alloy, { sides: 4 });
    f.rail([plus(on(-34, 0.9), way(0.9), 0.1), plus(on(18, 0.9), way(0.9), 0.1)], way(0.9), 1.9, 6.5);
    for (const y of [-24, 8]) k.lathe([19.4 * cx, y, 19.4 * cz], 'y', [[wide + 0.05, -0.35], [wide + 0.3, 0], [wide + 0.05, 0.35]], old ? iron : alloy, { steps: t.steps(26) });
  }
  // The crew's house: a front door, panes all round and two radiators that keep the heat off the tanks.
  for (const s of sides) {
    f.ports([s * 13.6, -75, 4], [s * 13.6, -65, 4], 4, [0.5, 1.7, 1.7]);
    f.fins([s * 13.7, -70, -5], [0, 6, 0], [0, 0, 4], [s, 0, 0], 6);
    f.jets([s * 11.6, -63, 12], [s, 0, 0], 1);
    lit(s * 5.4, -62.6, 15.4, 3.4, 0.5, 3);
  }
  f.hatch([0, -70, 19.1], [0, 0, 1], 1.8);
  // A lift on the stick, for whoever has to mend the cloth.
  k.box(0, 72, 3.6, 1.2, 36, 0.6, trim);
  f.crawler([0, 72, 4.8], [0, 1, 0], 16, 2.6, 0.1);
};

const centipede: Draw = (k, t, f) => {
  const { old, use, lit } = t;
  for (let i = 0; i < 8; i++) {
    const y = -76 + i * 33, x = bend(y);
    for (const s of sides) {
      // Lamps on every corner, a hatch to let the ore out, and steps to look in.
      for (const e of [-12.6, 12.6]) f.dot([x + s * 16.6, y + e, 9.4], 0.9, s > 0 ? green : red);
      f.hatch([x + s * 14.6, y, -1.4], [s, 0, -0.34], 1.9, old ? bare : cream);
      for (let n = 0; n < 5; n++) k.box(x + s * (13.3 + n * 0.86), y + 6, -5 + n * 2.6, 0.4, 2.2, 0.35, old ? iron : white);
    }
    k.box(x, y, -11, 5, 24, 1.4, old ? iron : amber);
  }
  const back = -117, px = bend(back);
  // The pusher: panes along her front and sides, louvres, a rail round the roof, and boats.
  for (let i = -3; i <= 3; i++) if (i) lit(px + i * 5, back + 18.1, 8.6, 3.6, 0.5, 2.8);
  for (const s of sides) {
    f.ports([px + s * 22.1, back - 8, 5.4], [px + s * 22.1, back + 12, 5.4], 6, [0.5, 1.9, 1.9]);
    f.fins([px + s * 15.4, back - 15.4, 15.8], [0, 0, 1.4], [5, 0, 0], [0, -1, 0], 5, 0.3);
    f.fins([px + s * 32.1, back - 4, -4], [0, 9, 0], [0, 0, 3.4], [s, 0, 0], 6);
    f.rail([[px + s * 16.6, back - 10, 17.2], [px + s * 16.6, back + 14, 17.2], [px + s * 12, back + 14.6, 17.2]], [0, 0, 1], 1.9, 4);
    k.capsule([px + s * 13.4, back - 6, 19.4], 'y', 1.7, 8, old ? rust : amber, { head: 0.8, steps: t.steps(9) });
    f.hatch([px + s * 22.1, back + 3, -4], [s, 0, 0], 2);
    f.headlight([px + s * 10, back + 18, -5], 1.5);
  }
  if (use) f.crawler([px, back - 3, 18.3], [0, 1, 0], 8, 2, 0);
};

const abacus: Draw = (k, t, f) => {
  const { use, lit } = t;
  if (!use) return;
  const w = 51.4;
  for (const s of sides) {
    // Who lives in the frame looks out of it: two rows of ports, doors, and a ladder at every second one.
    for (const z of [5.4, 8.4]) f.ports([s * w, -70, z], [s * w, 82, z], 24, [0.5, 1.9, 1.3]);
    for (let i = 0; i < 5; i++) {
      const y = -62 + i * 34;
      f.hatch([s * w, y + 9, -4.2], [s, 0, 0], 2.3);
      k.box(s * w, y - 6, -4.4, 0.5, 9, 5.4, [0x3f9f83, white, 0xd9563c, 0xe2b23f, 0x8a939c][i]);
      for (const e of [-3, 0, 3]) k.box(s * (w + 0.2), y - 6 + e, -4.4, 0.5, 0.4, 5, iron);
    }
    f.hazard([s * 46.9, -78, 12.9], [s * 46.9, 78, 12.9], 30, [2.2, 5, 0.3]);
    f.fins([s * 56, -106, 0.3], [0, 6.4, 0], [15, -2.6, 0], [0, 0, 1], 9, 0.3);
    f.jets([s * 42, 103.4, -6], [0, 1, 0], 1.5);
    f.headlight([s * 22, 104.4, -2], 2);
  }
  // Her front door, big enough for a tram, and a bridge with glass in it.
  k.lathe([0, 104, -2], 'y', [[8, 0, alloy, 0], [8, 1.6], [6.6, 2, 0x1f4f78, 0], [6.6, 1.2], [5.6, 1, white, 0], [0, 1]], alloy, { steps: t.steps(26) });
  for (let i = 0; i < 6; i++) { const a = (TAU * i) / 6; t.lamp(7.3 * Math.cos(a), 106, -2 + 7.3 * Math.sin(a), 0.5, i % 2 ? green : amber); }
  for (let i = -4; i <= 4; i++) lit(i * 6.1, 119.1, 18.6, 5.3, 0.6, 3, flame);
  k.box(0, 119.3, 20.6, 54, 1.2, 0.6, white);
  f.ports([-32, 110.6, 27.2], [32, 110.6, 27.2], 9, [3.4, 4, 0.4]);
  f.ports([-32, -109, 12.1], [32, -109, 12.1], 8, [3, 3, 0.3]);
};

const windjammer: Draw = (k, t, f) => {
  const { use, lit, lamp, gear } = t;
  if (!use) return;
  const beam = (y: number) => 29.3 - 0.00042 * (y - 4) ** 2;
  for (const s of sides) {
    // A second row of ports below the gold, a rail along the deck, boats on davits, and an anchor nobody has ever let go.
    f.ports([s * 30.6, -84, -5], [s * 30.9, 84, -5], 15, [1.6, 2.2, 1.6], cream);
    f.rail([[s * 21, -150, 18.4], [s * 26, -110, 16], [s * 28.4, 0, 14.6], [s * 24.6, 108, 16]], [0, 0, 1], 2.4, 7, cream);
    for (const y of [-72, 28, 74]) {
      k.capsule([s * (beam(y) - 2.6), y, 21.6], 'y', 2, 13, white, { head: 1.5, steps: t.steps(10) });
      k.box(s * (beam(y) - 2.6), y, 22.8, 3.4, 9, 0.4, gold);
      for (const e of [-4, 4]) k.pipe([[s * (beam(y) - 5), y + e, 15], [s * (beam(y) - 5), y + e, 25], [s * (beam(y) - 2.6), y + e, 25.6]], 0.3, white, { sides: 3 });
    }
    k.pipe([[s * 14.6, 184, 6], [s * 15.4, 184, 0], [s * 15.4, 181, -2.4]], 0.5, iron, { sides: 5 });
    k.pipe([[s * 15.4, 187, -1.4], [s * 15.6, 184, -3.4], [s * 15.4, 181, -1.4]], 0.5, iron, { sides: 5 });
    f.fins([s * 21.2, -203, 6], [0, 7, 0], [0, 0, 5], [s, 0, 0], 7, 0.3);
    f.crawler([s * 27.4, 0, 15.6], [0, 1, 0], 92, 2.2, s > 0 ? 0 : 0.5);
    // The lanterns at her stern swing, as they should.
    gear({ how: 'swing', at: [s * 21, -216, 42], axle: [0, 1, 0], pace: 1.1, by: 0.16, phase: s > 0 ? 0 : 0.2 }, () => { k.tube([s * 21, -216, 42], [s * 21, -216, 39], 0.22, gold, { sides: 3 }); k.pod(s * 21, -216, 37.4, 2.6, 2.6, 3.4, 0xffe0a0, { round: 0.6, glow: 1.9 }); });
    k.pipe([[s * 18, -213, 31], [s * 21, -215, 42.4]], 0.4, gold, { sides: 4 });
  }
  // Copper below, as on the ships she is named for.
  for (const y of [-150, -60, 50, 130]) f.hatch([0, y + 8, y > 100 ? 21 : 24.5], [0, 0, 1], 2.6, cream);
  for (let i = 0; i < 9; i++) lamp(0, -164 + i * 38, 31, 0.8, warm, 1.8);
  lit(0, -151.6, 36, 20, 0.6, 5);
  for (const [y, tall] of [[-122, 190], [-44, 216], [44, 206], [126, 172]]) {
    // A top to stand on, rungs up to it, and a vane that turns to the Sun.
    k.lathe([0, y - 3.4, 20 + (tall - 20) * 0.5], [0, 0, 1], [[2.4, -0.3, 0xcaa56a, 0], [5.4, 0], [5.4, 0.8], [2.4, 0.8]], 0xcaa56a, { steps: t.steps(14) });
    gear({ how: 'spin', at: [0, y - 7.3, tall], axle: [0, 0, 1], pace: 0.6, phase: (y + 200) / 400 }, () => { k.quad([0, y - 7.3, tall - 5], [0, y + 0.2, tall - 4.4], [0, y + 0.2, tall - 2.4], [0, y - 7.3, tall - 1.8], gold, 0.3); k.tube([0, y - 10.4, tall - 3.4], [0, y - 7, tall - 3.4], 0.34, gold, { sides: 4 }); });
  }
};

const draws: Partial<Record<HullId, Draw>> = { mule, pelican, starling, ox, cathedral, whippet, parasol, centipede, abacus, windjammer };
export function details(k: StationKit, hull: HullId, t: HullTools) {
  draws[hull]?.(k, t, fittings(k, t));
}
