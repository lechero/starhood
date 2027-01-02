import { TAU } from '../lib/astro/constants';
import { around, loft } from './company-hulls';
import { paints, sides, type HullTools, type Shape } from './hull-tools';
import type { P, StationKit } from './station-kit';

// Four classes of the far lanes: a long hauler that coasts, a tug that pushes
// more than she carries, a still that flies, and a liner where everybody is
// asleep. In metres, bow along +Y and deck along +Z, like the others. What they
// do is in src/lib/uncharted/far-lanes.ts.

const { white, cream, alloy, steel, iron, dark, soot, rust, bare, primer, cloth, gold, amber, warm, red, green, flame } = paints;
/** A radiator with heat in it, and a dark one. */
const ember = 0xff6a3a, cold = 0x394656;

/** A long neck, a deep chest and two very long wings. The wings are where her heat goes. */
function albatross(k: StationKit, t: HullTools) {
  const { old, flies, coat, plain, trim, r, steps, patches, lamp, lit, bell, mast, sheet, sheeted, sketched, wear } = t;
  loft(k, [[-98, 9, 9, 0, 0.9], [-72, 15, 14, -1, 0.9], [-20, 20, 18, -2, 0.85], [34, 19, 17, -1, 0.85], [78, 12, 12, 2, 0.9], [104, 6.4, 6.6, 6, 0.95]], coat);
  // The neck, the head, and a beak that looks a day ahead.
  k.tube([0, 100, 6], [0, 134, 10], 5.2, plain, { sides: steps(14), r2: 4.6 });
  for (const y of [108, 117, 126]) k.collar([0, y, 6 + (y - 100) * 0.118], 'y', 5, 1.2, 1.1, old ? iron : gold);
  loft(k, [[128, 5, 5, 9, 0.9], [138, 9.4, 8, 10, 0.85], [150, 8, 7, 10, 0.9], [160, 3.4, 3.6, 8.6, 0.9]], old ? plain : white);
  lit(0, 148, 13.4, 15.6, 5, 2.6, sheeted ? dark : flame);
  k.lathe([0, 158, 8.6], 'y', [[3.4, 0, old ? rust : gold, 0], [2.4, 10], [0.5, 24]], gold, { steps: steps(12) });
  lamp(0, 183, 8.6, 1, red);
  mast(4, 138, 17, 12, 0.5);
  // The crew sleeps in a ring about her neck, which turns. Six rooms, and one of them has the piano.
  t.gear({ how: 'spin', at: [0, 92, 0], axle: [0, 1, 0], pace: 0.24 }, () => k.turning(2, () => {
    k.lathe([0, 92, 0], 'y', [[19, -2.2], [21, -2.2], [21, 2.2], [19, 2.2]], old ? iron : alloy, { steps: steps(40), closed: true });
    for (let i = 0; i < 6; i++) {
      const a = (TAU * i) / 6, x = 20 * Math.cos(a), z = 20 * Math.sin(a);
      if (old && i === 2) continue;
      k.pod(x, 92, z, 6.4, 9.6, 8.4, i % 2 ? plain : coat, { angle: a, round: 0.5 });
      k.box(x * 1.17, 92, z * 1.17, 0.4, 6.4, 5, sheeted ? dark : warm, a, sheeted ? 0 : old ? 0.3 : 1.2);
      k.tube([x * 0.42, 92, z * 0.42], [x * 0.9, 92, z * 0.9], 0.8, trim, { sides: 4 });
    }
  }));
  // Hatches down her chest, and the lights that stevedores steer by.
  for (let i = 0; i < 7; i++) {
    const y = -66 + i * 19, w = 20 - 0.0021 * (y + 2) ** 2;
    k.pod(0, y, 15.4 - 0.0012 * (y + 2) ** 2, w * 0.95, 14, 3.6, old ? [plain, rust, steel][i % 3] : i % 2 ? white : cream, { round: 0.3 });
    if (!sketched) for (const e of [-3.4, 0, 3.4]) k.box(0, y + e, 17.3 - 0.0012 * (y + 2) ** 2, w * 0.86, 0.6, 0.5, old ? iron : steel);
    for (const s of sides) {
      const x = s * (20.3 - 0.0018 * (y + 8) ** 2);
      k.pod(x, y, -2, 2.2, 13, 13, old ? (r(i) < 0.4 ? rust : iron) : gold, { round: 0.25 });
      k.pod(x + s * 0.5, y, -2, 2.2, 11, 11, old ? steel : i % 2 ? white : cream, { round: 0.2 });
      if (!sketched) k.box(x + s * 1.7, y, -2, 0.3, 0.7, 10.6, iron);
      lit(x + s * 0.2, y + 9.5, 3, 1.6, 2.6, 1.3, sheeted ? dark : i % 2 ? warm : flame);
      lamp(x + s * 0.8, y - 7.6, 6.4, 0.55, old ? amber : i % 2 ? amber : flame, 1.6);
    }
  }
  // Long tanks under the belly: most of them are for the first month.
  // A pale keel, and a line of gold from her chest to her tail.
  k.pod(0, -14, -18.4, 15, 104, 4, old ? iron : white, { round: 0.7 });
  for (const s of sides) k.pipe([[s * 9.5, 92, 5.4], [s * 14.6, 70, 7.6], [s * 18.4, 34, 9.4], [s * 19.4, -20, 9.6], [s * 15, -70, 8], [s * 9.4, -96, 5]], 0.8, old ? rust : gold, { sides: 5 });
  for (const s of sides) for (const [x, z, n] of [[11, -23, 5.6], [22.5, -15, 4.8]]) {
    k.capsule([s * x, -36, z], 'y', n, 96, old ? [plain, cloth][n > 5 ? 0 : 1] : white, { head: 1.4, steps: steps(18) });
    for (const y of [-70, -36, -2]) k.collar([s * x, y, z], 'y', n, 1.3, 0.5, old ? iron : amber);
    for (const y of [-60, -12]) k.tube([s * x, y, z + n * 0.6], [s * x * 0.6, y, z * 0.4], 0.9, trim, { sides: 4 });
  }
  // The wings. Gulls fold them so, and nobody has found a better way.
  const line: [x: number, y: number, z: number, chord: number][] = [[15, 22, 6, 46], [34, 17, 16, 36], [54, 7, 20, 27], [74, -9, 16, 17], [91, -28, 9, 6]];
  for (const s of sides) {
    const broken = old && s > 0 && wear > 0.35, to = broken ? 4 : 5;
    const edge = (f: number, up: number) => line.slice(0, to).map(([x, y, z, c]): P => [s * x, y - c * f, z + up * (1 - Math.abs(2 * f - 0.7)) * 1.5]);
    const strips = 8;
    for (let n = 0; n < strips; n++) {
      const a = n / strips, b = (n + 0.84) / strips, hot = n % 2 === 1;
      // Every other panel has the heat of the engine in it, and the ones beside it have had it.
      for (let j = 0; j < to - 1; j++) {
        const [p, q] = [edge(a, 1), edge(b, 1)];
        k.quad(p[j], p[j + 1], q[j + 1], q[j], old ? [iron, cloth, steel][(n + j) % 3] : hot ? ember : 0xe8eef4, !old && hot && !sheeted ? 0.42 - j * 0.09 : 0);
      }
    }
    k.patch([edge(0, -1), edge(0.5, -1), edge(1, -1)], old ? iron : alloy);
    const front = edge(-0.02, 0), back = edge(1.01, 0);
    k.pipe(front, 1.5, old ? rust : gold, { sides: 6 });
    k.pipe(back, 0.7, trim, { sides: 4 });
    if (!sketched) for (let j = 1; j < to - 1; j++) k.tube(front[j], back[j], 0.8, trim, { sides: 4 });
    const tip = front.at(-1)!;
    k.pod(tip[0], tip[1] - 2, tip[2], 2.4, 12, 2.4, coat, { round: 0.9 });
    lamp(tip[0] + s * 1.6, tip[1] + 3, tip[2], 1.3, s > 0 ? green : red);
    lamp(s * 54, 9, 20, 0.8, white, 1.4);
    k.pod(s * 17, 2, 5, 11, 46, 11, plain, { round: 0.7 });
    // A tail, for the look of it, and for the last of the heat.
    k.quad([s * 7, -76, 6], [s * 26, -94, 24], [s * 26, -104, 24], [s * 7, -98, 6], old ? steel : hot2(sheeted), old || sheeted ? 0 : 0.3);
    k.quad([s * 7, -76, 5.4], [s * 26, -94, 23.4], [s * 26, -104, 23.4], [s * 7, -98, 5.4], old ? iron : white);
  }
  if (old) patches([0, -10, -2], 18, 100, 4);
  // One bell, as wide as a house, on a stalk that keeps it from the cargo.
  k.truss([0, -96, 0], [0, -120, 0], 11, trim, { bays: 3 });
  k.lathe([0, -104, 0], 'y', [[14, -1.2, old ? rust : white, 0], [15, 0], [14, 1.2]], white, { steps: steps(26) });
  for (const [x, , z] of around(4, 9, 0, Math.PI / 4)) k.capsule([x, -110, z], 'y', 3.4, 14, old ? plain : amber, { head: 0.9, steps: steps(12) });
  if (flies) bell(0, -119, 0, 11);
  if (sheeted) sheet([0, 0, 2], 44, 90, 34);
}
const hot2 = (sheeted: boolean) => (sheeted ? cold : ember);

