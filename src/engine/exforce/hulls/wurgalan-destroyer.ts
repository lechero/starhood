import { Vector3 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { HullBuilder, ball, both, curve, ease, finish, maser, stops, tube, turned, U, type P3 } from '../parts';
import { gauge } from '../docking';
import { fittings, panel, rounded, slanted } from '../kit-bosphuraq';
import {
  arm,
  barb,
  bladder,
  bone,
  clay,
  dock,
  dusk,
  hollow,
  ink,
  lilac,
  mauve,
  onArm,
  plum,
  putty,
  sleeves,
  suckers,
  thruster,
  violet,
  whitehot,
  wine,
  type Arm,
} from '../kit-wurgalan';

// The Wurgalan destroyer: an octopus swimming backwards. A round body leads
// with one feeler stretched out before it. Two eyes bulge at the neck, and
// seven drive arms trail behind. The seventh is longer than the rest and
// rides over the keel line, as the seventh limb of its builders does when
// they run. At 240 m she is a small ship: one deck is fifteen thousandths.
const m = 1000 / 240;

// Station, half width, height above the middle, depth below it, middle.
const mantle = [
  [90, 1, 1, 1, -5],
  [92, 15, 13, 13, -5],
  [100, 33, 29, 29, -5],
  [122, 61, 53, 51, -3],
  [160, 86, 75, 70, 0],
  [212, 104, 91, 84, 2],
  [272, 109, 95, 87, 3],
  [330, 100, 87, 79, 3],
  [385, 81, 71, 64, 2],
  [430, 63, 55, 52, 0],
  [462, 57, 51, 49, 0],
  [492, 63, 57, 55, 0],
  [522, 62, 56, 54, 0],
  [540, 52, 48, 46, 0],
];
const skin = bladder((s) => ease(mantle, s).slice(1) as [number, number, number, number], 2.1);

// The arms: the angle round the keel line, the station where the drive ends,
// how far the arm swings out, its thickness at the root and the drive's size.
const turn = (2 * Math.PI) / 7;
const limbs = [
  { angle: Math.PI / 2, end: 1000, swing: 124, thick: 27, drive: 20 },
  { angle: Math.PI / 2 - turn, end: 872, swing: 122, thick: 22, drive: 16.5 },
  { angle: Math.PI / 2 - 2 * turn, end: 916, swing: 136, thick: 23.5, drive: 17.5 },
  { angle: Math.PI / 2 - 3 * turn, end: 842, swing: 116, thick: 22, drive: 16.5 },
];
function limb(k: number, side: number): Arm {
  const { angle, end, swing, drive } = limbs[k],
    long = end - drive * 2.5 - 486;
  // Distance along, distance out, and a slow wave round the keel line.
  const way = [
    [0, 42, 0],
    [0.1, 58, 0],
    [0.27, swing * 0.9, 0.06],
    [0.44, swing, 0.09],
    [0.62, swing * 0.8, 0],
    [0.79, swing * 0.56, -0.1],
    [0.92, swing * 0.55, -0.1],
    [1, swing * 0.56, -0.1],
  ];
  return arm(
    way.map(([t, r, w]): P3 => {
      const a = angle + (k ? w : 0) * (k % 2 ? 1 : -1);
      return [486 + long * t, side * r * Math.cos(a), r * Math.sin(a) * 0.94];
    }),
    4,
  );
}
// The address on the body of the ray at an angle round the keel line. Seven
// longerons run down the body, one to the root of each arm.
const rays = [2, 1.4286, 0.8571, 0.2857];

// A round port, a lamp with a lip, laid on the body.
function port(b: HullBuilder, s: number, u: number, side: number, r: number, lit: number) {
  const o = new Vector3(...skin(s, u, side)),
    n = new Vector3(...skin(s, u, side, 1)).sub(o).normalize();
  const f = new Vector3(1, 0, 0).addScaledVector(n, -n.x).normalize(),
    v = new Vector3().crossVectors(n, f);
  const disc = (grow: number, lift: number) =>
    Array.from({ length: 7 }, (_, i): Vec3 => {
      const a = (i * 2 * Math.PI) / 7,
        p = o.clone().addScaledVector(n, lift * U).addScaledVector(f, Math.cos(a) * r * grow * U).addScaledVector(v, Math.sin(a) * r * grow * U);
      return [p.x, p.y, p.z];
    });
  b.skin([disc(1.5, -0.5), disc(1.4, 5), disc(1, 5), disc(0.95, 4.1)], clay, ink);
  b.skin([disc(0.96, 4.2), disc(0.5, 4.5)], lit, lit, 1.6);
}

// Kristang plate, for the ship the Achakai stole.
const moss = 0x4e5a42,
  slime = 0x39432f,
  pitch = 0x2a3029,
  clan = 0xa3301f;

function build(stolen: boolean) {
  const b = new HullBuilder(),
    muzzles: Vec3[] = [];

  // The body, dark, under a patchwork of plates.
  b.skin(
    stops(mantle, 20).map((s) => Array.from({ length: 28 }, (_, i) => skin(s, ((i + 0.5) * 4) / 28, 1))),
    dusk,
    ink,
  );
  const shades = [plum, wine, plum, mauve, plum, wine, plum, clay, plum, mauve, wine, plum, plum];
  const bands = [[104, 128], [132, 176], [181, 236], [241, 296], [301, 350], [355, 396], [401, 430]];
  both((side) => {
    let n = side > 0 ? 3 : 0;
    // Three sectors between the longerons, and half of the one on the keel.
    for (const [r, [u0, u1]] of [[0.02, 0.255], [0.315, 0.825], [0.888, 1.397], [1.46, 1.965]].entries())
      for (const [j, [s0, s1]] of bands.entries()) {
        const cuts = r && j > 0 && j < 6 ? [u0, u0 + (u1 - u0) * ((j + r) % 2 ? 0.42 : 0.58), u1] : [u0, u1];
        for (let i = 0; i + 1 < cuts.length; i++, n++)
          panel(b, skin, [s0, s1], [cuts[i] + 0.008, cuts[i + 1] - 0.008], side, shades[(n * 5 + r) % shades.length], {
            lift: [1.4, 2.6 + ((n * 7) % 5) * 0.8],
            rim: ink,
            fore: slanted(((i + j) % 2 ? 1 : -1) * 4),
            aft: slanted(((i + j) % 2 ? 1 : -1) * 4),
            step: 24,
            cols: 3,
          });
      }
  });
  // The longerons, with a lamp at every frame.
  for (const [i, u] of rays.entries())
    for (const side of i ? [-1, 1] : [1]) {
      const run = stops(mantle, 26, 98, 486).map((s): P3 => {
        const [, y, z] = skin(s, u, side, 2.4);
        return [s, y / U, z / U];
      });
      tube(b, run, [3, 5, 5.6, 5.6, 5.4, 6], clay, { n: 5 });
      for (let j = 0; j < 7; j++) {
        const s = 146 + j * 36;
        // The docking collar stands on the uppermost one.
        if (!i && s > 236) continue;
        b.quad(skin(s, u - 0.017, side, 8), skin(s + 9, u - 0.017, side, 8), skin(s + 9, u + 0.017, side, 8), skin(s, u + 0.017, side, 8), j % 3 ? violet : lilac, 1.5);
        if (j < 6) panel(b, skin, [s + 14, s + 26], [u - 0.07, u + 0.07], side, putty, { lift: 8.4, rim: ink, cols: 2, step: 20 });
      }
    }
  // The nose: a ring of seven teeth round a lens.
  turned(b, 0, -5, [[108, 40], [98, 35], [93, 29], [92, 23], [95, 20], [97, 12]], wine, { n: 28, squash: 0.88, cap: hollow });
  turned(b, 0, -5, [[96, 13], [92, 11], [89, 6], [88, 1]], violet, { n: 18, squash: 0.88, glow: 1.1 });
  for (let i = 0; i < 7; i++) {
    const a = Math.PI / 2 + i * turn,
      [c, d] = [Math.cos(a), Math.sin(a) * 0.88];
    tube(b, [[112, 48 * c, -5 + 48 * d], [94, 34 * c, -5 + 34 * d], [82, 17 * c, -5 + 17 * d]], [6, 5, 0.8], bone, { n: 6 });
  }

  // Mends: odd plates bolted over the seams, no two sides alike.
  const mends: [number, number, number, number, number, number][] = [
    [140, 172, 0.96, 1.22, 1, putty],
    [214, 256, 1.12, 1.36, 1, clay],
    [262, 312, 0.42, 0.68, 1, bone],
    [322, 372, 1.0, 1.24, 1, putty],
    [246, 286, 1.52, 1.74, 1, clay],
    [150, 200, 1.5, 1.72, -1, clay],
    [226, 270, 0.92, 1.14, -1, putty],
    [284, 336, 1.14, 1.38, -1, wine],
    [342, 384, 0.5, 0.78, -1, bone],
  ];
  const bolts = (s0: number, s1: number, u0: number, u1: number, side: number, lift: number) => {
    for (const f of [0.12, 0.5, 0.88])
      for (const v of [0.1, 0.9]) {
        const s = s0 + (s1 - s0) * f,
          u = u0 + (u1 - u0) * v;
        b.quad(skin(s - 1.6, u - 0.014, side, lift), skin(s + 1.6, u - 0.014, side, lift), skin(s + 1.6, u + 0.014, side, lift), skin(s - 1.6, u + 0.014, side, lift), ink);
      }
  };
  for (const [s0, s1, u0, u1, side, paint] of mends) {
    panel(b, skin, [s0, s1], [u0, u1], side, paint, { lift: 6.6, rim: ink, fore: slanted(4), aft: slanted(-5), step: 24, cols: 3 });
    bolts(s0 + 3, s1 - 3, u0, u1, side, 7);
  }

  // Gills: louvres lit from inside, behind the widest part of the body.
  both((side) => {
    for (let i = 0; i < 5; i++) {
      panel(b, skin, [384 + i * 9, 389 + i * 9], [0.44, 0.76 - i * 0.02], side, violet, { lift: 4.6, glow: 1, cols: 3, aft: rounded(5), fore: rounded(5) });
      panel(b, skin, [389 + i * 9, 392.5 + i * 9], [0.4, 0.79 - i * 0.02], side, clay, { lift: [9, 5], rim: ink, cols: 3, aft: rounded(5), fore: rounded(5) });
    }
  });

  // The eyes: a ball in a lidded socket, with a level slit of light.
  both((side) => {
    const [s, y, z] = [418, 66, 36],
      globe = 23;
    turned(b, side * (y - 8), z - 3, [[s - 62, 3], [s - 42, 16], [s - 14, 25], [s + 12, 25], [s + 32, 15], [s + 50, 3]], wine, { n: 18 });
    ball(b, s - 3, side * y, z, globe, hollow, { n: 18 });
    const lid = (grow: number, from: number, to: number, paint: number) =>
      b.patch(
        Array.from({ length: 7 }, (_, j) => {
          const e = from + ((to - from) * j) / 6;
          return Array.from({ length: 13 }, (_, i): Vec3 => {
            const a = 0.15 + (i * (Math.PI - 0.3)) / 12,
              r = globe * grow;
            return [200 - (s - 3 - r * Math.cos(a)) * U, side * (y + r * Math.sin(a) * Math.cos(e)) * U, (z + r * Math.sin(a) * Math.sin(e)) * U];
          });
        }),
        paint,
      );
    lid(1.13, 0.2, 1.75, mauve);
    lid(1.1, -0.2, -1.5, plum);
    const slit = (grow: number, half: number, lit: number, glow: number, reach: number) =>
      b.patch(
        [-half, half].map((e) =>
          Array.from({ length: 13 }, (_, i): Vec3 => {
            const a = Math.PI / 2 + (reach * (i - 6)) / 6,
              r = globe * grow;
            return [200 - (s - 3 - r * Math.cos(a)) * U, side * (y + r * Math.sin(a) * Math.cos(e)) * U, (z + r * Math.sin(a) * Math.sin(e)) * U];
          }),
        ),
        lit,
        glow,
      );
    slit(1.02, 0.17, violet, 1.3, 1.2);
    slit(1.035, 0.07, whitehot, 1.9, 0.95);
  });

  // Ports in sevens, the way the Wurgalan count.
  both((side) => {
    for (let i = 0; i < 7; i++) {
      port(b, 190 + i * 15, 0.75 + 0.03 * Math.sin((i * Math.PI) / 6), side, 3, i % 3 === 1 ? whitehot : lilac);
      port(b, 288 + i * 12, 1.32 - i * 0.012, side, 2.6, i % 3 === 1 ? whitehot : lilac);
    }
  });

  // The feeler, jointed, with a sensor in its club. It reaches over the bow
  // as the grip on a Wurgalan's forehead does.
  const feeler = curve([[158, 0, 66], [128, 0, 80], [96, 0, 94], [62, 0, 94], [32, 0, 82], [12, 0, 74]], 6);
  tube(b, feeler, [13, 9.5, 7.5, 6.5, 5.5, 5], wine, { n: 10 });
  for (let i = 2; i < feeler.length - 5; i += 3) {
    const [s, , z] = feeler[i],
      [s1, , z1] = feeler[i + 1];
    tube(b, [[s, 0, z], [s1, 0, z1]], [10.4 - i * 0.16, 11 - i * 0.18], i % 2 ? clay : mauve, { n: 10 });
  }
  turned(b, 0, 72, [[40, 3], [30, 9], [18, 12.5], [10, 12], [5, 9.5], [4, 7.4], [6, 6.6]], plum, { n: 16, squash: 0.8 });
  turned(b, 0, 72, [[5.6, 6.8], [2, 5.4], [0, 1.4]], violet, { n: 14, squash: 0.8, glow: 1.5 });
  both((side) => tube(b, [[28, side * 9, 72], [14, side * 17, 68], [3, side * 13, 65]], [3, 2.4, 0.7], bone, { n: 6 }));

  // Rows of small windows on the crew decks, and what the yard bolted on.
  both((side) => {
    for (const [u, first, n] of [[1.06, 176, 14], [0.98, 182, 13], [0.5, 200, 11], [1.62, 176, 7]] as const)
      for (let i = 0; i < n; i++) {
        if (i % 5 === 3) continue;
        const s = first + i * 10;
        b.quad(skin(s, u - 0.012, side, 6), skin(s + 5, u - 0.012, side, 6), skin(s + 5, u + 0.012, side, 6), skin(s, u + 0.012, side, 6), (i + n) % 4 ? lilac : whitehot, 1.5);
      }
  });
  const yard = [putty, bone, mauve, dusk, hollow, lilac, clay];
  fittings(b, skin, [176, 372], [0.94, 1.3], m * 0.8, 6, 3, 5.5, yard);
  fittings(b, skin, [180, 360], [1.5, 1.8], m * 0.8, 4, 5, 5.5, yard);
  fittings(b, skin, [170, 370], [0.34, 0.76], m * 0.8, 6, 12, 5.5, yard);
  fittings(b, skin, [180, 340], [0.06, 0.22], m * 0.8, 4, 8, 5, yard);

  // Four masers in ball mounts on the shoulders, and barbs for defence.
  both((side) => {
    for (const u of [1.16, 0.56]) {
      const [, y, z] = skin(168, u, side, 4),
        d = Math.hypot(y, z);
      muzzles.push(maser(b, 168, y / U, z / U, 14, [y / d, z / d], mauve, dusk, violet));
    }
    for (const [s, u] of [[322, 1.6], [300, 0.14], [366, 1.12], [140, 1.7], [206, 0.14]]) barb(b, skin, s, u, side, 5.4);
  });

  // The docking cup on the crown, just ahead of the neck.
  dock(b, 330, 102, gauge(240));
  // The funnel under the neck: a duct, a lip and a grid of vanes in its throat.
  tube(b, [[378, 0, -54], [414, 0, -68], [456, 0, -76], [480, 0, -83.5]], [10, 19, 18, 20], wine, { n: 14, cap: hollow });
  const mouth = (f: number, r: number): Vec3[] =>
    Array.from({ length: 18 }, (_, i): Vec3 => {
      const a = (i * Math.PI) / 9,
        [c, d] = [Math.cos(a) * r, Math.sin(a) * r];
      return [200 - (480 + f * 0.95 + d * 0.3) * U, c * U, (-83.5 - f * 0.31 + d * 0.95) * U];
    });
  b.shell([mouth(-4, 20), mouth(6, 23), mouth(14, 24.5), mouth(17, 23.5), mouth(16, 21), mouth(4, 17), mouth(3, 0.1)], (j) => [plum, clay, bone, clay, ink, violet][j], { glow: (j) => (j === 5 ? 0.9 : 0) });
  for (const v of [-10, 0, 10]) {
    const half = Math.sqrt(19 ** 2 - v * v);
    for (const [y0, z0, y1, z1] of [[-half, v, half, v], [v, -half, v, half]] as const) {
      const p = (y: number, z: number, f: number): P3 => [480 + f * 0.95 + z * 0.3, y, -83.5 - f * 0.31 + z * 0.95];
      tube(b, [p(y0, z0, 11), p(y1, z1, 11)], 1.3, dusk, { n: 4 });
    }
  }
  for (const s of [430, 448]) tube(b, [[s, 0, -68 - (s - 414) * 0.2], [s + 6, 0, -69.4 - (s - 414) * 0.2]], 21.4, plum, { n: 14 });

  // The crown of the arms: heavy hoops round the neck, and between the roots
  // the hub with the ship's heart in it.
  for (const [s, r, thick, paint] of [[466, 59, 6, clay], [482, 62, 7.5, plum], [526, 62, 8, wine]]) {
    const path = Array.from({ length: 29 }, (_, i): P3 => {
      const a = (i * 2 * Math.PI) / 28;
      return [s, (r + 4) * Math.cos(a), r * 0.92 * Math.sin(a)];
    });
    tube(b, path, thick, paint, { n: 7 });
    // Jacks between the arms draw the hoop tight.
    for (let i = 0; i < 7; i++) {
      const a = Math.PI / 2 + (i + 0.5) * turn,
        put = (ds: number, q: number): P3 => [s + ds, (r + 4 + q) * Math.cos(a), (r + q) * 0.92 * Math.sin(a)];
      if (paint !== plum) tube(b, [put(-thick * 1.3, thick * 0.5), put(thick * 1.3, thick * 0.5)], thick * 0.62, putty, { n: 6 });
    }
  }
  turned(b, 0, 0, [[532, 50], [560, 46], [574, 36], [576, 31], [568, 27], [568, 22]], wine, { n: 28, squash: 0.94, cap: hollow });
  turned(b, 0, 0, [[570, 21], [582, 17], [590, 9], [593, 1]], violet, { n: 18, glow: 1.3 });
  for (let i = 0; i < 7; i++) {
    const a = Math.PI / 2 + (i + 0.5) * turn;
    tube(b, [[560, 42 * Math.cos(a), 40 * Math.sin(a)], [588, 34 * Math.cos(a), 32 * Math.sin(a)], [606, 14 * Math.cos(a), 13 * Math.sin(a)]], [6, 5, 1], bone, { n: 6 });
  }

  // Seven arms. The dark core bends, and the sleeves slide over each other.
  const arms: { a: Arm; k: number; side: number }[] = limbs.flatMap((_, k) => (k ? [1, -1] : [1]).map((side) => ({ a: limb(k, side), k, side })));
  for (const { a, k, side } of arms) {
    const { thick, end, drive } = limbs[k];
    const girth = (t: number) => thick * (1 - 0.52 * t);
    const bare = stolen && k === 2 && side < 0;
    tube(b, a.path, [0, 0.33, 0.66, 1].map((t) => girth(t) * 0.84), ink, { n: 8 });
    if (bare) {
      // One arm lost its armour, and the wreckers ran pipes along the bone.
      for (const angle of [-0.9, 0, 0.9, 2.4, -2.4])
        for (let i = 0; i < 12; i++) {
          const f = (t: number): P3 => {
            const [x, y, z] = onArm(a, t, angle, girth(t) * 1.02);
            return [(200 - x) / U, y / U, z / U];
          };
          tube(b, [f(0.04 + i * 0.07), f(0.075 + i * 0.07), f(0.11 + i * 0.07)], angle ? 2.2 : 3.4, angle ? moss : clan, { n: 5 });
        }
    } else
      sleeves(b, a, k ? 11 : 14, girth, (i) => (stolen && (k === 1 || (k === 3 && side > 0)) ? [moss, slime][i % 2] : [plum, wine, mauve, plum, clay, wine, plum][(i * 3 + k * 2 + (side > 0 ? 1 : 0)) % 7]));
    suckers(b, a, k ? 11 : 14, girth);
    const [, y, z] = a.path.at(-1)!;
    thruster(b, end - drive * 0.35, y, z, drive, bare ? pitch : putty, bare ? { glow: 0xff3b20, core: 0xffd0a0 } : {});
  }
  // The web between the arms at the root: a skirt of armour cut in a curve.
  const order = [0, 1, 2, 3].map((k) => arms.find((a) => a.k === k && a.side > 0)!.a);
  const mirrored = [1, 2, 3].map((k) => arms.find((a) => a.k === k && a.side < 0)!.a);
  const round = [...order, ...mirrored.reverse()];
  round.forEach((a, i) => {
    const c = round[(i + 1) % 7],
      cols = 6,
      rows = 5;
    const place = (j: number, v: number, bulge: number): Vec3 => {
      const f = v / cols,
        reach = 0.4 * (1 - 0.5 * Math.sin(Math.PI * f) ** 0.8),
        t = 0.03 + (reach * j) / rows;
      const p = a.frame(t).p.lerp(c.frame(t).p, f),
        r = Math.hypot(p.y, p.z),
        // Chords fall short of the ring, so push the middle back out.
        grow = 1 + (0.11 * Math.sin(Math.PI * f)) + bulge / r;
      return [p.x, p.y * grow, p.z * grow];
    };
    const sheet = (bulge: number) => Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: cols + 1 }, (_, v) => place(j, v, bulge)));
    const outer = sheet(1.1),
      inner = sheet(-0.6);
    b.patch(outer, i % 2 ? wine : dusk);
    b.patch(inner, ink);
    b.patch([outer[rows], inner[rows]], clay);
  });

  if (stolen) refit(b);
  return finish(b, muzzles);
}

