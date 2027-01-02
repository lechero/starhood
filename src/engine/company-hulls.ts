import { TAU } from '../lib/astro/constants';
import { paints, sides, type HullTools, type Shape } from './hull-tools';
import { roundRect, type P, type StationKit } from './station-kit';

// Five classes that came after the old ones: a mail courier, a gas carrier, an
// ore train and two ships that only a slip of ours builds. In metres, bow along
// +Y and deck along +Z, like the others in old-hulls.ts. A class that nobody
// finds at a dealer's is drawn without a use as she stands on the slip.

const { white, cream, alloy, steel, iron, dark, soot, rust, bare, primer, cloth, gold, amber, warm, red, green, leaf, lime, flame } = paints;
export const around = (n: number, r: number, y: number, turn = 0): P[] =>
  Array.from({ length: n }, (_, i) => { const a = turn + (TAU * i) / n; return [r * Math.cos(a), y, r * Math.sin(a)]; });

/** A skin over sections of a hull: where each is, how wide, how high, and how far it is lifted. */
export function loft(k: StationKit, sections: [y: number, w: number, h: number, z: number, round?: number][], tone: number, glow = 0) {
  const rings = sections.map(([y, w, h, z, round = 0.6]) => roundRect(0, y, z, w, h, Math.min(w, h) * round, k.seg(5, 3)));
  k.patch(rings, tone, glow, true);
  for (const end of [rings[0], rings.at(-1)!]) k.fan(end, tone, glow);
}

/** Mostly engine: three long nacelles on struts, a drum for the mail, and a nose with a pilot in it. */
function whippet(k: StationKit, t: HullTools) {
  const { use, old, flies, coat, plain, trim, steps, patches, lamp, lit, bell, sheet, sheeted } = t;
  k.tube([0, -30, 0], [0, 20, 0], 1.7, trim, { sides: steps(10) });
  // The nose: a needle with a slit to look out of.
  k.lathe([0, 12, 0], 'y', [[0, 0, coat, 0], [4.4, 0], [4.9, 3], [4.5, 9], [3.2, 16], [1.5, 22], [0.35, 26]], coat, { steps: steps(24) });
  k.lathe([0, 12, 0], 'y', [[4.62, 8.2], [4.1, 12]], sheeted ? dark : flame, { start: Math.PI * 0.16, sweep: Math.PI * 0.68, steps: steps(12), glow: sheeted ? 0 : old ? 0.25 : 1.1 });
  k.tube([0, 37, 0], [0, 43, 0], 0.18, steel, { sides: 4 });
  lamp(0, 43, 0, 0.45, red);
  if (use === 'liner') {
    // Twelve cabins where the sacks were, and a dome to be sick in.
    k.capsule([0, 0, 0], 'y', 6.6, 25, white, { head: 0.5, steps: steps(26), ...(!sheeted && { cells: { u: 2.3, v: 2.5 } }) });
    k.lathe([0, 0, 0], 'y', [[6.9, -1], [6.9, 1]], coat, { steps: steps(24) });
    k.ball(0, 7.4, 6.2, 3.1, flame, 0.5);
  } else {
    k.capsule([0, 0, 0], 'y', 6.1, 24, old ? plain : white, { head: 0.35, steps: steps(26) });
    // The stripes that mean mail from here to Mercury.
    for (const [i, y] of [-8, -4.6, 4.6, 8].entries()) k.lathe([0, y, 0], 'y', [[6.28, -1.2], [6.28, 1.2]], old ? [rust, steel][i % 2] : [coat, 0x2f5f9e][i % 2], { steps: steps(24) });
    for (const a of [0.5, 2.64, 4.71]) {
      k.pod(6.4 * Math.cos(a), 0, 6.4 * Math.sin(a), 1.6, 6.4, 5, old ? iron : gold, { angle: a, round: 0.3 });
      lit(7 * Math.cos(a), 0, 7 * Math.sin(a), 0.8, 1, 0.8, green);
    }
  }
  if (old) patches([0, 0, 0], 6.1, 20, 3);
  const arms = around(3, 1, 0, Math.PI / 2);
  for (const [i, [cx, , cz]] of arms.entries()) {
    const at = (n: number, y: number): P => [cx * n, y, cz * n];
    const gone = old && i === 2;
    for (const y of [-8, -24]) k.pipe([at(1.6, y + 7), at(7, y + 4), at(11.6, y)], 0.8, trim, { sides: 5 });
    k.capsule(at(12.5, -16), 'y', 3, 38, old ? [coat, plain, steel][i] : coat, { head: 1.5, steps: steps(18) });
    k.lathe(at(12.5, -3), 'y', [[3.1, -1], [3.1, 1]], old ? iron : white, { steps: steps(18) });
    if (flies) bell(...at(12.5, -33), gone ? 2.1 : 3);
    else lamp(...at(12.5, -35), 1, amber);
    // Her ears: radiators, laid back.
    k.quad(at(4, 6), at(15.5, -4), at(21, -24), at(15.3, -20), gone ? iron : old ? cloth : 0xf0f4f8);
    k.quad(at(4, 5.4), at(15.5, -4.6), at(21, -24.6), at(15.3, -20.6), iron);
    lamp(...at(21, -24.4), 0.55, i ? (i > 1 ? green : red) : white);
  }
  k.lathe([0, -24, 0], 'y', [[2.4, -7, plain, 0], [4.6, -3], [4.6, 4], [1.8, 9]], plain, { steps: steps(18) });
  if (flies) bell(0, -31, 0, 3.6);
  if (sheeted) sheet([0, 0, 2], 15, 24, 12);
}

