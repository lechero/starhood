import { Color } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { random } from '../../lib/world/random';
import { STONE } from '../aurora/mesh';
import { rod, spread, type Span } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { lid, yard, type Yard } from '../new-species/craft-kit';
import { paint as civil } from './civil-kit';
import { foot, navy, paint, type Coat } from './navy-kit';
import { arm, begin, claws, look, on, panes, place, shift, slab, spot, truss, type Spot } from './station-kit';

// The hidden station of House Cayston, 2,400 m, our own design: a common rock.
// Only from port can one see that somebody sawed a cut into her, long enough
// for the 1,832 m of Noir Navio, who lies in it like a boat at a quay. All her
// lights are in there. She has no spindle: +X is the end where the bow of a
// guest lies, and in the cut up is +Z. Everything is in metres from the middle.
const LONG = 1200,
  BEAM = 1500,
  HIGH = 1300;
/** The cut: from its after end to its forward end, half its height, and how far in the quay wall stands. */
export const CUT = { x: [-800, 1070], half: 280, back: -300 };
/** Two smaller berths beside its after end, one over the other. */
export const BERTHS = { x: [-1050, -838], z: [140, -140], half: 62, back: 70, front: [490, 606] };
/** How far to port the axis of a guest of 1,832 m lies. Her bow is 1,050 m ahead, and she lies 18 m under the middle of the cut. */
const GUEST = 270;
export const BED = { x: 45, y: GUEST, z: -262 };
export const STORES = { x: [-560, 330], y: -205, z: -276 };

// ── The rock ────────────────────────────────────────────────────────────

const power = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
/** The rock before its lumps. The angle runs from port over the crown. */
const smooth = (x: number, a: number): Vec3 => {
  const k = Math.max(0.002, 1 - Math.abs(x / LONG) ** 5) ** 0.45;
  return [x, 700 * k * power(Math.cos(a), 0.8) + 40 * Math.sin(x / 460), 600 * k * power(Math.sin(a), 0.8)];
};
const craters = (() => {
  const roll = random('gint trax rock');
  return Array.from({ length: 120 }, (_, i) => {
    const x = (roll() * 2 - 1) * 1080,
      a = roll() * Math.PI * 2;
    return { x, a, at: smooth(x, a), r: i < 14 ? 130 + roll() * 130 : 34 + roll() * 70 };
  }).filter(({ a }) => Math.cos(a) < 0.35);
})();
function lumpy(x: number, a: number): { at: Vec3; deep: number } {
  const p = smooth(x, a),
    [u, v, w] = p.map((n) => n / 300);
  let off =
    62 * Math.sin(u * 1.3 + v * 1.1 + 0.6) * Math.cos(w * 1.2 - u * 0.7) +
    34 * Math.sin(v * 2.7 + w * 2.1 + u) * Math.sin(u * 2.6 - w * 1.9) +
    24 * Math.sin(u * 5.9 + w * 1.9) * Math.sin(v * 5.3 - u * 1.4) * Math.sin(w * 5.1 + v * 1.7) +
    15 * Math.sin(u * 12 + v * 3) * Math.sin(w * 11 - u * 2.5) * Math.sin(v * 10.3 + w * 3.6);
  let deep = 0;
  for (const c of craters) {
    const d = Math.hypot(p[0] - c.at[0], p[1] - c.at[1], p[2] - c.at[2]) / c.r;
    if (d > 1.5) continue;
    off += c.r * (0.1 * Math.exp(-22 * (d - 1.02) ** 2) - 0.32 * Math.max(0, 1 - d * d));
    deep = Math.max(deep, 1 - d);
  }
  // The lumps fade out toward both ends, where she grows thin.
  const long = Math.hypot(p[1], p[2]) || 1,
    k = 1 + (off * Math.min(1, long / 420)) / long;
  return { at: [x, p[1] * k, p[2] * k], deep };
}
// Lumps change the size of a rock, so she is measured once and drawn to the table.
const fit = (() => {
  const span = [1, 2].map((k) => {
    let [low, high] = [Infinity, -Infinity];
    for (let x = -1100; x <= 1100; x += 20)
      for (let i = 0; i < 180; i++) {
        const v = lumpy(x, (i * Math.PI) / 90).at[k];
        [low, high] = [Math.min(low, v), Math.max(high, v)];
      }
    return [low, high];
  });
  return [BEAM, HIGH].map((size, k) => ({ by: size / (span[k][1] - span[k][0]), from: (span[k][0] + span[k][1]) / 2 }));
})();
function skin(x: number, a: number) {
  const { at, deep } = lumpy(x, a);
  return { at: [x, (at[1] - fit[0].from) * fit[0].by, (at[2] - fit[1].from) * fit[1].by] as Vec3, deep };
}
export const sectionOf = (x: number) => Array.from({ length: 360 }, (_, i) => skin(x, (i * Math.PI) / 180).at.slice(1));
/** A place on the rock, with the way out of it, so many metres off the ground. */
export function ground(x: number, degrees: number, lift = 0): Spot {
  const a = (degrees * Math.PI) / 180,
    [p, q, r, t] = [skin(x, a - 0.06), skin(x, a + 0.06), skin(x - 25, a), skin(x + 25, a)].map((v) => v.at);
  const [e, f] = [q.map((v, i) => v - p[i]), t.map((v, i) => v - r[i])];
  const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
    { at } = skin(x, a),
    way = Math.sign(n[1] * at[1] + n[2] * at[2]) / Math.hypot(...n),
    u = n.map((v) => v * way) as Vec3;
  // `f` lies along the ground, as near to +X as it can.
  const ahead = [1 - u[0] * u[0], -u[0] * u[1], -u[0] * u[2]],
    far = Math.hypot(...ahead);
  return shift(spot(at, u, ahead.map((v) => v / far) as Vec3), 0, 0, lift);
}