// What the Achakai bolted on: a slab-plated brow, cheek plates, a red slash
// and a rack of flares, none of it straight.
function refit(b: HullBuilder) {
  const plates: [number, number, number, number, number, number][] = [
    [116, 204, 1.36, 1.92, 1, moss],
    [124, 210, 1.4, 1.92, -1, slime],
    [210, 300, 1.5, 1.88, 1, slime],
    [216, 290, 1.5, 1.9, -1, moss],
    [236, 330, 0.8, 1.0, 1, moss],
    [222, 340, 0.76, 1.0, -1, slime],
    [346, 402, 1.1, 1.4, -1, moss],
    [140, 226, 0.12, 0.42, 1, slime],
    [146, 220, 0.12, 0.46, -1, moss],
  ];
  for (const [s0, s1, u0, u1, side, paint] of plates) {
    panel(b, skin, [s0, s1], [u0, u1], side, paint, { lift: [9, 13], rim: pitch, fore: slanted(side * 14), aft: slanted(-10), step: 30, cols: 3 });
    for (const f of [0.14, 0.5, 0.86])
      for (const v of [0.12, 0.88]) {
        const [s, u] = [s0 + (s1 - s0) * f, u0 + (u1 - u0) * v];
        b.quad(skin(s - 2.4, u - 0.018, side, 13.6), skin(s + 2.4, u - 0.018, side, 13.6), skin(s + 2.4, u + 0.018, side, 13.6), skin(s - 2.4, u + 0.018, side, 13.6), pitch);
      }
  }
  panel(b, skin, [236, 262], [1.02, 1.92], 1, clan, { lift: 14.4, rim: pitch, fore: slanted(46), aft: slanted(46), cols: 6 });
  panel(b, skin, [270, 280], [1.02, 1.92], 1, clan, { lift: 14.4, rim: pitch, fore: slanted(46), aft: slanted(46), cols: 6 });
}

export const model: ShipModel = {
  geometry: () => build(false),
  skin: { seams: 0.75, plates: [11, 5], gloss: 0.85, sheen: 0x9a5cff },
  glow: 0xa05cff,
  drives: [
    [0, 29.5, 26, -196],
    [23, 13.9, 21, -145],
    [30.2, -3.6, 22, -163],
    [8.9, -23, 21, -133],
  ],
  close: [
    { label: 'Eye', pose: [40, 28, 12, 2.35, 1.12, 130] },
    { label: 'Drive arms', pose: [-93, 0, 11, 4.0, 1.2, 190] },
  ],
  guns: { name: 'Maser cannons', bolt: 'pulse', color: 0xb98cff },
  states: [
    { id: 'wurgalan', label: 'Wurgalan service' },
    { id: 'achakai', label: 'Kristang colours', geometry: () => build(true) },
  ],
};