/** Three tanks on a stick, in the shade of an umbrella. */
function parasol(k: StationKit, t: HullTools) {
  const { use, old, flies, coat, plain, trim, r, steps, patches, lamp, lit, bell, dock, mast, girder, sheet, sheeted, gear } = t;
  const ribs = 12, rim = 55, top = 92, drop = 25;
  k.tube([0, -72, 0], [0, 94, 0], 3.2, trim, { sides: steps(12) });
  // The canopy: gored cloth between ribs, each gore a little slack.
  const at = (u: number, i: number, slack = 0): P => {
    const a = (TAU * i) / ribs, n = rim * u;
    return [n * Math.cos(a), top - drop * u * u - slack, n * Math.sin(a)];
  };
  const rows = [0.06, 0.3, 0.55, 0.78, 1];
  for (let i = 0; i < ribs; i++) {
    // The hole is original as well.
    if (old && i === 4) continue;
    const torn = old && r(i) > 0.66;
    const tone = old ? [cloth, coat, cream, bare][Math.floor(r(i * 3) * 4)] : use === 'habitat' ? (i % 2 ? 0xf6dfa2 : white) : i % 2 ? coat : white;
    const gore = (up: number) => rows.slice(0, torn ? 4 : 5).map((u) => [0, 0.25, 0.5, 0.75, 1].map((f): P => {
      const p = at(u * (u === 1 ? 1 - 0.07 * Math.sin(Math.PI * f) : 1), i + f, -up + 3.2 * u * Math.sin(Math.PI * f));
      return p;
    }));
    k.patch(gore(0), tone, old || sheeted ? 0 : 0.05);
    k.patch(gore(-0.7), old ? iron : steel);
  }
  for (let i = 0; i < ribs; i++) {
    k.pipe([at(0.05, i, 0.9), at(0.35, i, 0.9), at(0.7, i, 0.9), at(1, i, 0.9)], 0.75, old ? iron : gold, { sides: 4 });
    if (i % 2 === 0) k.tube([0, 52, 0], at(0.62, i, 1.6), 0.7, trim, { sides: 4 });
    lamp(...at(1.01, i, 0.9), 0.9, i % 3 ? warm : red, 1.4);
  }
  k.lathe([0, top, 0], 'y', [[4.4, -4, old ? iron : gold, 0], [4, 1], [1.4, 5], [0.5, 13]], gold, { steps: steps(14) });
  lamp(0, top + 13.5, 0, 1, red);
  // The tanks, all three behind it.
  const tank = use === 'habitat' ? 15.4 : 16.6, out = 19.4;
  for (const [i, [x, , z]] of around(3, out, 0, Math.PI / 2).entries()) {
    const tone = old ? [plain, cloth, coat][i] : use === 'habitat' ? white : i ? white : coat;
    k.capsule([x, -8, z], 'y', tank, 104, tone, { head: 0.85, steps: steps(30), ...(use === 'habitat' && !sheeted && { cells: { u: 3.2, v: 3.4 } }) });
    for (const y of [-40, -8, 24]) k.lathe([x, y, z], 'y', [[tank + 0.1, -2.1], [tank + 0.9, -1.4], [tank + 0.9, 1.4], [tank + 0.1, 2.1]], old ? iron : use === 'habitat' ? coat : amber, { steps: steps(28) });
    for (const y of [-36, 20]) k.tube([0, y, 0], [x * 0.2, y, z * 0.2], 2.4, trim, { sides: 5 });
    if (old) patches([x, -8, z], tank, 84, 3);
    if (use === 'habitat') {
      // A park on the sunny end of each.
      k.ball(x, 47, z, 9.6, leaf, 0.3);
      k.lathe([x, 42, z], 'y', [[12.6, 0], [12.6, 2.4]], lime, { steps: steps(22), glow: 0.4 });
    }
  }
  for (const y of [-38, 22]) k.pipe([...around(3, 20, y, Math.PI / 2 + Math.PI / 3), around(3, 20, y, Math.PI / 2 + Math.PI / 3)[0]], 1.3, trim, { sides: 4 });
  // The crew live at the handle, where it is warm.
  k.pod(0, -70, 0, 27, 15, 25, plain, { round: 0.5 });
  k.pod(0, -66, 15, 16, 12, 8, coat, { round: 0.5 });
  lit(0, -63.5, 16, 16.4, 4, 2.4);
  mast(5, -68, 18, 13, 0.5);
  k.dish([-6, -69, 21], [-0.4, 0.5, 1], 4, 1.1, plain, trim);
  if (flies) {
    bell(0, -79, 0, 6.4);
    for (const s of sides) bell(s * 9.4, -78, -2, 3.4);
  } else dock(-79, 9);
  if (use === 'tanker')
    for (const s of sides) {
      gear({ how: 'swing', at: [s * 14, -30, -19], axle: [0, 0, 1], pace: 0.14, by: 0.13, phase: s > 0 ? 0 : 0.4 }, () => {
        girder([s * 14, -30, -19], [s * 52, -12, -25], 3.4, amber, 8);
        k.pipe([[s * 15, -33, -17], [s * 34, -30, -27], [s * 52, -12, -27]], 1, soot, { sides: 5 });
        k.lathe([s * 52, -12, -25], 'y', [[1.5, 0, steel, 0], [2.4, 3], [5.6, 9, white, 0], [4.8, 9, flame, 1], [1.2, 3]], steel, { steps: steps(14) });
      });
    }
  if (sheeted) sheet([0, -8, 22], 40, 60, 22);
}