const stone = { pale: 0x7a736b, plain: 0x5c5650, dark: 0x3f3a36, sawn: [0x6b665f, 0x625d57] };
const between = (a: number, b: number, t: number) =>
  new Color(a).lerp(new Color(b), Math.round(Math.max(0, Math.min(1, t)) * 10) / 10).getHex();

/** The rock in one skin from the upper lip of the cut round behind to the lower
 * one, two caps that close it before and behind the cut, and the sawn walls. */
function crust({ m }: Yard) {
  const { x: span, half, back } = CUT;
  const lip = (x: number, z: number) => {
    // Where the skin on the port side stands as high as the roof or the floor.
    let [low, high] = [0, Math.PI / 2];
    for (let i = 0; i < 30; i++) {
      const a = (low + high) / 2;
      if (Math.abs(skin(x, Math.sign(z) * a).at[2]) < half) low = a;
      else high = a;
    }
    return Math.sign(z) * low;
  };
  const marks = [
    ...Array.from({ length: 95 }, (_, i) => LONG * (0.75 * Math.sin((i / 94 - 0.5) * Math.PI) + 0.25 * ((i / 94) * 2 - 1))), // prettier-ignore
    ...span,
  ].sort((p, q) => p - q);
  const inside = (x: number) => Math.max(span[0], Math.min(span[1], x));
  const n = 100,
    caps = 15;
  const rows = marks.map((x) => {
    const [up, down] = [lip(inside(x), 1), lip(inside(x), -1)];
    return {
      x,
      rock: Array.from({ length: n + 1 }, (_, i) => skin(x, up + ((Math.PI * 2 + down - up) * i) / n)),
      cap: Array.from({ length: caps }, (_, i) => skin(x, down + ((up - down) * i) / (caps - 1))),
    };
  });
  const roll = random('gint trax dust');
  const lay = (cells: { at: Vec3; deep: number }[][]) =>
    m.shell(
      cells.map((row) => row.map((c) => c.at)),
      (j, i) => {
        const { at, deep } = cells[j][i],
          vein = Math.sin(at[0] / 130 + at[2] / 90) + Math.sin(at[1] / 110 - at[0] / 190) + roll() * 0.7;
        return between(between(stone.plain, stone.pale, vein / 4 + 0.4), stone.dark, deep * 1.4);
      },
      { open: true, glow: STONE },
    );
  lay(rows.map((row) => row.rock));
  const [fore, aft] = [rows.filter(({ x }) => x >= span[1]), rows.filter(({ x }) => x <= span[0])];
  lay(fore.map((row) => row.cap));
  lay(aft.map((row) => row.cap));
  for (const { rock, cap } of [rows[0], rows.at(-1)!])
    lid(m, [...rock, ...cap.slice(1, -1)].map((c) => c.at), stone.plain, STONE); // prettier-ignore

  // The sawn walls. The saw left broad bands on the roof and on the floor.
  const open = rows.filter(({ x }) => x >= span[0] && x <= span[1]);
  for (let j = 0; j + 1 < open.length; j++) {
    const [p, q] = [open[j], open[j + 1]],
      tint = stone.sawn[Math.floor((p.x + 800) / 90) % 2];
    for (const [a, c, z] of [
      [p.rock[0].at, q.rock[0].at, half],
      [p.rock[n].at, q.rock[n].at, -half],
    ] as [Vec3, Vec3, number][])
      // prettier-ignore
      m.quad([p.x, a[1], z], [q.x, c[1], z], [q.x, back, z], [p.x, back, z], tint, STONE);
    m.quad([p.x, back, -half], [q.x, back, -half], [q.x, back, half], [p.x, back, half], 0x575b5d);
  }
  for (const row of [open[0], open.at(-1)!]) {
    const edge = row.cap.map((c) => c.at),
      path = edge.map((at, i): Vec3 => {
        // The same steps along the floor, up the quay wall and out under the roof.
        const third = (caps - 1) / 3,
          t = i / third;
        if (t <= 1) return [row.x, at[1] + (back - at[1]) * t, -half];
        if (t <= 2) return [row.x, back, -half + 2 * half * (t - 1)];
        return [row.x, back + (edge.at(-1)![1] - back) * (t - 2), half];
      });
    m.patch([edge, path], stone.sawn[0], STONE);
  }
}

