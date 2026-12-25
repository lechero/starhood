import type { Vec3 } from '../../lib/astro/kepler';
import {
  amber,
  at,
  beacon,
  bell,
  blade,
  box,
  cap,
  carbon,
  ease,
  glass,
  glazed,
  green,
  ice,
  lamp,
  mirror,
  navy,
  outline,
  pearl,
  pillar,
  pit,
  point,
  red,
  sides,
  silver,
  slab,
  slate,
  spin,
  steel,
  stencil,
  sweep,
  tube,
  turn,
  turret,
  white,
  windows,
  type Built,
  type Ctx,
  type Rib,
} from './kit';

// The Cutter, the Orbital Guard's port security craft. A stocky rounded wedge
// under a wrap-round bridge, its nose drooped to the docking collar. Wide
// thrust vanes stand out from the quarters, each with a slotted flap and a
// manoeuvring pod at its tip. A sensor bar is carried across the ship on two
// pylons, lit red to port and blue-white to starboard, and the inspection
// array hangs under the bow.

// Station, half beam, deck and keel.
const hull = [
  [20, 27.5, 11.6, -11.4],
  [32, 29.6, 12.6, -12],
  [66, 30.4, 13, -12.4],
  [110, 29, 12.6, -12],
  [150, 25.6, 11.2, -11.4],
  [186, 20, 8.8, -10.2],
  [210, 14.6, 6.4, -8.6],
  [224, 10.6, 4.8, -7.3],
  [231, 7.6, 3.7, -6.5],
  [234, 5.6, 3.1, -6],
];
const bow = 234;
const deck = (s: number) => ease(hull, s)[2],
  keel = (s: number) => ease(hull, s)[3];
// A flat keel, a flared bottom up to the chine, the beam at the belt,
// tumblehome above it and a broad coaming up to the deck. Every corner is
// rounded far enough to meet the next, so the section has no flat wall.
const section =
  (k: number) =>
  ([, half, top, bottom]: number[]) => {
    const h = top - bottom;
    return outline(
      mirror([
        [half * 0.5, bottom],
        [half * 0.95, bottom + h * 0.3],
        [half, bottom + h * 0.54],
        [half * 0.92, top - h * 0.14],
        [half * 0.66, top],
      ]),
      Math.min(5, half * 0.42),
      k,
    );
  };
// The half beam of the port side at a height, read from the section itself.
const beam = (s: number, z: number) => {
  const ring = section(3)(ease(hull, s));
  for (let i = 0; i + 1 < ring.length / 2; i++) {
    const [y0, z0] = ring[i],
      [y1, z1] = ring[i + 1];
    if (z0 <= z && z1 > z) return y0 + ((y1 - y0) * (z - z0)) / (z1 - z0);
  }
  return 0;
};
// Where the topsides lie in a section of 10k + 10 points, from the chine to
// the deck edge: port, then starboard.
const topsides = (k: number) => [
  [2 * k + 1, 4 * k + 4],
  [6 * k + 5, 8 * k + 8],
];
// How far the sash leans aft for each unit it rises.
const lean = 0.85;
// The vanes droop from the belt to the pods at their tips.
const droop = (y: number) => 1.6 - 0.22 * (Math.abs(y) - 26.5);
const tip = 50.8;

