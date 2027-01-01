import type { Vec3 } from '../../lib/astro/kepler';
import * as kit from '../classes/kit';
import {
  alarm,
  ash,
  at,
  bar,
  bell,
  bone,
  brass,
  cream,
  dome,
  form,
  glass,
  gold,
  gun,
  lit,
  mark,
  mast,
  onSide,
  rust,
  sash,
  searchlight,
  sides,
  signal,
  slate,
  stripe,
  tar,
  type Yard,
} from './yard';

// Everyone else at the balance points: the ships that bring what a way station
// sells and take away what it makes, and one that takes it away without asking.

const red = 0xc4322b,
  teal = 0x2c8c86,
  moss = 0x5f7a4c,
  plum = 0x7b4763,
  ochre = 0xd39a3a,
  foil = 0xe2b45a,
  frost = 0xdfeef3;

/** A box of freight: chamfered, with a frame at each end, ribs and a label. */
function crate(
  c: Yard,
  s0: number,
  s1: number,
  y: number,
  w: number,
  z0: number,
  z1: number,
  tone: number,
  label: boolean,
) {
  const dark = kit.shade(tone, -0.45),
    h = z1 - z0,
    m = (s0 + s1) / 2;
  kit.slab(c, s0, s1, y, w, z0, z1, tone, { round: 0.8, bevel: 0.5, ends: dark });
  if (!c.mid) return;
  for (const s of [s0 + 0.9, s1 - 0.9]) c.b.box(at(s), y, (z0 + z1) / 2, 1.6, w + 0.5, h + 0.5, dark);
  const ribs = c.fine ? 5 : 2;
  for (let i = 1; i <= ribs; i++)
    c.b.box(at(s0 + ((s1 - s0) * i) / (ribs + 1)), y, (z0 + z1) / 2, 0.6, w + 0.34, h + 0.34, kit.shade(tone, -0.2));
  if (label)
    for (const side of sides)
      c.b.box(at(m + 3), y + side * (w / 2 + 0.24), z0 + h * 0.56, (s1 - s0) * 0.3, 0.2, h * 0.34, cream);
}

/** The container ship: a spine with forty-eight boxes on it, a tall bridge before them and four great bells behind. */
export function clydesdale(c: Yard, number: string) {
  // The spine is a box girder with its ribs showing.
  kit.slab(c, 42, 206, 0, 7, -5, 5, gun, { round: 1.2 });
  for (let i = 0; i <= 13; i++) c.b.box(at(46 + i * 12), 0, 0, 1.6, 54, 2.2, ash);
  for (const side of sides)
    for (const z of [-1.8, 1.8]) kit.tube(c, [at(44), side * 26, z], [at(204), side * 26, z], 0.8, ash, { seg: 5 });
  const paints = [red, teal, ochre, cream, moss, plum, signal, ash, rust];
  let n = 0;
  for (let bay = 0; bay < 6; bay++) {
    const s = 50 + bay * 25.4;
    for (const tier of sides)
      for (const y of [-19.8, -6.9, 6.9, 19.8]) {
        n += 1;
        const tall = (n * 7) % 11 === 4 ? 9 : 12.6;
        const z = tier * 3.4;
        crate(
          c,
          s,
          s + 23.4,
          y,
          12,
          Math.min(z, z + tier * tall),
          Math.max(z, z + tier * tall),
          paints[(n * 5 + (n >> 2)) % paints.length],
          n % 3 === 0,
        );
      }
    // A lamp on every frame, so that the stack has an edge in the dark.
    for (const side of sides) kit.beacon(c, s - 1, side * 27, 0, bay % 2 ? 0xffb04a : cream, 1);
  }
  // Her bow: a broad wedge, painted, with the bridge standing on it.
  const bow = form(
    c,
    [
      [202, 21, 13, -14, 4],
      [212, 23, 14, -15, 3.8],
      [226, 17, 11, -12, 3.1],
      [237, 6, 4.4, -5, 2.5],
      [240, 1.4, 0.6, -1.4, 2],
    ],
    (_s, _y, z) => (z < -6 ? red : z < -4.6 ? cream : z > 12 ? slate : teal),
    { stern: gun, levels: [-6, -4.6, 12] },
  );
  kit.pillar(
    c,
    [
      { z: 12, s0: 203, s1: 220, w: 24 },
      { z: 20, s0: 204, s1: 218, w: 20 },
      { z: 23, s0: 203, s1: 219.6, w: 24 },
      { z: 27.6, s0: 202, s1: 221.6, w: 27 },
      { z: 29, s0: 202, s1: 221, w: 26 },
    ],
    (level) => (level === 2 ? glass : cream),
    { round: 4, roof: teal, glow: kit.glazed(2, 0.55) },
  );
  for (const side of sides) {
    // Wings of the bridge, from which someone can watch the boxes.
    kit.slab(c, 207, 214, side * 20, 15, 22.6, 27, cream, { round: 1.2 });
    c.b.box(at(214.3), side * 20, 25, 0.6, 12, 2, glass, 0.6);
    mark(c, number, 6.4, onSide(216, 1.4, side, bow.half), cream);
    for (let i = 0; i < 4; i++) c.b.box(at(206.4 + i * 3.4), side * 11.4, 16, 1.7, 0.7, 1.4, lit, 1.3);
  }
  mast(c, 208, 0, 29, 9);
  dome(c, 214, 0, 30, 2.4);
  // The engine room: a block with cooling fins, four bells and a flue.
  kit.slab(c, 18, 44, 0, 44, -17, 17, slate, { round: 5, bevel: 3 });
  kit.slab(c, 20, 42, 0, 30, -20.4, 20.4, teal, { round: 3 });
  for (const side of sides) {
    for (let i = 0; i < 6; i++) c.b.box(at(22.4 + i * 3.6), side * 22.4, 0, 1.4, 1.6, 26, ash);
    kit.blade(
      c,
      [
        { lead: [at(42), side * 21, 7], trail: [at(20), side * 21, 7], thick: 1.6 },
        { lead: [at(34), side * 50, 15], trail: [at(20), side * 50, 15], thick: 0.9 },
      ],
      [0, -side * 0.27, 0.96],
      bone,
      red,
    );
    kit.blade(
      c,
      [
        { lead: [at(42), side * 21, -7], trail: [at(20), side * 21, -7], thick: 1.6 },
        { lead: [at(34), side * 50, -15], trail: [at(20), side * 50, -15], thick: 0.9 },
      ],
      [0, side * 0.27, 0.96],
      bone,
      red,
    );
    for (const z of [-9, 9]) bell(c, side * 12.6, z, 7.4, { root: 20 });
    kit.beacon(c, 26, side * 50.6, 15, side > 0 ? 0xff3b30 : 0x35e08a, 1.3);
  }
}