// ── What people built in it ─────────────────────────────────────────────

const base = look('Gint Trax', {
  plates: [0x6d6c66, 0x5f6466, 0x575b5d],
  trim: 0x4d4f50,
  frame: 0x2f3438,
  window: civil.lamp,
  lit: 0.55,
});
const old: Coat = { ...navy, plates: [0x4d4f50, 0x6d6c66], trim: 0x7d7257 };
/** The walls of the cut. On the quay wall `f` is up and `l` runs ahead. */
const wall: Spot = spot([0, CUT.back, 0], [0, 1, 0], [0, 0, 1]);
const floor = spot([0, 0, -CUT.half], [0, 0, 1]),
  roof = spot([0, 0, CUT.half], [0, 0, -1]);

function quay(y: Yard) {
  const [x0, x1] = [CUT.x[0] + 12, CUT.x[1] - 12];
  // Steel frames that hold the roof up.
  for (const x of spread(13, x0 + 20, x1 - 20)) {
    slab(y, wall, [-CUT.half, CUT.half], [x - 7, x + 7], [-1, 13], base.frame);
    for (const p of [floor, roof]) slab(y, shift(p, x, 0), [-7, 7], p === floor ? [CUT.back, 150] : [-150, -CUT.back], [-1, 11], base.frame); // prettier-ignore
  }
  // The quay: a long deck with a rail, a lit hall over it and a door every so often.
  slab(y, wall, [-64, -50], [x0, x1], [-1, 58], base.plates[0]);
  slab(y, wall, [-50, -47], [x0, x1], [50, 53], paint.rust);
  for (const x of spread(64, x0 + 4, x1 - 4)) slab(y, wall, [-50, -42], [x - 1, x + 1], [55, 57], civil.yellow); // prettier-ignore
  slab(y, wall, [-42, -40.4], [x0, x1], [55, 57], civil.yellow);
  slab(y, wall, [6, 58], [120, 620], [-1, 26], base.plates[1], { cut: 8 });
  panes(y, shift(wall, 38, 370, 26), [30, 16], [1, 0], [10, 14], base);
  panes(y, shift(wall, 17, 370, 26), [30, 16], [1, 0], [7, 5], base);
  panes(y, shift(wall, 120, 140, 0), [56, 30], [2, 26], [9, 6], { ...base, lit: 0.16 });
  for (const x of [900, 560, 180, -150, -420, -640]) {
    slab(y, wall, [-50, -8], [x - 24, x + 24], [-1, 4], base.frame);
    slab(y, wall, [-48, -12], [x - 20, x + 20], [3, 5.5], x === 560 ? civil.lamp : 0x7d7257, { glow: x === 560 ? 0.9 : 0 }); // prettier-ignore
  }
  // Lamps under the roof, one in five of them dead.
  for (const [i, x] of spread(15, x0 + 80, x1 - 80).entries())
    for (const v of [-180, 40])
      slab(y, shift(roof, x, -v), [-26, 26], [-3, 3], [-1, 13], i % 5 === 3 ? paint.recess : civil.lamp, { glow: i % 5 === 3 ? 0 : 1.7 }); // prettier-ignore

  // The boarding bridge to the bow of a guest.
  const bridge = shift(wall, -30, 600, 40);
  arm(y, bridge, GUEST - 122 - CUT.back - 40, [26, 22], base, 6);
  truss(y, shift(bridge, -20, 0), 250, [22, 18], 7, 2.4, base.frame);
  for (const side of sides)
    panes(y, spot(on(bridge, 2, side * 13, 186), [side, 0, 0], [0, 0, 1]), [15, 21], [1, 0], [10, 6], { ...base, lit: 0.9 }); // prettier-ignore

  // Clamps along the cut: they stand on the floor and hang from the roof, and
  // leave the room of a guest free.
  slab(y, shift(floor, BED.x, GUEST), [-210, 210], [-100, 100], [-2, BED.z + CUT.half], base.trim, { cut: 12 });
  const posts = [
    [760, -122, 82],
    [360, -191, 102],
    [-440, -215, 211],
    [-640, -219, 225],
  ];
  for (const [x, keel, crown] of posts)
    for (const under of [true, false]) {
      const at = shift(under ? floor : roof, x, under ? GUEST : -GUEST),
        gap = CUT.half + (under ? keel : -crown),
        post = Math.max(6, gap - 62);
      slab(y, at, [-42, 42], [-92, 92], [-1, 5], base.trim, { cut: 10 });
      slab(y, at, [-20, 20], [-46, 46], [2, post], base.plates[2], { cut: 9, cap: civil.yellow });
      claws(y, shift(at, 0, 0, post), 116, gap - post - 6, 17, base);
    }
  for (const x of STORES.x)
    slab(y, spot([x, STORES.y, STORES.z], [0, 0, 1]), [-68, 68], [-38, 38], [-6, 0], base.trim, { cut: 6 });
}