export function cutter(c: Ctx): Built {
  const { b, paint } = c;
  const engines = [-17, 17];
  const k = c.fine ? 3 : c.mid ? 2 : 1,
    shape = section(k);

  // The hull: white topsides and a pale deck over a dark line along the
  // chine, steel frames below it and a dark keel. A band of paint rings the
  // bow behind the collar.
  const livery = (s: number, y: number, z: number) => {
    const [, half, top, bottom] = ease(hull, s),
      f = (z - bottom) / (top - bottom);
    if (s < 25) return slate;
    if (f < 0.03) return Math.abs(y) < half * 0.3 ? navy : slate;
    if (f < 0.2) return steel;
    if (f < 0.32) return navy;
    if (s > 224 && s < 231) return paint;
    if (f > 0.985) return silver;
    return f > 0.9 ? pearl : white;
  };
  const shell = sweep(c, hull, shape, livery);
  cap(c, shell[0], carbon);
  cap(c, shell.at(-1)!, silver);
  for (const y of engines) bell(c, y, 10, { root: 23 });

  // The sash: a raised band of paint on each topside, cut by two planes that
  // lean aft as they rise, so its edges run straight whatever the plating.
  const sash = (from: number, to: number, tone: number) => {
    const n = Math.max(1, Math.ceil((to - from) / (c.step * 1.5)));
    for (const [first, last] of topsides(k)) {
      const rows = Array.from({ length: n + 1 }, (_, t) => {
        const edge = from + ((to - from) * t) / n;
        return Array.from({ length: last - first + 1 }, (_, j) => {
          const i = first + j;
          // The station where this point of the section meets the plane.
          let s = edge;
          for (let pass = 0; pass < 3; pass++) s = edge - lean * shape(ease(hull, s))[i][1];
          const ring = shape(ease(hull, s)),
            [y, z] = ring[i],
            ty = ring[i + 1][0] - ring[i - 1][0],
            tz = ring[i + 1][1] - ring[i - 1][1],
            out = ((Math.sign(tz * y - ty * z) || 1) * 0.25) / (Math.hypot(ty, tz) || 1);
          return { foot: point(s, y, z), top: point(s, y + tz * out, z - ty * out) };
        });
      });
      b.patch(
        rows.map((r) => r.map((p) => p.top)),
        tone,
      );
      for (const row of [rows[0], rows.at(-1)!]) b.patch([row.map((p) => p.top), row.map((p) => p.foot)], tone);
      for (const end of [0, last - first]) b.patch([rows.map((r) => r[end].top), rows.map((r) => r[end].foot)], tone);
    }
  };
  sash(140, 164, paint);
  if (c.mid) sash(131, 135.5, navy);

  // The thrust vanes: a broad vane from each quarter, a slotted flap behind
  // it to turn the wash, and a manoeuvring pod at the tip.
  for (const side of sides) {
    const up: Vec3 = [0, side * 0.215, 0.977];
    const vane: Rib[] = [
      { lead: point(98, side * 26.5, droop(26.5)), trail: point(46, side * 27, droop(27)), thick: 4.6 },
      { lead: point(84, side * 48.4, droop(48.4)), trail: point(50, side * 48.4, droop(48.4)), thick: 2.4 },
    ];
    blade(c, vane, up, pearl, paint, 0.16);
    blade(
      c,
      [
        {
          lead: point(43.5, side * 27.4, droop(27.4) - 0.2),
          trail: point(31, side * 27.4, droop(27.4) - 2.4),
          thick: 2.2,
        },
        {
          lead: point(47.5, side * 48.4, droop(48.4) - 0.2),
          trail: point(38.5, side * 48.4, droop(48.4) - 1.8),
          thick: 1.5,
        },
      ],
      up,
      paint,
      navy,
      0.2,
    );
    // The flap tracks across the slot, and two seams along the vane.
    if (c.mid)
      for (const y of [32, 39, 46])
        tube(c, point(51, side * y, droop(y) - 0.9), point(41, side * y, droop(y) - 1.6), 0.55, slate, { seg: 6 });
    if (c.fine) {
      const on = ({ lead, trail, thick }: Rib, chord: number, lift: number) =>
        lead.map((v, i) => v + (trail[i] - v) * chord + up[i] * (thick * 0.5 * lift + 0.04)) as Vec3;
      tube(c, on(vane[0], 0.5, 0.92), on(vane[1], 0.5, 0.92), 0.2, steel, { seg: 5 });
      tube(c, on(vane[0], 0.78, 0.57), on(vane[1], 0.78, 0.57), 0.2, navy, { seg: 5 });
    }

    // The pod: a nacelle with its nozzle aft and a thruster above and below.
    const y = side * tip,
      z = droop(tip),
      seg = c.fine ? 18 : c.mid ? 12 : 8;
    turn(
      c,
      y,
      z,
      c.mid
        ? [
            [91, 0],
            [89.6, 1.5],
            [86, 2.9],
            [80, 3.6],
            [75, 3.6],
            [70, 3.6],
            [46, 3.6],
            [39, 3.3],
            [35, 2.7],
          ]
        : [
            [91, 0],
            [86, 2.9],
            [80, 3.6],
            [46, 3.6],
            [35, 2.7],
          ],
      pearl,
      { seg, coat: (s) => (s > 87 ? silver : s > 70 && s < 75 ? paint : s < 44 ? steel : pearl) },
    );
    if (c.mid) {
      turn(
        c,
        y,
        z,
        [
          [35, 2.7],
          [34.2, 2.6],
          [34.2, 2.2],
        ],
        silver,
        { seg },
      );
      turn(
        c,
        y,
        z,
        [
          [34.2, 2.2],
          [37.4, 1.4],
          [37.8, 0],
        ],
        pit,
        { seg },
      );
    } else
      turn(
        c,
        y,
        z,
        [
          [35, 2.7],
          [36, 0],
        ],
        pit,
        { seg },
      );
    if (c.fine)
      for (const v of [-1, 1]) {
        spin(
          c,
          52,
          y,
          z + v * 3.15,
          [
            [1.5, 0],
            [1.6, v * 1],
            [1.25, v * 1],
          ],
          silver,
          { seg: 10 },
        );
        spin(
          c,
          52,
          y,
          z + v * 3.15,
          [
            [1.25, v * 1],
            [0.9, v * 0.3],
            [0, v * 0.3],
          ],
          pit,
          { seg: 10 },
        );
      }
  }

  // The deckhouse abaft the bridge.
  pillar(
    c,
    [
      { z: 10.8, s0: 62, s1: 131, w: 27 },
      { z: 15, s0: 64, s1: 131, w: 25.4 },
      { z: 16.6, s0: 67, s1: 130, w: 22 },
    ],
    (level) => (level ? pearl : white),
    { roof: pearl },
  );
  windows(c, () => 13, 70, 124, 13.3, 12, { size: 1.2 });
  if (c.fine) {
    b.box(at(84), 0, 16.7, 22, 9, 0.2, navy);
    for (let i = 0; i < 6; i++) b.box(at(75.4 + i * 3.44), 0, 16.86, 1.3, 7.6, 0.2, slate);
    b.box(at(63.1), 0, 13.4, 1.2, 4.4, 3.4, slate);
    b.box(at(62.9), 0, 15.6, 1, 1.4, 0.5, lamp, 1.5);
  }
  if (c.mid) slab(c, 97.5, 104, 0, 10, 16.2, 18.1, steel, { round: 0.6, bevel: 0.8 });

  // The bridge: glazed all round under a brow of the operator's paint.
  pillar(
    c,
    [
      { z: 7.4, s0: 128, s1: 187.5, w: 23 },
      { z: 14.4, s0: 129, s1: 185, w: 22.4 },
      { z: 18.6, s0: 131.5, s1: 180.5, w: 20.6 },
      { z: 20.4, s0: 133, s1: 177.5, w: 19 },
      { z: 21.6, s0: 136, s1: 173, w: 15.6 },
    ],
    (level) => (level === 1 ? glass : level === 2 ? paint : level === 3 ? pearl : white),
    { roof: pearl, glow: glazed(1) },
  );
  if (c.fine) {
    // Frames across the glazing, then the class code on the roof.
    for (const y of [-3.6, 3.6]) tube(c, point(185, y, 14.4), point(180.5, y * 0.92, 18.6), 0.26, white, { seg: 4 });
    for (const side of sides)
      for (const s of [141, 152, 163, 174])
        tube(c, point(s, side * 11.2, 14.4), point(131.5 + (s - 129) * 0.875, side * 10.3, 18.6), 0.26, white, {
          seg: 4,
        });
    b.box(at(153), 0, 21.66, 12, 9, 0.1, navy);
    stencil(c, 'PC', 153, 0, 21.74, 6);
  }
  if (c.mid) {
    // A communications dome, and a searchlight over each bridge window.
    spin(
      c,
      141.5,
      0,
      21.5,
      [
        [2, 0],
        [2.2, 1],
        [1.8, 2.1],
        [0.9, 2.8],
        [0, 3],
      ],
      white,
      { seg: c.fine ? 14 : 8 },
    );
    for (const side of sides) {
      const y = side * 5.6,
        seg = c.fine ? 10 : 6;
      tube(c, point(169.6, y, 21.4), point(169.6, y, 22.6), 0.4, slate, { seg: 5 });
      turn(
        c,
        y,
        23.3,
        [
          [167.7, 0],
          [167.8, 0.6],
          [168.4, 1.3],
          [171, 1.5],
          [171.4, 1.3],
        ],
        silver,
        { seg },
      );
      turn(
        c,
        y,
        23.3,
        [
          [171.2, 1.3],
          [171.3, 0],
        ],
        lamp,
        { seg, glow: 1.7 },
      );
    }
  }

  // The sensor bar: a housing across the ship on two raked pylons, a red
  // lamp at its port end and a blue-white one to starboard.
  const ys = c.mid ? [-26.2, -25.5, -19, -12.7, -6.3, 0, 6.3, 12.7, 19, 25.5, 26.2] : [-26.2, -19, 19, 26.2],
    kb = c.fine ? 2 : 1;
  const bar = ys.map((y, j) =>
    box(8.4, 2.8, 0.8, kb, c.mid && (j === 0 || j === ys.length - 1) ? 0.6 : 0).map(([v, w]): Vec3 => [
      at(113) + v,
      y,
      28.6 + w,
    ]),
  );
  const lit = (j: number) => Math.abs(ys[j] + ys[j + 1]) > 38;
  b.shell(bar, (j, i) => (lit(j) ? (ys[j] > 0 ? red : ice) : i === 2 * kb + 1 ? carbon : white), {
    glow: (j) => (lit(j) ? 1.7 : 0),
  });
  cap(c, bar[0], ice, 1.7);
  cap(c, bar.at(-1)!, red, 1.7);
  for (const side of sides)
    blade(
      c,
      [
        { lead: point(120.5, side * 9.6, 16.2), trail: point(105.5, side * 9.6, 16.2), thick: 2.4 },
        { lead: point(117, side * 12, 28.2), trail: point(109.4, side * 12, 28.2), thick: 1.6 },
      ],
      [0, 1, 0],
      white,
      paint,
      0.16,
    );
  if (c.mid) {
    // The sensor heads along its crown and the lamps across its face.
    spin(
      c,
      113,
      0,
      29.9,
      [
        [2.3, 0],
        [2.4, 0.8],
        [1.9, 1.9],
        [1, 2.5],
        [0, 2.7],
      ],
      white,
      { seg: c.fine ? 14 : 8 },
    );
    for (const y of [-16, -9.5, -3.2, 3.2, 9.5, 16])
      b.box(at(117.3), y, 28.6, 0.5, 2.4, 1, Math.abs(y) < 4 ? lamp : y > 0 ? red : ice, 1.5);
  }
  if (c.fine)
    for (const side of sides) {
      spin(
        c,
        113,
        side * 9.5,
        29.9,
        [
          [1.4, 0],
          [1.4, 1.2],
          [1, 1.6],
          [0, 1.6],
        ],
        slate,
        { seg: 10 },
      );
      b.box(at(112.4), side * 15.6, 30.3, 3.4, 2.4, 0.9, navy);
      tube(c, point(110.6, side * 19, 29.8), point(110, side * 19, 33.4), 0.16, silver, { seg: 5 });
    }

  // The after deck: the boarding skiff in its cradle between two vents.
  if (c.mid) {
    const z = deck(44) + 2.6;
    turn(
      c,
      0,
      z,
      [
        [30.6, 0],
        [31.4, 1.6],
        [34, 2.8],
        [38, 3.2],
        [51, 3.2],
        [55, 2.7],
        [57, 1.5],
        [57.4, 0],
      ],
      white,
      {
        seg: c.fine ? 14 : 8,
        squash: 0.82,
        coat: (s) => (s > 38 && s < 51 ? paint : white),
      },
    );
    for (const s of [37, 51.5])
      slab(c, s - 1, s + 1, 0, 8, deck(s) - 0.4, deck(s) + 1.3, steel, { round: 0.4, bevel: 0.3 });
    if (c.fine) b.box(at(47), 0, z + 2.5, 5, 2.6, 0.4, glass, 0.42);
    for (const side of sides) {
      b.box(at(43), side * 11.5, deck(43) + 0.08, 20, 6, 0.3, navy);
      if (c.fine)
        for (let i = 0; i < 6; i++) b.box(at(35 + i * 3.2), side * 11.5, deck(43) + 0.3, 1.2, 5.2, 0.3, slate);
    }
  }

  // The patrol gun on the foredeck, a hatch before it and the docking
  // collar on the nose.
  if (c.mid) {
    turret(c, 203, 0, deck(203) - 0.25, 2.8, { reach: 1.6, barrels: 1, paint: pearl, trim: slate, bore: 0.15 });
    spin(
      c,
      217,
      0,
      deck(217) - 0.3,
      [
        [2.2, 0],
        [2.2, 0.7],
        [1.7, 1],
        [0, 1],
      ],
      steel,
      { seg: c.fine ? 12 : 8 },
    );
  }
  const nose = (deck(bow) + keel(bow)) / 2;
  turn(
    c,
    0,
    nose,
    [
      [bow - 0.6, 4.5],
      [bow + 2.8, 4.5],
      [bow + 3.6, 3.9],
      [bow + 3.6, 3.1],
      [bow + 1.8, 3.1],
    ],
    silver,
  );
  turn(
    c,
    0,
    nose,
    [
      [bow + 2, 3.1],
      [bow + 2.2, 0],
    ],
    navy,
  );
  if (c.fine) {
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4 + Math.PI / 8;
      b.box(at(bow + 3.6), 3.5 * Math.cos(a), nose + 3.5 * Math.sin(a), 0.5, 0.7, 0.7, amber);
    }
    for (const side of sides) for (const s of [194, 209]) b.box(at(s), side * 3.6, deck(s) + 0.2, 1.6, 0.9, 0.9, amber);
  }

  // The inspection array under the bow: a scanner pod on a pylon, its eye
  // forward, between two emitter panels.
  if (c.mid) {
    const z = -15.6,
      seg = c.fine ? 14 : 8;
    blade(
      c,
      [
        { lead: point(213, 0, keel(213) + 0.8), trail: point(195, 0, keel(195) + 0.8), thick: 3.2 },
        { lead: point(211, 0, z + 1), trail: point(199, 0, z + 1), thick: 2.2 },
      ],
      [0, 1, 0],
      slate,
    );
    turn(
      c,
      0,
      z,
      [
        [194.4, 0],
        [195.4, 1.6],
        [198.4, 2.7],
        [203, 2.7],
        [206, 2.7],
        [211, 2.7],
        [214.6, 2.2],
      ],
      pearl,
      {
        seg,
        coat: (s) => (s > 203 && s < 206 ? paint : pearl),
      },
    );
    turn(
      c,
      0,
      z,
      [
        [214.6, 2.2],
        [216.3, 1.5],
        [217, 0],
      ],
      ice,
      { seg, glow: 1.1 },
    );
    for (const side of sides) {
      blade(
        c,
        [
          { lead: point(211.5, side * 1.8, z - 0.3), trail: point(198, side * 1.8, z - 0.3), thick: 1 },
          { lead: point(210, side * 10.5, z - 3.6), trail: point(199.5, side * 10.5, z - 3.6), thick: 0.6 },
        ],
        [0, side * 0.355, 0.935],
        navy,
        paint,
        0.14,
      );
      if (c.fine)
        for (const y of [4, 6.3, 8.6]) b.box(at(204.8), side * y, z - 0.8 - (y - 1.8) * 0.379, 8, 1, 0.3, ice, 1.1);
    }
  }

  // Lit ports along the topsides, clear of the vanes and the sash.
  windows(c, (s) => beam(s, 5.2), 36, 116, 5.2, 18, { size: 1.1 });
  windows(c, (s) => beam(s, 1.6), 170, 208, 1.6, 8, { size: 1, skip: 3 });

  // The keel fairing and a ventral hatch.
  slab(c, 54, 122, 0, 9, -13.8, -11, slate, { round: 1.1, bevel: 2.4 });
  if (c.mid)
    spin(
      c,
      170,
      0,
      keel(170) + 0.2,
      [
        [3.4, 0],
        [3.4, -0.9],
        [2.5, -1.3],
        [0, -1.3],
      ],
      steel,
    );
  if (c.fine) {
    for (let i = 0; i < 6; i++) b.box(at(62 + i * 10.4), 0, -13.85, 6, 3.6, 0.3, i === 2 ? paint : navy);
    // Thruster ports at the belt, and the towing hatch between the bells.
    for (const side of sides)
      for (const s of [28, 218]) {
        const z = keel(s) + (deck(s) - keel(s)) * 0.54;
        b.box(at(s), side * (beam(s, z) - 0.1), z, 2.6, 0.6, 1.6, pit);
      }
    b.box(at(19.8), 0, 1, 0.5, 5, 8, slate);
    for (const z of [-2.2, 4.2]) b.box(at(19.6), 0, z, 0.5, 3.6, 0.6, amber);
  }

  // Red to port and green to starboard on the pods, and a white light on
  // the bow.
  const lights = sides.map((side) => beacon(c, 60, side * (tip + 3.8), droop(tip), side > 0 ? red : green));
  beacon(c, 230, 0, deck(230) + 0.3, ice, 0.8);
  return { engines, lights };
}