/** She is never quite straight. Nobody who pushes eight barges is. */
export const bend = (y: number) => 7 * Math.sin(y / 46);
/** Eight barges in a row, feelers in front, and a pusher that has the last word. */
function centipede(k: StationKit, t: HullTools) {
  const { use, old, flies, coat, plain, trim, r, steps, lamp, lit, bell, dock, mast, sheet, sheeted, wear, gear } = t;
  const barges = 8, long = 28, step = 33, first = -76;
  const ores = [0x8d7767, 0x6b4a3a, 0xa9b6bd, 0x4b4f55, 0xc7a468];
  for (let i = 0; i < barges; i++) {
    const y = first + i * step, x = bend(y);
    const tone = old ? [rust, bare, steel, coat, primer][Math.floor(r(i * 3) * 5)] : i % 2 ? coat : 0xe2b23f;
    // A trough: floor, two walls that lean out, and both ends.
    k.pod(x, y, -7, 26, long, 7, old ? iron : steel, { round: 0.3 });
    for (const s of sides) {
      const wall = (e: number, n: number, z: number): P => [x + s * n, y + e * long * 0.5, z];
      k.quad(wall(-1, 12.4, -6), wall(1, 12.4, -6), wall(1, 17, 7.5), wall(-1, 17, 7.5), tone);
      k.quad(wall(-1, 11.4, -5), wall(1, 11.4, -5), wall(1, 15.8, 7.5), wall(-1, 15.8, 7.5), old ? iron : steel);
      k.box(x + s * 16.5, y, 8, 2.4, long + 1, 1.6, old ? iron : white);
      if (!t.sketched) for (const e of [-0.3, 0, 0.3]) k.tube([x + s * 12.6, y + e * long, -6], [x + s * 17.4, y + e * long, 7.5], 0.5, trim, { sides: 3 });
      // The legs she moors with. Folded they would look like less.
      for (const e of [-7.5, 7.5]) {
        const lost = old && r(i * 7 + e + s) < 0.3;
        if (lost) continue;
        k.pipe([[x + s * 13, y + e, -8], [x + s * 25, y + e * 1.15, -3.5], [x + s * 32, y + e * 1.3, -15]], 0.95, old ? trim : amber, { sides: 4 });
        k.ball(x + s * 32, y + e * 1.3, -15.6, 1.9, iron);
      }
    }
    for (const e of sides) k.box(x, y + e * long * 0.48, 0.5, 29, 1.6, 14, tone);
    if (use === 'greenhouse') {
      k.lathe([x, y, 3], 'y', [[13.6, -long * 0.44], [13.6, long * 0.44]], [leaf, lime, 0x3fae76][i % 3], { start: Math.PI * 0.03, sweep: Math.PI * 0.94, steps: steps(14), glow: 0.34 });
      for (const e of [-0.44, 0, 0.44]) k.lathe([x, y + long * e, 3], 'y', [[14.2, -0.5], [14.2, 0.5]], white, { start: 0, sweep: Math.PI, steps: steps(14) });
      k.box(x, y, 17.2, 1.2, long * 0.8, 0.8, warm, 0, 1.1);
    } else if (!old || r(i * 5 + 1) < 0.55) {
      // Ore, as it fell.
      for (const [e, n, h] of [[-5, 13.6, 7 + 3 * r(i)], [6, 12.6, 8 + 3 * r(i + 9)]])
        k.lathe([x, y + e, 3], [0, 0, 1], [[n, 0], [n * 0.66, h * 0.52], [n * 0.2, h * 0.94], [0, h]], ores[(i * 2 + 1) % 5], { steps: 9, crease: 4 });
    }
    // Her number, on the wall, for those who count.
    for (let d = 0; d <= i % 4; d++) k.box(x + 15.9, y - 8 + d * 3.4, 1.5, 0.9, 1.5, 6, old ? cloth : white);
    if (i < barges - 1) {
      const to = y + step, far = bend(to);
      k.ball((x + far) / 2, y + step / 2, -6, 2.6, old ? iron : amber);
      for (const s of sides) k.tube([x + s * 8, y + long / 2, -6], [far + s * 8, to - long / 2, -6], 0.9, trim, { sides: 4 });
    }
  }
  // The pusher.
  const back = first - 41, px = bend(back);
  k.box(px, first - 18, -2, 34, 4, 22, old ? iron : amber);
  for (const s of sides) k.truss([px + s * 12, back + 10, -4], [px + s * 12, first - 19, -4], 5, trim, { bays: 2 });
  k.pod(px, back, 0, 44, 36, 31, coat, { round: 0.45 });
  k.box(px, back + 2, 16, 34, 26, 2.4, plain);
  k.pod(px, back + 5, 24, 20, 15, 16, plain, { round: 0.35 });
  lit(px, back + 7, 27, 20.6, 12, 4);
  k.pod(px, back + 5, 34, 26, 11, 5, old ? rust : white, { round: 0.5 });
  mast(px + 7, back + 3, 36, 13, 0.6);
  for (const s of sides) {
    k.capsule([px + s * 25, back - 4, -4], 'y', 7, 32, plain, { head: 0.6, steps: steps(20) });
    k.lathe([px + s * 25, back + 4, -4], 'y', [[7.3, -1.6], [7.3, 1.6]], old ? rust : amber, { steps: steps(18) });
  }
  if (flies) {
    for (const s of sides) { bell(px + s * 25, back - 20, -4, 5.4); bell(px + s * 9, back - 19, -5, 6.2); }
  } else dock(back - 18, 12);
  // The lookout, with two feelers.
  const front = first + barges * step - 9, fx = bend(front);
  k.pod(fx, front, -1, 24, 13, 16, coat, { round: 0.7 });
  for (const s of sides) k.ball(fx + s * 7, front + 6, 3, 3.1, sheeted ? dark : old ? warm : flame, sheeted ? 0 : old ? 0.3 : 1);
  for (const s of sides) {
    if (old && s > 0 && wear > 0.3) continue;
    // They feel about. What for, the mate has never said.
    gear({ how: 'swing', at: [fx + s * 5, front + 4, 7], axle: [0, 0, 1], pace: 0.5, by: 0.14, phase: s > 0 ? 0 : 0.3 }, () => {
      k.pipe([[fx + s * 5, front + 4, 7], [fx + s * 12, front + 16, 17], [fx + s * 24, front + 30, 15]], 0.6, trim, { sides: 4 });
      lamp(fx + s * 24, front + 30, 15, 1.3, s > 0 ? green : red);
    });
  }
  if (sheeted) for (const i of [1, 4, 6]) sheet([bend(first + i * step), first + i * step, 6], 36, 26, 10);
}