/** The two smaller berths: steel boxes let into the rock, open to port. */
function berths(y: Yard) {
  const { x, z, half, back, front } = BERTHS,
    span: Span = [x[0], x[1]],
    middle = (x[0] + x[1]) / 2;
  for (const level of z) {
    const p = spot([0, back, level], [0, 1, 0], [0, 0, 1]);
    slab(y, p, [-half, half], span, [-9, 0], 0x575b5d);
    // The mouth follows the rock, which falls away toward her after end.
    const plan = (up: number) =>
      [[x[0], back - 9], [x[1], back - 9], [x[1], front[1]], [x[0], front[0]]].map(([a, v]): Vec3 => [a, v, level + up]); // prettier-ignore
    for (const up of [half - 9, -half]) y.m.loft([plan(up), plan(up + 9)], base.trim);
    for (const i of [0, 1])
      slab(y, p, [9 - half, half - 9], i ? [x[1] - 9, x[1]] : [x[0], x[0] + 9], [-9, front[i] - back - 5], base.plates[2]); // prettier-ignore
    slab(y, p, [half - 13, half - 9], [span[0] + 30, span[1] - 30], [60, 66], civil.lamp, { glow: 1.6 });
    panes(y, shift(p, 22, middle), [8, 20], [1, 0], [10, 7], base);
    const bed = spot([middle, 250, level - half + 9], [0, 0, 1]);
    slab(y, bed, [-76, 76], [-40, 40], [-1, 6], base.frame, { cut: 8 });
    for (const end of sides) claws(y, shift(bed, end * 84, 0), 44, 46, 9, base);
  }
}