/** The tanker: three great balls on a girder. Nobody went back to ask why it is not two. */
export function dromedary(c: Yard, number: string) {
  kit.slab(c, 30, 214, 0, 9, -24, -17, gun, { round: 1.4 });
  const rod = (a: Vec3, b: Vec3, r = 0.9, paint = ash) => kit.tube(c, a, b, r, paint, { seg: 6 });
  const R = 26,
    middles = [66, 122, 178];
  for (const side of sides) {
    rod([at(34), side * 15, -14], [at(212), side * 15, -14], 1.2);
    for (let i = 0; i < 12; i++) rod([at(36 + i * 15), side * 4, -20], [at(43.5 + i * 15), side * 15, -14], 0.7);
    for (let i = 0; i < 12; i++) rod([at(43.5 + i * 15), side * 15, -14], [at(51 + i * 15), side * 4, -20], 0.7);
  }
  middles.forEach((s, i) => {
    // White over frost, with a belt in her colors and a cap of foil towards the Sun.
    const arc = c.fine ? 22 : 12;
    kit.turn(
      c,
      0,
      4,
      Array.from({ length: arc + 1 }, (_, j) => {
        const a = (j * Math.PI) / arc;
        return [s - R * Math.cos(a), R * Math.sin(a)];
      }),
      frost,
      {
        seg: c.fine ? 40 : 22,
        coat: (v, k) =>
          Math.abs(v - s) < 4.6 ? [teal, cream, teal][i] : k % (c.fine ? 10 : 11) === 0 ? 0xc3d6de : frost,
      },
    );
    kit.turn(
      c,
      0,
      4,
      [
        [s - 5.4, R - 0.4],
        [s - 5, R + 0.9],
        [s - 3.4, R + 0.9],
        [s - 3, R],
      ],
      gun,
      { seg: c.fine ? 40 : 22 },
    );
    kit.turn(
      c,
      0,
      4,
      [
        [s + 3, R],
        [s + 3.4, R + 0.9],
        [s + 5, R + 0.9],
        [s + 5.4, R - 0.4],
      ],
      gun,
      { seg: c.fine ? 40 : 22 },
    );
    // A cradle under each, a hatch on top with a rail, and its valve in red.
    for (const side of sides)
      for (const d of [-12, 12]) rod([at(s + d), side * 14, -14], [at(s + d * 0.9), side * 17, -12.5 + 3], 1.6, gun);
    kit.spin(
      c,
      s,
      0,
      4 + R - 0.6,
      [
        [7, 0],
        [7, 2],
        [5, 3.2],
        [5, 5],
        [0, 5.6],
      ],
      gun,
    );
    kit.spin(
      c,
      s,
      0,
      4 + R + 4.6,
      [
        [1, 0],
        [1, 2.4],
        [3, 2.6],
        [3, 3.4],
        [0, 3.6],
      ],
      alarm,
    );
    kit.beacon(c, s + 5, 0, 4 + R + 4, 0xffb04a, 1.2);
    for (const side of sides) kit.beacon(c, s, side * (R + 1.4), 4, side > 0 ? 0xff3b30 : 0x35e08a, 1.2);
  });
  // Pipes from ball to ball along her back.
  for (const y of [-3, 3])
    for (let i = 0; i + 1 < middles.length; i++) {
      const a = middles[i],
        b = middles[i + 1];
      const way: Vec3[] = [
        [at(a + 5), y, 4 + R + 1.6],
        [at(a + 15), y, 4 + R + 1.6],
        [at(a + 22), y, 4 + R - 5],
        [at(b - 22), y, 4 + R - 5],
        [at(b - 15), y, 4 + R + 1.6],
        [at(b - 5), y, 4 + R + 1.6],
      ];
      for (let j = 0; j + 1 < way.length; j++) rod(way[j], way[j + 1], 1.1, y > 0 ? foil : cream);
    }
  // The crew live in front, as far from the tanks as anybody would pay for.
  const cabin = form(
    c,
    [
      [204, 11, 8, -18, 3.4],
      [212, 15, 12, -21, 3.6],
      [226, 14, 10, -19, 3.2],
      [236, 7, 3, -13, 2.6],
      [240, 1.4, -3, -7, 2],
    ],
    (_s, _y, z) => (z < -12 ? teal : z < -10.6 ? foil : cream),
    { stern: gun, levels: [-12, -10.6] },
  );
  kit.pillar(
    c,
    [
      { z: 9, s0: 208, s1: 226, w: 17 },
      { z: 11, s0: 207, s1: 228, w: 19 },
      { z: 15.6, s0: 206, s1: 230, w: 22 },
      { z: 17, s0: 206, s1: 229, w: 21 },
    ],
    (l) => (l === 1 ? glass : cream),
    { round: 4, roof: teal, glow: kit.glazed(1, 0.55) },
  );
  mast(c, 212, 0, 17, 11);
  for (const side of sides) {
    mark(c, number, 7, onSide(222, -5.4, side, cabin.half), tar);
    for (let i = 0; i < 3; i++)
      c.b.box(at(212 + i * 4.4), side * (cabin.half(212 + i * 4.4, 3) + 0.2), 3, 2.4, 0.7, 2, lit, 1.3);
  }
  // Engines on an outrigger, well clear of her tail, with foil between them and the last ball.
  kit.turn(
    c,
    0,
    -2,
    [
      [35, 0],
      [36, 20],
      [37.4, 20.6],
      [38, 20],
      [38.4, 0],
    ],
    foil,
    { seg: c.fine ? 12 : 8 },
  );
  kit.slab(c, 18, 36, 0, 30, -14, 9, gun, { round: 4, bevel: 2.4 });
  for (const side of sides) {
    kit.slab(c, 20, 32, side * 22, 18, -5, 1, ash, { round: 1.6 });
    kit.turn(
      c,
      side * 33,
      -2,
      [
        [14, 7],
        [18, 8.6],
        [34, 8.6],
        [44, 5],
        [46, 0],
      ],
      teal,
      { coat: (s) => (s > 34 ? foil : s < 19 ? gun : teal) },
    );
    bell(c, side * 33, -2, 7.6, { root: 16 });
    bell(c, side * 8, -2.4, 7, { root: 18 });
  }
}