/** A back of two shells, six arms, and something in front of her that is larger than she is. */
function scarab(k: StationKit, t: HullTools) {
  const { old, flies, coat, plain, trim, r, steps, lamp, lit, bell, mast, sheet, sheeted, sketched } = t;
  // The shells, with a slit between them where the work is going on.
  const shell = [[7, -52], [22, -47], [31, -32], [34, -12], [31, 8], [23, 20]];
  for (const [n, start] of [0.035, 0.52].entries()) {
    const o = { start: Math.PI * start, sweep: Math.PI * 0.445, steps: steps(16), caps: false };
    k.lathe([0, 0, 0], 'y', shell, old && n ? plain : coat, o);
    k.lathe([0, 0, 0], 'y', shell.map(([a, y]) => [a - 1.4, y]), iron, { ...o, steps: steps(8) });
    // Ribs pressed into the plate, and a rim.
    for (let i = 1; i < 5; i++) {
      const a = Math.PI * (start + (0.445 * i) / 5);
      if (!sketched) k.pipe(shell.map(([m, y]): P => [(m + 0.5) * Math.cos(a), y, (m + 0.5) * Math.sin(a)]), 0.55, old ? rust : gold, { sides: 4 });
    }
    for (const a of [start, start + 0.445].map((v) => v * Math.PI)) k.pipe(shell.map(([m, y]): P => [(m + 0.2) * Math.cos(a), y, (m + 0.2) * Math.sin(a)]), 1.1, old ? iron : white, { sides: 5 });
  }
  k.box(0, -14, 29.6, 3, 52, 3, sheeted ? dark : old ? iron : ember, 0, sheeted || old ? 0 : 1);
  for (let i = 0; i < 6; i++) lamp(0, -42 + i * 11, 33.4 - 0.008 * (-42 + i * 11 + 12) ** 2, 0.7, amber, 1.8);
  // Under the shells she is all machine.
  k.pod(0, -14, -6, 54, 62, 20, old ? iron : alloy, { round: 0.5 });
  k.pod(0, -12, -17, 34, 46, 9, old ? rust : steel, { round: 0.4 });
  for (const s of sides) {
    k.capsule([s * 25, -14, -12], 'y', 7.4, 54, old ? plain : white, { head: 1, steps: steps(18) });
    for (const y of [-30, -14, 2]) k.collar([s * 25, y, -12], 'y', 7.4, 1.5, 0.6, old ? iron : amber);
  }
  // A small head that decides everything.
  k.pod(0, 27, 0, 30, 15, 17, coat, { round: 0.75 });
  k.pod(0, 29, 10, 15, 11, 7, plain, { round: 0.6 });
  lit(0, 32.4, 10.6, 13, 5, 2.4, sheeted ? dark : flame);
  for (const s of sides) {
    k.ball(s * 11, 33, 3.4, 3.6, sheeted ? dark : old ? warm : flame, sheeted ? 0 : old ? 0.3 : 1);
    k.pipe([[s * 6, 33, 8], [s * 13, 40, 19], [s * 24, 41, 25]], 0.55, trim, { sides: 4 });
    k.pod(s * 24, 41, 25, 3, 3, 3, old ? iron : gold, { round: 0.8 });
    lamp(s * 24, 42.8, 25, 0.9, s > 0 ? green : red);
  }
  mast(-5, 25, 13, 9, 0.4);
  k.dish([6, 24, 15], [0.3, 0.3, 1], 3.6, 1, plain, trim);
  // Six arms to a hoop, and the net on it.
  const mid = 58, size = 22;
  k.lathe([0, 43, 0], 'y', [[24, -1.7], [27, -1.7], [27, 1.7], [24, 1.7]], old ? rust : amber, { steps: steps(36), closed: true });
  for (let i = 0; i < 6; i++) {
    const a = (TAU * (i + 0.5)) / 6, [cx, cz] = [Math.cos(a), Math.sin(a)];
    k.pipe([[cx * 22, 12, cz * 15 - 3], [cx * 36, 24, cz * 31], [cx * 33, 37, cz * 30], [cx * 25.6, 43, cz * 25.6]], 1.9, old && i === 1 ? rust : trim, { sides: steps(6) });
    k.ball(cx * 36, 24, cz * 31, 3, old ? iron : gold);
    k.tube([cx * 24, 14, cz * 17], [cx * 34, 23, cz * 28.6], 0.9, white, { sides: 4 });
    k.pod(cx * 25.6, 45, cz * 25.6, 5, 7, 4, old ? iron : coat, { angle: a, round: 0.4 });
    lamp(cx * 28.6, 45, cz * 28.6, 0.9, i % 2 ? amber : red);
  }
  if (!old) {
    // What she drags home: a piece of somewhere, older than the Earth.
    const rows = 9, cols = steps(16), lump = (j: number, i: number): P => {
      const v = (Math.PI * j) / (rows - 1), u = (TAU * i) / cols, n = size * (0.9 + 0.17 * r(j * 31 + (j && j < rows - 1 ? i : 0)));
      return [n * Math.sin(v) * Math.cos(u), mid - n * Math.cos(v), n * Math.sin(v) * Math.sin(u)];
    };
    const at = Array.from({ length: rows }, (_, j) => Array.from({ length: cols }, (_, i) => lump(j, i)));
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols; i++) {
      const e = (i + 1) % cols;
      k.quad(at[j][i], at[j][e], at[j + 1][e], at[j + 1][i], [0xd9eaf1, 0xbcd6e2, 0xe9f4f8, 0x9fb6c0, 0x7c7468][Math.floor(r(j * 17 + i * 5) ** 1.6 * 5)], 0.03);
    }
  }
  const net = old ? iron : 0xf0c24a, slack = old ? 0.55 : 1;
  const rope = (i: number, f: number): P => {
    const a = (TAU * i) / 12 + (old ? 0.4 * f : 0), v = Math.PI * 0.5 * f, n = size * 1.1;
    return [n * Math.cos(v) * Math.cos(a), 45 + (mid - 45 + n * Math.sin(v)) * slack * (f ? 1 : 0), n * Math.cos(v) * Math.sin(a)];
  };
  for (let i = 0; i < 12; i++) if (!old || r(i + 40) > 0.3) k.pipe([0, 0.25, 0.5, 0.75, 1].map((f) => rope(i, f)), 0.42, net, { sides: 3 });
  if (!old && !sketched) for (const f of [0.3, 0.62]) k.pipe(Array.from({ length: 12 }, (_, i) => rope(i, f)), 0.42, net, { sides: 3, closed: true });
  // Her bells stand wide apart: what she pushes must not have them in its back either.
  for (const s of sides) for (const [x, z, n] of [[17, 8, 6.4], [25, -12, 5]]) {
    k.tube([s * x, -40, z], [s * x, -54, z], n * 0.7, trim, { sides: steps(10) });
    if (flies) bell(s * x, -54, z, n);
  }
  k.lathe([0, -50, 0], 'y', [[8, -6, old ? rust : plain, 0], [10, 0], [9, 6]], plain, { steps: steps(18) });
  if (sheeted) sheet([0, -12, 8], 72, 50, 52);
}