/** A frame, seven rods, and boxes that slide along them. She is built, and never found. */
function abacus(k: StationKit, t: HullTools) {
  const { use, coat, steps, lamp, lit, bell, r, sketched, gear } = t;
  const bare = !use, frame = bare ? primer : white, rods = 7, w = 47, from = -92, to = 104, bar = 52;
  const side = (x: number, y: number): P => [x, y, 0];
  // The frame goes round in one piece, with soft corners.
  const c = 12;
  k.rail([side(-w, from + c), side(-w, to - c), side(-w + c * 0.3, to - c * 0.3), side(-w + c, to), side(w - c, to), side(w - c * 0.3, to - c * 0.3), side(w, to - c), side(w, from + c), side(w - c * 0.3, from + c * 0.3), side(w - c, from), side(-w + c, from), side(-w + c * 0.3, from + c * 0.3)], [0, 0, 1], 8, 30, frame, { closed: true });
  k.box(0, bar, 0, 2 * w - 6, 6, 24, frame);
  for (const s of sides) {
    k.box(s * (w + 4.3), 6, 0, 0.6, 168, 3, bare ? iron : flame, 0, bare ? 0 : 1.1);
    k.box(s * (w + 4.4), 6, -9, 0.6, 150, 1.6, bare ? iron : coat);
  }
  const wide = (2 * w - 10) / rods, tones = [coat, white, 0x2f7f9e, 0xe2b23f, 0x3f9f83, 0xd9563c, 0x8a939c];
  for (let n = 0; n < rods; n++) {
    const x = -w + 5 + wide * (n + 0.5);
    for (const z of [-8, 8]) k.tube([x, from + 3, z], [x, to - 3, z], 0.9, steel, { sides: 5 });
    if (bare) continue;
    // One digit a rod: each box beyond the bar counts five, each one pushed up to it counts one.
    const digit = Math.floor(r(n * 5 + 2) * 10), five = digit >= 5, ones = digit % 5;
    const bead = (y: number, i: number) => {
      k.pod(x, y, 0, wide - 1.3, 21.4, 27, tones[(n * 3 + i) % tones.length], { round: 0.16 });
      if (!sketched) for (const e of [-5.4, 5.4]) k.box(x, y + e, 0, wide - 0.9, 0.7, 27.4, iron);
    };
    bead(five ? bar + 15 : to - 15.5, 0);
    bead(five ? bar + 37.4 : to - 38, 1);
    for (let i = 0; i < 5; i++) bead(i < ones ? bar - 15 - i * 22.4 : from + 15 + (4 - i) * 22.4, i + 2);
  }
  // Four people and a signature: a bridge no wider than it has to be.
  loft(k, [[to - 2, 34, 6, 19, 0.7], [to + 6, 38, 8, 20, 0.7], [to + 15, 30, 5, 18, 0.7]], bare ? iron : coat);
  lit(0, to + 9.4, 22, 62, 2.6, 3.4, bare ? dark : flame);
  for (const s of sides) k.tube([s * 24, to - 2, 12], [s * 20, to + 3, 17], 2, steel, { sides: 6 });
  lamp(-38, to + 6, 21, 1.5, red);
  lamp(38, to + 6, 21, 1.5, green);
  // The loader runs along the frame on its own rails.
  if (!bare) {
    const y = -6;
    gear({ how: 'slide', axle: [0, 1, 0], pace: 0.09, by: 62 }, () => {
      k.pipe([[-w - 1, y, 14], [-w - 1, y, 33], [w + 1, y, 33], [w + 1, y, 14]], 2.2, amber, { sides: 4 });
      k.box(w * 0.3, y, 31, 13, 9, 5, dark);
      lit(w * 0.3, y, 28, 9, 6, 0.8);
      for (const s of sides) { k.pod(s * (w + 1), y, 15, 5.4, 11, 4, white, { round: 0.4 }); lamp(s * (w + 1), y, 36, 1, amber); }
    });
  }
  // The engine is a flat thing with one long mouth.
  k.pod(0, from - 10, 0, 74, 15, 24, bare ? iron : alloy, { round: 0.5 });
  for (let i = 0; i < 5; i++) bell(-28 + i * 14, from - 17, 0, 4.6);
  for (const s of sides) {
    k.quad([s * 37, from - 15, 0], [s * 37, from + 2, 0], [s * 76, from - 8, 0], [s * 76, from - 22, 0], bare ? iron : 0xe6ecf2);
    k.lathe([s * 76, from - 15, 0], 'y', [[0, -8], [1.5, -7], [1.5, 7], [0, 8]], steel, { steps: steps(8) });
  }
  if (bare) scaffold(k, t, w + 15, from - 10, to + 10, 5);
}
/** What stands round a ship that is being built. */
function scaffold(k: StationKit, t: HullTools, w: number, from: number, to: number, frames: number, h = 32) {
  for (let i = 0; i < frames; i++) {
    const y = from + ((to - from) * (i + 0.5)) / frames;
    k.pipe([[-w, y, -h], [-w, y, h], [w, y, h], [w, y, -h]], w * 0.022, amber, { sides: 4 });
    for (const s of sides) t.lamp(s * w, y, h, w * 0.03, warm);
  }
  for (const s of sides) k.truss([s * w, from, h], [s * w, to, h], w * 0.09, steel, { bays: frames * 3 });
}