/** The ferry: a long glass roof with a road coach under it. */
export function charabanc(c: Yard, number: string) {
  const berry = 0x9c2f45,
    wave = (s: number) =>
      -1 + 9 * Math.max(0, Math.min(1, (s - 176) / 50)) ** 2 + 5 * Math.max(0, Math.min(1, (70 - s) / 60)) ** 2;
  const hull = form(
    c,
    [
      [15, 15, 14, -14, 2.8],
      [30, 22, 18, -19, 3],
      [70, 27, 20, -21, 3.2],
      [180, 27, 20, -21, 3.2],
      [212, 22, 15, -17, 2.8],
      [230, 12.6, 7, -10, 2.4],
      [239, 2.4, -0.4, -3.4, 2],
      [240, 0.2, -1.6, -2, 2],
    ],
    (s, _y, z) => (z < wave(s) - 2 ? berry : z < wave(s) ? gold : cream),
    { stern: gun, n: c.fine ? 44 : 24, step: c.fine ? 5 : 10, levels: [(s) => wave(s) - 2, wave] },
  );
  // Three decks of windows follow her side. The middle one is a band of glass.
  for (const side of sides) {
    const edge = (s: number, z: number, lift: number): Vec3 => [at(s), side * (hull.half(s, z) + lift), z];
    const n = c.fine ? 30 : 15;
    for (let i = 0; i < n; i++) {
      const s0 = 48 + (i * 156) / n,
        s1 = s0 + (156 / n) * 0.8;
      c.b.quad(
        edge(s0, 4.4, 0.3),
        edge(s1, 4.4, 0.3),
        edge(s1, 9.4, 0.3),
        edge(s0, 9.4, 0.3),
        i % 5 === 3 ? glass : lit,
        i % 7 === 2 ? 0.5 : 1,
      );
    }
    for (let i = 0; i < n; i++) {
      const s = 58 + (i * 128) / n;
      c.b.quad(
        edge(s, -8.6, 0.3),
        edge(s + 2, -8.6, 0.3),
        edge(s + 2, -5.8, 0.3),
        edge(s, -5.8, 0.3),
        lit,
        i % 4 === 1 ? 0.3 : 1.3,
      );
    }
    mark(c, number, 8, onSide(208, -5, side, hull.half), cream);
    // Doors, with a lamp over each.
    for (const s of [84, 168]) {
      const d = (ds: number, z: number, lift: number) => edge(s + ds, z, lift);
      c.b.quad(d(-4, -15, 0.5), d(4, -15, 0.5), d(4, -4, 0.5), d(-4, -4, 0.5), slate);
      c.b.quad(d(-3, -3.2, 0.5), d(3, -3.2, 0.5), d(3, -2.4, 0.5), d(-3, -2.4, 0.5), 0x8effb0, 1.8);
    }
  }
  // The roof: ribs of cream with glass between them, lit from under.
  const vault: [number, number, number, number, number][] = [
    [52, 6, 18, 12, 2.4],
    [66, 15, 25, 12, 2.4],
    [176, 15, 25.4, 12, 2.4],
    [198, 9, 20, 10, 2.4],
    [208, 1.4, 15, 11, 2],
  ];
  const roof = form(c, vault, 0xb8d9d4, { n: c.fine ? 28 : 16, step: c.fine ? 6 : 12, glow: 0.42 });
  for (let i = 0; i <= 10; i++) {
    const s = 62 + i * 13,
      rim = roof.shape(kit.ease(vault, s)).filter(([, z]) => z > 14);
    for (const row of [rim])
      for (let j = 0; j + 1 < row.length; j++) {
        const [a, b] = [row[j], row[j + 1]];
        if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 12)
          kit.tube(c, [at(s), a[0] * 1.02, a[1] + 0.3], [at(s), b[0] * 1.02, b[1] + 0.3], 0.7, cream, {
            seg: 5,
            open: true,
          });
      }
  }
  kit.tube(c, [at(60), 0, 24], [at(68), 0, 25.6], 0.9, cream, { seg: 6 });
  kit.tube(c, [at(68), 0, 25.6], [at(176), 0, 25.9], 0.9, cream, { seg: 6 });
  kit.tube(c, [at(176), 0, 25.9], [at(206), 0, 16], 0.9, cream, { seg: 6 });
  // Trees under it: a garden is cheaper than a band.
  for (let i = 0; i < 9; i++)
    kit.spin(
      c,
      72 + i * 12,
      (i % 2 ? 1 : -1) * 5,
      17,
      [
        [0, 0],
        [3.2, 1.6],
        [3.6, 3.6],
        [0, 6],
      ],
      i % 3 ? 0x2f8a57 : 0x58a84a,
      { seg: 8 },
    );
  // The driver sits behind a windscreen that wraps right round.
  const screen = form(
    c,
    [
      [206, 15.6, 14, 4, 2.6],
      [216, 17.6, 14.4, 2, 2.6],
      [226, 13.4, 9.6, 0, 2.4],
      [233, 7, 4.4, -1, 2.2],
      [235, 0.6, 2, 0, 2],
    ],
    glass,
    { step: 4, n: c.fine ? 26 : 14, glow: 0.6 },
  );
  for (const y of [-8, 0, 8]) bar(c, screen, 208, 233, y, 0.8, cream);
  for (const side of sides) {
    c.b.box(at(228), side * 9.6, -6, 2.6, 3.6, 3.6, 0xfff3d2, 2.2);
    // Fins like those of a fast car, with an engine in the root of each.
    kit.turn(
      c,
      side * 27,
      4,
      [
        [14, 7],
        [18, 9],
        [34, 10],
        [58, 7.6],
        [72, 3],
        [76, 0],
      ],
      berry,
      { coat: (s) => (s < 20 ? gun : s > 56 && s < 62 ? gold : berry) },
    );
    bell(c, side * 27, 4, 7.8, { root: 17 });
    kit.blade(
      c,
      [
        { lead: [at(66), side * 25, 11], trail: [at(20), side * 27, 11], thick: 3 },
        { lead: [at(30), side * 37, 36], trail: [at(8), side * 38, 36], thick: 1.3 },
      ],
      [0, 0.92, -side * 0.38],
      cream,
      berry,
    );
    kit.beacon(c, 12, side * 38.4, 37, side > 0 ? 0xff3b30 : 0x35e08a, 1.6);
  }
  bell(c, 0, -3, 8.6, { root: 18 });
}