/** A belly, a foot and a crown, two handles, and it is always on. */
function samovar(k: StationKit, t: HullTools) {
  const { old, flies, coat, plain, trim, r, steps, patches, lamp, lit, bell, mast, girder, sheet, sheeted, sketched } = t;
  const brass = old ? bare : gold;
  k.lathe([0, 0, 0], 'y', [
    [20, -84, old ? iron : alloy, 0], [27, -80], [28, -75], [18, -69], [12, -60, coat, 0], [13, -54], [25, -46], [37, -30], [42.5, -8], [41.5, 14], [34, 32], [24, 41],
    [25.5, 43, brass, 0], [25.5, 48], [22, 50, old ? plain : white, 0], [14, 58], [12, 66],
  ], coat, { steps: steps(44) });
  // Bands of brass, rubbed by the watch below.
  for (const [y, n] of [[-30, 37], [-8, 42.5], [14, 41.5]]) k.collar([0, y, 0], 'y', n, 1.5, 0.9, brass);
  if (!sketched) for (let i = 0; i < 24; i++) {
    // Flutes round the shoulder.
    const a = (TAU * i) / 24;
    k.pipe([[40.8, 17], [34.6, 31.6], [25, 41]].map(([n, y]): P => [(n + 0.5) * Math.cos(a), y, (n + 0.5) * Math.sin(a)]), 0.6, old && r(i) < 0.3 ? rust : brass, { sides: 4 });
  }
  if (old) patches([0, 0, 0], 42, 34, 5);
  // The fire: a grate round the stem, and what it looks like through the slots.
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    k.box(13.4 * Math.cos(a), -58, 13.4 * Math.sin(a), 1.4, 8, 3, sheeted || old ? dark : ember, a, sheeted ? 0 : old ? 0.12 : 1.5);
    lamp(41.9 * Math.cos(a) , -20, 41.9 * Math.sin(a), 0.7, i % 3 ? warm : flame, 1.6);
  }
  // Four flues up her sides, with a valve each that lets off steam.
  for (const [i, a] of [0.55, 2.59, 3.69, 5.73].entries()) {
    const at = (n: number, y: number): P => [n * Math.cos(a), y, n * Math.sin(a)];
    k.pipe([at(13, -64), at(30, -54), at(42, -34), at(46, -8), at(45, 16), at(34, 38), at(28, 46)], 1.7, old && i === 1 ? rust : trim, { sides: steps(7) });
    k.lathe(at(46.5, -8), [Math.cos(a), 0, Math.sin(a)], [[2.4, 0, brass, 0], [2.4, 2], [3.6, 2.4, red, 0], [3.6, 3.2], [0, 3.4]], brass, { steps: steps(10) });
  }
  // The handles are her radiators: three turns of pipe on each side, and not to be held.
  for (const s of sides) for (const [n, z] of [-5, 0, 5].entries()) {
    k.pipe([[s * 36, 29, z], [s * 55, 31, z], [s * 69, 20, z], [s * 73, 0, z], [s * 69, -19, z], [s * 55, -30, z], [s * 38, -29, z]], 1.9, old ? [iron, rust, steel][n] : n === 1 ? ember : 0xb8472c, { sides: steps(7), glow: old || sheeted ? 0 : n === 1 ? 0.75 : 0.36 });
    if (!n) for (const [x, y] of [[57, 30], [71.6, 4], [66, -21]]) k.box(s * x, y, 0, 5, 4, 15, brass, 0);
  }
  // A glass that shows how much is in her. It is the prettiest thing aboard.
  k.box(0, 0, 43.4, 4, 42, 1.6, brass);
  k.box(0, -4, 44.4, 1.8, 30, 1, sheeted ? dark : flame, 0, sheeted ? 0 : old ? 0.3 : 1.3);
  // The crew live on top, where it is warm, with a pot on the roof.
  k.pod(0, 24, 41, 24, 19, 11, plain, { round: 0.5 });
  lit(0, 27, 42.4, 24.6, 11, 3);
  k.pod(0, 34, 40, 17, 7, 8, old ? rust : coat, { round: 0.6 });
  lit(0, 37.6, 41, 13, 1, 2.4, sheeted ? dark : flame);
  k.lathe([0, 21, 46], 'z', [[2.6, 0, white, 0], [5, 2.6], [5, 4.6], [2.4, 7], [1, 7.6, brass, 0], [0.9, 9], [0, 9.4]], white, { steps: steps(16) });
  k.pipe([[4, 21, 48.6], [7.6, 21, 50], [8.8, 21, 53.4]], 0.7, white, { sides: 5 });
  mast(-9, 18, 45, 9, 0.5);
  // The mouth: a hopper with teeth, and a prow to ride up on the ice with.
  k.lathe([0, 0, 0], 'y', [[12, 62, trim, 0], [20, 74], [25, 90], [26.5, 91, brass, 0], [26.5, 94], [23, 94, soot, 0], [17, 76], [0, 68]], trim, { steps: steps(30) });
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12, b = a + 0.17, c = a - 0.17, n = 24.4;
    if (old && r(i + 9) < 0.35) continue;
    k.fan([[n * Math.cos(b), 92, n * Math.sin(b)], [n * Math.cos(c), 92, n * Math.sin(c)], [15 * Math.cos(a), 99, 15 * Math.sin(a)]], old ? rust : white);
    k.fan([[n * Math.cos(c), 91, n * Math.sin(c)], [n * Math.cos(b), 91, n * Math.sin(b)], [15 * Math.cos(a), 98.6, 15 * Math.sin(a)]], steel);
  }
  if (!old) for (const [x, y, z, n] of [[-7, 84, 2, 7], [8, 87, -5, 6], [2, 90, 9, 5]]) k.lathe([x, y, z], [0.3, 1, 0.2], [[0, -n], [n * 0.8, -n * 0.5], [n, n * 0.2], [n * 0.5, n * 0.9], [0, n]], [0xe2f1f7, 0xbcd6e2, 0xd2e6ee][n % 3], { steps: 6, crease: 0.2, glow: 0.04 });
  for (const a of [0.3, 1.27, 1.87, 2.84].map((v) => -v)) k.pipe([[13 * Math.cos(a), 60, 13 * Math.sin(a)], [27 * Math.cos(a), 74, 27 * Math.sin(a)], [33 * Math.cos(a), 92, 33 * Math.sin(a)], [20 * Math.cos(a), 110, 20 * Math.sin(a)]], 1.7, old ? iron : amber, { sides: 5 });
  // What comes out: six round tanks about her foot, and two taps.
  for (const [i, [x, , z]] of around(6, 29, 0, Math.PI / 6).entries()) {
    if (old && i === 4) continue;
    k.ball(x, -60, z, 9.4, old ? [plain, cloth, steel][i % 3] : i % 2 ? white : coat);
    k.lathe([x, -60, z], 'y', [[9.6, -1.1], [9.9, 0], [9.6, 1.1]], brass, { steps: steps(20) });
    k.tube([x * 0.45, -62, z * 0.45], [x * 0.72, -61, z * 0.72], 1.4, trim, { sides: 5 });
  }
  for (const s of sides) {
    k.tube([s * 22, -40, -24], [s * 32, -40, -37], 2.4, brass, { sides: steps(8) });
    k.pod(s * 32, -40, -38, 5, 8, 5, brass, { round: 0.6 });
    k.box(s * 32, -36, -34, 1.4, 8, 1.4, red);
    girder([s * 32, -44, -40], [s * 48, -66, -47], 3, old ? iron : amber, 6);
    k.lathe([s * 48, -66, -47], [s * 0.4, -1, -0.2], [[1.2, 0, steel, 0], [2, 2], [4.4, 7, white, 0], [3.8, 7, flame, old || sheeted ? 0 : 1], [1, 2]], steel, { steps: steps(12) });
  }
  if (flies) {
    for (const [x, , z] of around(3, 12, 0, Math.PI / 2)) bell(x, -85, z, 6.8);
  }
  if (sheeted) sheet([0, 2, 6], 88, 48, 80);
}