/** Where the shuttle went in: burnt ground, a black throat, and plates of the store under it bent outward. */
function hole(y: Yard) {
  const roll = random('shuttle'),
    n = 18,
    [x, a] = [250, 96];
  const ring = (reach: (i: number) => number, off: number) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const turn = (i * Math.PI * 2) / n,
        r = reach(i);
      return on(ground(x + r * Math.cos(turn), a + (r * Math.sin(turn)) / 11.5), 0, 0, off);
    });
  const deep = (r: number, off: number) => {
    const p = ground(x, a);
    return Array.from({ length: n }, (_, i) => on(p, r * Math.cos((i * Math.PI * 2) / n), -r * Math.sin((i * Math.PI * 2) / n), off)); // prettier-ignore
  };
  const jag = Array.from({ length: n }, () => roll()),
    edge = ring((i) => 44 + 12 * jag[(i * 5) % n], 7);
  y.m.shell([ring((i) => 84 + 40 * jag[i], 1), ring((i) => 66 + 12 * jag[i], 10), edge], civil.soot, { glow: STONE });
  y.m.shell([edge, deep(36, -46)], 0x221d1a, { glow: STONE });
  y.m.shell([deep(36, -46), deep(30, -120)], 0x0c0b0b);
  lid(y.m, deep(30, -120), 0x060606);
  edge.forEach((at, i) => {
    if (i % 3 === 1) return;
    const p = ground(x, a),
      lean = at.map((v, k) => v - p.o[k]),
      up = 12 + 22 * jag[i],
      next = edge[(i + 1) % n];
    const tip = at.map((v, k) => v + lean[k] * 0.3 + p.u[k] * up) as Vec3;
    y.m.quad(at, next, tip, at, i % 2 ? 0x6d6c66 : paint.rust);
  });
  for (const turn of [0.4, 2.2, 4.1]) rod(y.pen, on(ground(x, a), 34 * Math.cos(turn), 34 * Math.sin(turn), -50), on(ground(x, a), -20 * Math.cos(turn), 26 * Math.sin(turn), 14), 2.2, 0x4d4f50, { n: 5 }); // prettier-ignore
}

/** The free rings and the sensor stand on the rock, over and under the cut. */
export const RINGS: [x: number, degrees: number][] = [[640, 62], [-420, 62], [640, -62], [-420, -62]]; // prettier-ignore
export const SENSOR: [x: number, degrees: number] = [60, 58];

export function geometry() {
  begin(base);
  const y = yard(LONG * 2);
  crust(y);
  for (const level of BERTHS.z)
    y.m.cutRoom([(BERTHS.x[0] + BERTHS.x[1]) / 2, BERTHS.front[1] + 40, level], [1, 0, 0], [0, 0, 1], [0, 1, 0], BERTHS.x[1] - BERTHS.x[0] - 6, BERTHS.half * 2 - 6, BERTHS.front[1] - BERTHS.back + 60); // prettier-ignore
  const pit = ground(250, 96);
  y.m.cutRoom(pit.o, pit.f, pit.l, pit.u, 56, 56, 90);
  quay(y);
  berths(y);
  hole(y);
  for (const [x, a] of RINGS) foot(y, place(y, ground(x, a, 3)), 'S', old, 14);
  slab(y, ground(...SENSOR, 3), [-14, 14], [-9, 9], [-20, 0], base.trim, { cut: 3 });
  return y.done();
}