/** The heavy lifter: a back, a long neck, and four legs folded round whatever she carries. */
export function stork(c: Yard, number: string) {
  const back = form(
    c,
    [
      [20, 10, 30, 13, 3],
      [40, 14, 33, 11, 3.2],
      [150, 13, 32, 12, 3.2],
      [176, 9, 30, 13, 2.8],
      [206, 6, 24, 9, 2.6],
      [214, 5.6, 21, 7, 2.6],
    ],
    (s, _y, z) => (z > 29 ? slate : Math.floor(s / 11) % 2 && s > 128 && s < 196 ? tar : ochre),
    { stern: gun, step: c.fine ? 5.5 : 11, levels: [29] },
  );
  // Her head: a cabin that is mostly window, turned down to see the load.
  const head = form(
    c,
    [
      [204, 9, 20, 2, 3],
      [214, 13, 22, -3, 3],
      [228, 12, 18, -4, 2.8],
      [238, 5, 9, -1, 2.3],
      [240, 1, 5, 2, 2],
    ],
    (s, _y, z) => (s < 213 ? cream : z > 15 ? ochre : z > 0 ? glass : cream),
    { stern: gun, step: 3, levels: [0, 15], glow: (s, _y, z) => (s > 213 && z <= 15 && z > 0 ? 0.55 : 0) },
  );
  for (const y of [-7.6, 0, 7.6]) bar(c, head, 214, 238, y, 0.7, cream);
  searchlight(c, 222, 9.4, 25, 2.4);
  searchlight(c, 222, -9.4, 25, 2.4);
  // The load: a drum of a station with its lamps on and curtains in the windows.
  const r = 24,
    low = -14;
  kit.turn(
    c,
    0,
    low,
    [
      [58, 0],
      [58, 13],
      [60, 17],
      [66, r - 1],
      [70, r],
      [90, r],
      [90, r + 1.4],
      [95, r + 1.4],
      [95, r],
      [123, r],
      [123, r + 1.4],
      [128, r + 1.4],
      [128, r],
      [148, r],
      [152, r - 1],
      [158, 17],
      [160, 13],
      [160, 0],
    ],
    cream,
    {
      seg: c.fine ? 44 : 24,
      coat: (s) =>
        s < 60 || s > 158 ? gun : (s > 90 && s < 95) || (s > 123 && s < 128) ? teal : s < 66 || s > 152 ? bone : cream,
    },
  );
  const rows = c.fine ? 28 : 16;
  for (const [s, w] of [
    [80, 5],
    [103, 5],
    [115, 5],
    [139, 5],
  ])
    for (let i = 0; i < rows; i++) {
      const a = (i * 2 * Math.PI) / rows;
      if ((i * 7 + Math.round(s)) % 5 === 0) continue;
      const p = (ds: number, da: number): Vec3 => [
        at(s + ds),
        (r + 0.3) * Math.cos(a + da),
        low + (r + 0.3) * Math.sin(a + da),
      ];
      c.b.quad(p(-w / 2, -0.05), p(w / 2, -0.05), p(w / 2, 0.05), p(-w / 2, 0.05), (i + s) % 4 < 1 ? glass : lit, 1.2);
    }
  for (const s of [56, 161.5])
    kit.turn(
      c,
      0,
      low,
      [
        [s - 1.6, 0],
        [s - 1.6, 8],
        [s + 1.6, 8],
        [s + 1.6, 0],
      ],
      s < 100 ? alarm : ash,
      { seg: 20 },
    );
  // Legs: a hip, a knee and a padded foot that holds the drum.
  for (const s of [74, 144])
    for (const side of sides) {
      const hip: Vec3 = [at(s), side * 12, 22],
        knee: Vec3 = [at(s), side * 33, 10],
        foot: Vec3 = [at(s), side * 30, -22];
      kit.slab(c, s - 7, s + 7, side * 12, 9, 15, 29, gun, { round: 2 });
      kit.tube(c, hip, knee, 4, ochre, { seg: c.fine ? 12 : 7 });
      kit.tube(c, knee, foot, 3.4, ochre, { seg: c.fine ? 12 : 7 });
      kit.tube(c, [at(s + 6), side * 12, 18], [at(s + 6), side * 32, -4], 1.2, ash, { seg: 6 });
      kit.turn(
        c,
        side * 33,
        10,
        [
          [s - 6, 0],
          [s - 6, 5.6],
          [s + 6, 5.6],
          [s + 6, 0],
        ],
        gun,
      );
      kit.slab(c, s - 8, s + 8, side * 27, 7, -30, -18, tar, { round: 2.4 });
      c.b.box(at(s), side * 35.4, -22, 8, 1, 2, 0xffb04a, 1.9);
    }
  // Engines on booms at her four corners, clear of the load.
  for (const side of sides) {
    for (const [s, y, z, q] of [[44, 40, 22, 11]]) {
      kit.slab(c, s - 8, s + 12, side * 25, 24, z - 3, z + 3, gun, { round: 1.8 });
      kit.turn(
        c,
        side * y,
        z,
        [
          [15, q * 0.74],
          [20, q * 0.95],
          [34, q],
          [68, q],
          [84, q * 0.7],
          [92, 0],
        ],
        cream,
        { coat: (v) => (v > 70 ? ochre : v > 62 && v < 68 ? tar : v < 22 ? gun : cream) },
      );
      bell(c, side * y, z, q * 0.78, { root: 17 });
    }
    mark(c, number, 9, onSide(62, 21, side, back.half), tar);
    kit.beacon(c, 54, side * 51.6, 22, side > 0 ? 0xff3b30 : 0x35e08a, 1.6);
  }
  bell(c, 0, 21.6, 7.6, { root: 22 });
  mast(c, 60, 0, 32.4, 11, { rake: 2 });
}