/** Round, soft-nosed and tucked in. She has ears, and a tail she does not need. */
function dormouse(k: StationKit, t: HullTools) {
  const { old, flies, coat, plain, trim, r, steps, lamp, lit, bell, sheet, sheeted, sketched } = t;
  const n = 27, windows = { u: 2.5, v: 2.9 };
  // Six rings of berths. A window is lit where somebody cannot sleep.
  for (let i = 0; i < 6; i++) {
    const y = -50 + i * 20;
    k.lathe([0, y, 0], 'y', [[n - 1.6, -9.4], [n, -7.4]], old ? plain : white, { steps: steps(40) });
    k.lathe([0, y, 0], 'y', [[n, -7.4], [n, 7.4]], old ? (i % 2 ? plain : cloth) : i % 2 ? white : cream, { steps: steps(40), ...(!sheeted && { glow: old ? -0.3 : -0.7, cells: windows }) });
    k.lathe([0, y, 0], 'y', [[n, 7.4], [n - 1.6, 9.4], [n - 2, 9.8, old ? iron : gold, 0], [n - 2, 10.4]], old ? plain : white, { steps: steps(40) });
  }
  // The quilt: shielding, in squares, sewn by whoever was awake. Under it nobody dreams of the Sun.
  const tones = old ? [cloth, rust, 0x6f7f8c, cream] : [coat, 0xf3e3c0, 0x6f9fbe, 0xe9a07a, coat, 0x8fb79a];
  const long = 13, wide = 9, from = -57, each = 9.1, start = Math.PI * 0.03, arc = (Math.PI * 0.94) / wide;
  for (let j = 0; j < long - 1; j++) for (let i = 0; i < wide; i++) {
    if (old && r(j * 11 + i) < 0.2) continue;
    const pad = [0, 0.5, 1].map((v) => [0, 0.5, 1].map((u): P => {
      const a = start + arc * (i + 0.04 + 0.92 * u), m = n + 0.7 + 2.1 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
      return [m * Math.cos(a), from + each * (j + 0.04 + 0.92 * v), m * Math.sin(a)];
    }));
    k.patch(pad, tones[Math.floor(r(j * 7 + i * 3) * tones.length)]);
  }
  for (const s of [0.03, 0.97]) k.pipe([[0, 0], [0.5, 0], [1, 0]].map(([f]): P => [(n + 1) * Math.cos(Math.PI * s), from + f * each * (long - 1), (n + 1) * Math.sin(Math.PI * s)]), 1, old ? iron : gold, { sides: 5 });
  // Her face: a soft nose, whiskers that feel for dust, two eyes that are shut.
  k.lathe([0, 60, 0], 'y', [[26, 0, coat, 0], [25.4, 8], [22.4, 19], [17, 29], [10.4, 38], [5, 44.5], [3.6, 47]], coat, { steps: steps(36) });
  k.ball(0, 108, 0, 4.4, old ? rust : 0xf08a86, old || sheeted ? 0 : 0.3);
  lamp(0, 112.6, 0, 0.8, red);
  for (const s of sides) {
    const eye = Array.from({ length: 6 }, (_, i): P => { const a = Math.PI * (0.5 - s * (0.2 + 0.03 * i)), y = 80 + 1.6 * Math.sin((Math.PI * i) / 5) * -1, m = 21; return [m * Math.cos(a), y, m * Math.sin(a)]; });
    k.pipe(eye, 1, sheeted ? dark : old ? warm : flame, { sides: 5, glow: sheeted ? 0 : old ? 0.3 : 1.2 });
    for (const [i, a] of [-0.35, 0, 0.35].entries()) {
      if (old && i === 1 && s > 0) continue;
      k.pipe([[s * 7, 98, -1 + a * 4], [s * 20, 101, a * 16], [s * 36, 97 - i * 2, a * 42 - 3]], 0.34, trim, { sides: 3 });
      lamp(s * 36, 97 - i * 2, a * 42 - 3, 0.55, i === 1 ? (s > 0 ? green : red) : white, 1.4);
    }
    // The ears listen to both ends of the trip.
    const tilt: P = [s * 0.34, 0.92, 0.22];
    k.tube([s * 15, 66, 19], [s * 20, 66, 27], 2.6, trim, { sides: steps(8) });
    k.dish([s * 22, 65, 32], tilt, 14, 3.4, old ? plain : 0xf2b8a8, coat);
    k.tube([s * 22, 65, 32], [s * 24.6, 74, 34], 0.5, steel, { sides: 4 });
    k.ball(s * 24.8, 75, 34.2, 1.1, sheeted ? dark : flame, sheeted ? 0 : 1.2);
    // Paws, folded. The landers of the nurse and of the cook.
    for (const y of [34, -36]) {
      k.pod(s * 15, y, -26, 11, 22, 9, old ? [plain, rust][Number(y > 0)] : coat, { round: 0.9 });
      k.box(s * 15, y + 7, -29.6, 7, 5, 3, sheeted ? dark : warm, 0, sheeted ? 0 : old ? 0.3 : 1.2);
      if (!sketched) k.tube([s * 12, y, -22], [s * 9, y, -18], 1.4, trim, { sides: 4 });
    }
  }
  // The gallery under her chin, for the sixteen who are up.
  lit(0, 66, -23.6, 22, 7, 3, sheeted ? dark : warm);
  k.pod(0, 64, -24.4, 27, 15, 5, plain, { round: 0.6 });
  // A wheel at the back. Who wakes up runs in it for a week.
  const back = -73;
  k.lathe([0, -59.4, 0], 'y', [[25.4, 0, old ? iron : alloy, 0], [19, -3], [9, -4]], alloy, { steps: steps(36) });
  for (let i = 0; i < 8; i++) lamp(21 * Math.cos((TAU * i) / 8), -62.6, 21 * Math.sin((TAU * i) / 8), 0.7, i % 2 ? warm : flame, 1.5);
  k.tube([0, -58, 0], [0, -92, 0], 9, trim, { sides: steps(16) });
  t.gear({ how: 'spin', at: [0, back, 0], axle: [0, 1, 0], pace: 0.3 }, () => k.turning(3, () => {
    k.lathe([0, back, 0], 'y', [[34, -5, old ? plain : white, 0], [38.5, -4.2], [38.5, 4.2, old ? iron : gold, 0], [34, 5], [34, -5]], white, { steps: steps(40) });
    for (let i = 0; i < 20; i++) {
      const a = (TAU * i) / 20;
      k.box(38.7 * Math.cos(a), back, 38.7 * Math.sin(a), 0.5, 4.6, 6.4, sheeted ? dark : i % 5 === 1 ? flame : warm, a, sheeted ? 0 : old ? (i % 3 ? 0 : 0.3) : 1.1);
    }
    for (let i = 0; i < 5; i++) {
      const a = (TAU * i) / 5;
      if (old && i === 3) continue;
      k.tube([8 * Math.cos(a), back, 8 * Math.sin(a)], [34.4 * Math.cos(a), back, 34.4 * Math.sin(a)], 1.9, i % 2 ? alloy : coat, { sides: steps(8) });
    }
  }));
  // Engines, and the tail: a boom for what must be far from anybody asleep.
  k.lathe([0, -92, 0], 'y', [[12, -8, old ? rust : alloy, 0], [19, -2], [18, 6], [9, 10]], alloy, { steps: steps(26) });
  if (flies) for (const [x, , z] of around(3, 10.5, 0, -Math.PI / 2)) bell(x, -99, z, 6.2);
  const curl = (f: number): P => { const a = Math.PI * (0.15 + 1.75 * f), n = 17 - 9 * f; return [4 * Math.sin(Math.PI * f), -94 - n * Math.sin(a) * 0.95, 32 - n * Math.cos(a) + 3 * f]; };
  k.pipe([[0, -92, 12], ...Array.from({ length: 15 }, (_, i) => curl(i / 14))], 2.1, coat, { sides: steps(9) });
  for (let i = 1; i < 14; i += 2) { const [a, b] = [curl((i - 0.3) / 14), curl((i + 0.3) / 14)]; k.tube(a, b, 2.5, old ? iron : white, { sides: steps(9) }); }
  const tip = curl(1);
  k.ball(...tip, 3.9, old ? primer : gold);
  lamp(tip[0], tip[1] + 2.4, tip[2] + 3.4, 1.1, amber);
  if (sheeted) sheet([0, 6, 4], 62, 70, 58);
}

/** Half the beam, half the depth, both ends, her paint as found and after the works. */
export const deepShapes = {
  albatross: { w: 92, h: 30, stern: -140, bow: 184, paint: 0x6d7f8c, fresh: 0x3f78a8 },
  scarab: { w: 38, h: 36, stern: -66, bow: 82, paint: 0x4f5f46, fresh: 0x2f8f72 },
  samovar: { w: 75, h: 50, stern: -98, bow: 111, paint: 0x9a6a42, fresh: 0xc9743a },
  dormouse: { w: 40, h: 44, stern: -112, bow: 113, paint: 0x857a86, fresh: 0x8a6fae },
} satisfies Record<string, Shape>;
export type DeepHull = keyof typeof deepShapes;
const ships: Record<DeepHull, (k: StationKit, t: HullTools) => void> = { albatross, scarab, samovar, dormouse };
export const deepHull = (k: StationKit, hull: DeepHull, t: HullTools) => ships[hull](k, t);
export const isDeepHull = (hull: string): hull is DeepHull => hull in deepShapes;