/** Four masts of gold leaf, a hull with a waist, and a gallery in the stern for those who own her. */
function windjammer(k: StationKit, t: HullTools) {
  const { use, coat, steps, lamp, lit, bell, sketched } = t;
  const bare = !use, skin = bare ? primer : coat;
  loft(k, [[-214, 20, 19, 9, 0.5], [-196, 25, 23, 6, 0.55], [-120, 29, 24, 0], [0, 31, 25, -2], [110, 27, 23, 0], [176, 17, 18, 6, 0.7], [214, 7, 11, 13, 0.8], [232, 1.6, 4, 18, 0.9]], skin);
  // Two lines of gold, and the deck between them.
  for (const s of sides) {
    k.pipe([[s * 20.4, -214, 20], [s * 27.4, -120, 15], [s * 29.4, 0, 13.4], [s * 25.4, 110, 15], [s * 14.5, 180, 19], [s * 2, 232, 22]], 1.5, bare ? steel : gold, { sides: 5 });
    if (!sketched) k.pipe([[s * 25.6, -190, -3], [s * 29.4, -110, -8], [s * 31.2, 0, -9], [s * 27.3, 108, -7], [s * 16.6, 178, 1]], 0.9, bare ? steel : cream, { sides: 4 });
    // Ports, lit: her officers dine on this side, and on the other.
    for (let i = 0; i < 26; i++) { const y = -178 + i * 12.4; lit(s * (29.1 - 0.00042 * (y - 4) ** 2), y, 2, 3, 3.4, 2.4, bare ? dark : warm); }
    // Cargo hangs below the waterline, if there were any water.
    for (let i = 0; i < 7; i++) {
      const y = -138 + i * 41;
      k.capsule([s * 17, y, -31], 'y', 11.5, 37, bare ? steel : [white, 0x3f9f83, 0xd9563c, 0xe2b23f][(i + (s > 0 ? 2 : 0)) % 4], { head: 0.5, steps: steps(18) });
      k.lathe([s * 17, y, -31], 'y', [[11.8, -2], [11.8, 2]], bare ? iron : gold, { steps: steps(16) });
      k.tube([s * 15, y, -24], [s * 14, y, -18], 1.8, steel, { sides: 5 });
    }
  }
  // Deckhouses, hatches, and the wheelhouse aft.
  k.pod(0, -178, 34, 34, 52, 18, bare ? iron : cream, { round: 0.35 });
  lit(0, -178, 36, 34.6, 44, 4, bare ? dark : warm);
  k.pod(0, -186, 48, 24, 28, 12, bare ? iron : white, { round: 0.45 });
  lit(0, -178, 50, 24.6, 10, 4, bare ? dark : flame);
  for (const y of [-96, 4, 96]) {
    k.pod(0, y, 24, 30, 44, 9, bare ? iron : cream, { round: 0.3 });
    if (!bare) for (let i = 0; i < 4; i++) k.box(0, y - 15 + i * 10, 29, 22, 6, 1, [0x3f9f83, white, 0xd9563c, 0xe2b23f][i]);
  }
  // The stern gallery: three rows of windows and nobody who pays looks out of them.
  for (let row = 0; row < 3; row++) k.box(0, -215.5, 2 + row * 8, 36 - row * 2, 2, 4.4, bare ? dark : warm, 0, bare ? 0 : 1.3);
  k.pod(0, -214, 29, 42, 7, 4, bare ? iron : gold, { round: 0.5 });
  for (const s of sides) k.ball(s * 21, -215, 34, 2.8, bare ? dark : 0xffe0a0, bare ? 0 : 2);
  for (const [x, z, n] of [[-12, -12, 6.6], [12, -12, 6.6], [0, -15, 8]]) bell(x, -214, z, n);
  // The bowsprit, and a lady who has seen better ports.
  k.tube([0, 222, 18], [0, 292, 42], 2.2, bare ? steel : gold, { sides: 6, r2: 0.8 });
  k.pod(0, 236, 15, 5, 15, 8, bare ? iron : gold, { round: 0.9 });
  k.ball(0, 245, 20, 2.8, bare ? iron : gold);
  lamp(0, 292, 42, 2, red);
  const masts: [number, number][] = [[-122, 190], [-44, 216], [44, 206], [126, 172]];
  for (const [n, [y, tall]] of masts.entries()) {
    k.tube([0, y, 20], [0, y - 7, tall], 2.6, bare ? steel : 0xcaa56a, { sides: 8, r2: 1 });
    lamp(0, y - 7.4, tall + 2, 2, n ? warm : red);
    for (let row = 0; row < 4; row++) {
      const low = 46 + row * (tall - 52) * 0.25, high = low + (tall - 52) * 0.225, half = (66 - row * 11) * (tall / 200);
      const yard = (z: number, x: number): P => [x, y - (7 * (z - 20)) / (tall - 20) + 1.5, z];
      k.tube(yard(high, -half), yard(high, half), 1.1, bare ? steel : 0xcaa56a, { sides: 5 });
      if (bare) continue;
      // Gold leaf, a thousandth of a hair thick, and full of sunlight.
      const sail = (off: number) => [0, 0.25, 0.5, 0.75, 1].map((v) => [-1, -0.5, 0, 0.5, 1].map((u): P => {
        const z = high + (low - high) * v, [x, at] = yard(z, u * half * (1 + 0.06 * v));
        return [x, at + off + 13 * Math.sin(Math.PI * (0.12 + 0.76 * v)) * (1 - 0.55 * u * u), z];
      }));
      const tone = row === 1 && n === 1 ? coat : (row + n) % 2 ? 0xf7e6b4 : 0xf1cf7c;
      k.patch(sail(0), tone, 0.16);
      k.patch(sail(-0.6), 0xd9b25e, 0.05);
    }
    // Stays, from each masthead to the next one's foot.
    const next = masts[n + 1];
    k.tube([0, y - 7, tall - 4], next ? [0, next[0], 30] : [0, 286, 40], 0.45, bare ? iron : cream, { sides: 3 });
    if (!sketched) for (const s of sides) k.tube([0, y - 7, tall * 0.86], [s * 27, y - 18, 16], 0.45, iron, { sides: 3 });
  }
  k.tube([0, masts[0][0] - 7, masts[0][1] - 4], [0, -210, 34], 0.45, bare ? iron : cream, { sides: 3 });
  if (bare) scaffold(k, t, 62, -224, 220, 7, 44);
}

/** Half the beam, half the depth, both ends, her paint as found and after the works. */
export const companyShapes = {
  whippet: { w: 16, h: 14, stern: -38, bow: 42, paint: 0x4a5f86, fresh: 0xd8413c },
  parasol: { w: 54, h: 54, stern: -90, bow: 104, paint: 0x8a6f9a, fresh: 0xe08a3c },
  centipede: { w: 32, h: 28, stern: -148, bow: 178, paint: 0x7a6a4a, fresh: 0xc9542f },
  abacus: { w: 52, h: 24, stern: -118, bow: 120, paint: primer, fresh: 0x1f4f78 },
  windjammer: { w: 62, h: 110, stern: -230, bow: 292, paint: primer, fresh: 0x1d3a5f },
} satisfies Record<string, Shape>;
export type CompanyHull = keyof typeof companyShapes;
const ships: Record<CompanyHull, (k: StationKit, t: HullTools) => void> = { whippet, parasol, centipede, abacus, windjammer };
export const companyHull = (k: StationKit, hull: CompanyHull, t: HullTools) => ships[hull](k, t);
export const isCompanyHull = (hull: string): hull is CompanyHull => hull in companyShapes;