/** The mail: a red dart between two engines that are far too large for her. */
export function errand(c: Yard, number: string) {
  const post = 0xcf2b26;
  const hull = form(
    c,
    [
      [30, 11, 11, -11, 2.8],
      [60, 15, 14, -14, 2.9],
      [136, 15, 14.6, -14, 2.9],
      [186, 10.6, 11, -10, 2.5],
      [222, 4.6, 5, -5.6, 2.2],
      [239.6, 0.4, 0, -1.2, 2],
    ],
    (s, _y, z) => (z < -7 ? slate : s < 40 ? gun : post),
    { stern: tar, levels: [-7] },
  );
  sash(c, hull, 62, 66, 0, gold);
  sash(c, hull, 196, 199, 0, gold);
  const seat = form(
    c,
    [
      [142, 5, 15, 8, 2.2],
      [160, 9, 21, 7, 2.3],
      [176, 9.4, 20, 5, 2.3],
      [196, 5, 11, 3, 2.1],
      [204, 0.5, 7.4, 5, 2],
    ],
    (s) => (s < 158 ? post : glass),
    { step: c.fine ? 3 : 8, n: c.fine ? 24 : 12, glow: (s) => (s < 158 ? 0 : 0.4) },
  );
  c.b.box(at(178), 0, seat.crown(178) - 2.4, 30, 1, 5, post);
  for (const side of sides) {
    // An envelope on her side: everyone knows what she brings.
    const e = (a: number, u: number): Vec3 => [
      at(116 - side * a),
      side * (hull.half(116 - side * a, 2 + u) + 0.4),
      2 + u,
    ];
    c.b.quad(e(-10, -6), e(10, -6), e(10, 6), e(-10, 6), cream);
    const f = (a: number, u: number): Vec3 => [
      at(116 - side * a),
      side * (hull.half(116 - side * a, 2 + u) + 0.8),
      2 + u,
    ];
    for (const k of sides) c.b.quad(f(k * 10, 6), f(k * 10, 4.7), f(0, -1.6), f(0, -0.2), slate);
    mark(c, number, 7, onSide(152, 1.6, side, hull.half), cream);
    // Engines longer than she is wide.
    const y = side * 37;
    kit.blade(
      c,
      [
        { lead: [at(128), side * 13, 0], trail: [at(52), side * 13, 0], thick: 8 },
        { lead: [at(112), side * 30, 0], trail: [at(48), side * 30, 0], thick: 7 },
      ],
      [0, 0, 1],
      post,
      gold,
    );
    kit.turn(
      c,
      y,
      0,
      [
        [14, 12.4],
        [18, 14.4],
        [40, 17],
        [92, 17],
        [120, 14.6],
        [134, 11.6],
        [136, 9.4],
        [130, 8],
        [128, 0],
      ],
      cream,
      {
        seg: c.fine ? 30 : 16,
        coat: (s, i) =>
          s > 126
            ? gold
            : s < 22
              ? gun
              : s > 96 && s < 104
                ? post
                : Math.floor((i / (c.fine ? 30 : 16)) * 6) % 3
                  ? cream
                  : bone,
      },
    );
    for (let i = 0; i < 5; i++)
      kit.turn(
        c,
        y,
        0,
        [
          [44 + i * 9, 17],
          [45 + i * 9, 18],
          [48 + i * 9, 18],
          [49 + i * 9, 17],
        ],
        slate,
        { seg: c.fine ? 30 : 16 },
      );
    bell(c, y, 0, 12.6, { root: 24 });
    kit.blade(
      c,
      [
        { lead: [at(70), y + side * 2, 15], trail: [at(24), y + side * 2, 15], thick: 3 },
        { lead: [at(36), y + side * 12, 36], trail: [at(12), y + side * 12, 36], thick: 1.3 },
      ],
      [0, 0.9, -side * 0.42],
      post,
      gold,
    );
    kit.beacon(c, 24, y + side * 12.4, 37, side > 0 ? 0xff3b30 : 0x35e08a, 2.2);
  }
  // The sack rides on her back.
  kit.slab(c, 68, 134, 0, 15, 13, 22, bone, { round: 3 });
  for (const s of [80, 101, 122]) c.b.box(at(s), 0, 17.6, 2.4, 15.8, 9.4, brass);
  kit.beacon(c, 101, 0, 24, 0xffb04a, 2.2);
}

/** The heavy tug: two engines and a fender. Her face is striped, so that nobody can say they did not see her. */
export function badger(c: Yard, number: string) {
  const hull = form(
    c,
    [
      [44, 24, 20, -20, 3.4],
      [66, 31, 25, -25, 3.6],
      [150, 32, 26, -26, 3.6],
      [186, 28, 23, -23, 3.3],
      [206, 21, 18, -18, 3],
      [212, 17, 15, -15, 3],
    ],
    (s, _y, z) => (z > 21 ? slate : z < -12 || s > 156 ? tar : s < 60 ? gun : ochre),
    { stern: gun, bow: gun, step: c.fine ? 4 : 8, n: c.fine ? 54 : 26, levels: [-12, 21] },
  );
  // A white blaze from her brow to her nose, and one on each cheek.
  for (const [a, b] of [
    [0.45, 0.55],
    [0.2, 0.3],
    [0.7, 0.8],
  ])
    stripe(c, hull, 158, 211, a, b, cream);
  // The pushing plate: a great rubber pad on rams.
  for (const y of [-14, 14])
    for (const z of [-11, 11])
      kit.tube(c, [at(206), y, z], [at(226), y * 1.4, z * 1.4], 4, ash, { seg: c.fine ? 12 : 7 });
  kit.slab(c, 222, 229, 0, 62, -27, 27, gun, { round: 7, bevel: 1.4 });
  kit.slab(c, 228, 239.6, 0, 58, -24, 24, tar, { round: 9, bevel: 5 });
  for (let i = 0; i < 5; i++) c.b.box(at(239.8), 0, -16 + i * 8, 0.8, 42, 2.4, slate);
  for (const side of sides)
    for (let i = 0; i < 6; i++) c.b.box(at(225.6), side * 31.2, -22.5 + i * 9, 5, 1, 4.5, i % 2 ? gold : tar);
  // The wheelhouse is set high, to look over the pad.
  kit.pillar(
    c,
    [
      { z: 24, s0: 120, s1: 176, w: 34 },
      { z: 31, s0: 122, s1: 174, w: 31 },
      { z: 40, s0: 118, s1: 180, w: 36 },
      { z: 42.6, s0: 117, s1: 181, w: 37 },
      { z: 44, s0: 122, s1: 176, w: 32 },
    ],
    (level) => (level === 1 ? glass : level === 2 ? ochre : cream),
    { round: 8, roof: slate, glow: kit.glazed(1, 0.55) },
  );
  for (const side of sides)
    for (let i = 0; i < 4; i++) c.b.box(at(128 + i * 13.4), side * 17, 35.6, 1.8, 1.8, 9.4, cream);
  for (const y of [-9, 0, 9]) c.b.box(at(177.4), y, 35.6, 4.4, 1.8, 9.4, cream);
  for (const y of [-11, 11]) searchlight(c, 172, y, 49, 3.4);
  for (const y of [-15.6, 15.6]) c.b.box(at(128), y, 46.4, 6, 3.4, 4, 0xffa030, 3.2);
  mast(c, 128, 0, 43.6, 20, { rake: 3 });
  // Two engines, each as large as her body, and a winch between them.
  for (const side of sides) {
    const y = side * 39,
      seg = c.fine ? 34 : 18;
    kit.slab(c, 62, 120, side * 27, 16, -12, 12, gun, { round: 3 });
    kit.turn(
      c,
      y,
      0,
      [
        [16, 14],
        [22, 17],
        [44, 20.6],
        [108, 20.6],
        [128, 17],
        [140, 9],
        [142, 0],
      ],
      ochre,
      {
        seg,
        coat: (s, i) =>
          s > 126
            ? slate
            : s < 24
              ? gun
              : s > 84 && s < 92
                ? cream
                : Math.floor((i / seg) * 8) % 4 === 1
                  ? 0xb9832b
                  : ochre,
      },
    );
    for (const s of [50, 70, 110])
      kit.turn(
        c,
        y,
        0,
        [
          [s - 2, 20.4],
          [s - 1.4, 22],
          [s + 1.4, 22],
          [s + 2, 20.4],
        ],
        tar,
        { seg },
      );
    bell(c, y, 0, 15.4, { root: 32 });
    mark(
      c,
      number,
      13,
      (a, u) => [at(99 - side * a), side * (39 + Math.sqrt(Math.max(0, 20.6 ** 2 - u ** 2)) + 0.5), u],
      tar,
    );
    kit.beacon(c, 120, side * 58.6, 0, side > 0 ? 0xff3b30 : 0x35e08a, 2.6);
    // Arms with hooks for anything that will not stand still.
    const elbow: Vec3 = [at(204), side * 46, 24];
    kit.tube(c, [at(178), side * 26, 16], elbow, 3, brass, { seg: 8 });
    kit.tube(c, elbow, [at(222), side * 40, 17], 2.4, brass, { seg: 8 });
    kit.spin(
      c,
      204,
      side * 46,
      24,
      [
        [0, -4],
        [4, -2.6],
        [4, 2.6],
        [0, 4],
      ],
      gun,
    );
  }
  bell(c, 0, -11, 9, { root: 46 });
  kit.tube(c, [at(86), -13, 29], [at(86), 13, 29], 7, rust, { seg: c.fine ? 18 : 10 });
  for (const y of [-14, 14]) kit.tube(c, [at(86), y - 1, 29], [at(86), y + 1, 29], 10, gun, { seg: c.fine ? 22 : 12 });
  kit.tube(c, [at(86), 0, 36], [at(46), 0, 23], 0.9, tar, { seg: 5 });
}

/** A raider. Part of her was a courier, part of her was somebody's boat, and the rest she found. */
export function pickpocket(c: Yard) {
  const soot = 0x2a2c31,
    blood = 0x8e2a22,
    scrap = [0x4a4d52, 0x6a4434, 0x3a4148, 0x75593a];
  const hull = form(
    c,
    [
      [18, 14, 12, -12, 2.9],
      [48, 20, 15, -15, 3],
      [112, 19, 16, -14, 2.7],
      [160, 14, 13, -11, 2.5],
      [204, 7, 8.4, -7, 2.2],
      [230, 2.4, 3, -3.4, 2],
      [239.6, 0.2, 0, -1, 2],
    ],
    (s, y, z) =>
      s > 188 ? blood : scrap[Math.abs(Math.floor(s / 17) * 3 + Math.floor((z + 20) / 9) * 2 + (y > 0 ? 1 : 0)) % 4],
    { stern: tar, step: c.fine ? 5 : 9 },
  );
  // Teeth round her mouth, and one long red eye.
  for (const side of sides)
    for (let i = 0; i < 5; i++) {
      const s = 196 + i * 7,
        w = hull.half(s, -1.4) + 0.4;
      c.b.quad(
        [at(s), side * w, 1],
        [at(s + 5.6), side * (hull.half(s + 5.6, -1.4) + 0.4), 1],
        [at(s + 3), side * (w + 0.5), -3.4],
        [at(s + 3), side * (w + 0.5), -3.4],
        cream,
      );
    }
  const cowl = form(
    c,
    [
      [120, 5, 17, 8, 2.3],
      [140, 10, 23, 7, 2.5],
      [162, 9, 20, 5, 2.4],
      [186, 2, 10, 5, 2],
    ],
    (s) => (s > 158 ? 0x5b1510 : soot),
    { step: c.fine ? 4 : 9, n: c.fine ? 22 : 12 },
  );
  for (const side of sides) c.b.box(at(166), side * 6.6, cowl.crown(166) - 5, 13, 2, 1.6, alarm, 2.2);
  // One big engine to port that came from a larger ship, two small ones to starboard that did not match.
  kit.slab(c, 50, 92, 29, 24, -3, 5, scrap[1], { round: 1.6 });
  kit.turn(
    c,
    44,
    1,
    [
      [14, 12],
      [20, 15],
      [70, 16],
      [104, 13],
      [112, 9],
      [116, 0],
    ],
    scrap[2],
    {
      seg: c.fine ? 26 : 14,
      coat: (s, i) => (s > 102 ? blood : s < 22 ? tar : scrap[(Math.floor(s / 15) + Math.floor(i / 5)) % 4]),
    },
  );
  bell(c, 44, 1, 12.4, { root: 22 });
  for (const z of [-9, 10]) {
    kit.tube(c, [at(60), -16, z * 0.5], [at(56), -34, z], 2.6, gun, { seg: 7 });
    kit.turn(
      c,
      -36,
      z,
      [
        [14, 6.4],
        [18, 7.6],
        [60, 8],
        [84, 6],
        [88, 0],
      ],
      z > 0 ? scrap[3] : scrap[0],
      { coat: (s) => (s < 20 ? tar : s > 78 ? blood : z > 0 ? scrap[3] : scrap[0]) },
    );
    bell(c, -36, z, 6.6, { root: 16 });
  }
  bell(c, 0, 0, 9, { root: 20 });
  // A blade to starboard, a stub to port, both notched.
  kit.blade(
    c,
    [
      { lead: [at(142), -14, 2], trail: [at(72), -17, 2], thick: 5 },
      { lead: [at(112), -52, -3], trail: [at(74), -50, -3], thick: 2.4 },
      { lead: [at(128), -66, -6], trail: [at(84), -62, -6], thick: 1 },
    ],
    [0, 0, 1],
    soot,
    blood,
  );
  kit.blade(
    c,
    [
      { lead: [at(150), 12, 2], trail: [at(112), 17, 2], thick: 4.6 },
      { lead: [at(150), 42, 8], trail: [at(122), 40, 8], thick: 1.4 },
    ],
    [0, 0, 1],
    soot,
    blood,
  );
  // Plates welded over holes, pipes outside, guns and two grapnels on their reels.
  for (const [s, y, z, w] of [
    [70, 20.6, 6, 15],
    [98, -19.8, 3, 18],
    [124, 18.6, -2, 12],
    [60, -20.6, -4, 13],
  ])
    kit.slab(c, s - w / 2, s + w / 2, y, 1.6, z - 5, z + 5, scrap[(s + w) % 4], { round: 0.5, bevel: 0.4 });
  for (const z of [11, 14]) kit.tube(c, [at(50), 9, z + 1], [at(132), 8, z + 2], 1, brass, { seg: 6 });
  kit.turret(c, 104, 0, hull.crown(104) - 1, 9, { paint: soot, trim: gun, reach: 2.2, bore: 0.15 });
  for (const side of sides) {
    kit.tube(c, [at(150), side * 15, -9], [at(192), side * 11, -10], 2.4, gun, { seg: 8 });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.6;
      const tip: Vec3 = [at(203), side * 10.6 + 5 * Math.cos(a), -10 + 5 * Math.sin(a)];
      kit.tube(c, [at(192), side * 11, -10], tip, 0.9, ash, { seg: 5 });
      kit.tube(c, tip, [at(199), side * 10.6 + 7.4 * Math.cos(a), -10 + 7.4 * Math.sin(a)], 0.8, ash, {
        r2: 0.2,
        seg: 5,
      });
    }
    kit.tube(c, [at(140), side * 10, -14], [at(140), side * 18, -14], 4.6, rust, { seg: 12 });
  }
  kit.tube(c, [at(88), 4, 15], [at(80), 5, 38], 0.8, gun, { r2: 0.3, seg: 6 });
  kit.tube(c, [at(84), -2, 15], [at(70), -8, 31], 0.6, gun, { r2: 0.2, seg: 6 });
  c.b.box(at(80), 5, 38.6, 1.6, 1.6, 1.6, alarm, 2.4);
}
