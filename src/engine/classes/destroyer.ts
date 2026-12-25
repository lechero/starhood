import type { Vec3 } from '../../lib/astro/kepler';
import {
  amber,
  at,
  beacon,
  bell,
  blade,
  cap,
  carbon,
  ease,
  glass,
  glazed,
  glazing,
  green,
  ice,
  mirror,
  navy,
  outline,
  pearl,
  pillar,
  pit,
  plate,
  point,
  red,
  shade,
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
  type Corner,
  type Ctx,
  type P2,
  type Rib,
} from './kit';

// The Destroyer, the Mars Navy's gunship. A slab-sided citadel with heavy
// shoulders carries the drives and the island. Ahead of the island the deck
// opens into a trench, and from the split the trench runs clean through the
// keel, so the bow ends in two armoured prongs. The rail bed lies along the
// trench under its brace hoops, whatever is mounted on it.

// Station, half beam, deck, keel and half the width of the trench.
const hull = [
  [21, 28.2, 12.4, -12.4, 6.4],
  [29, 29.2, 13.6, -13.2, 6.4],
  [64, 29.2, 14, -13.6, 6.4],
  [108, 27.6, 14, -13.4, 6.4],
  [132, 26, 10.6, -12, 6.4],
  [178, 23, 9.8, -10.2, 6.4],
  [212, 20, 8.8, -8.6, 6.4],
  [232, 17, 7.6, -6.4, 7],
  [239, 15.4, 6.6, -5, 8.2],
];
const beam = (s: number) => ease(hull, s)[1],
  deck = (s: number) => ease(hull, s)[2],
  keel = (s: number) => ease(hull, s)[3];
// The trench opens in the deck at the fork and through the keel at the
// split. The gun lies on its axis above the trench floor.
const fork = 114,
  split = 178,
  axis = 7.6,
  floor = 3.2,
  trench = 6.4;
// A flat keel, a flared chine, an upright belt and a chamfered shoulder. Two
// marks on the belt bound the recognition band.
const keelAt = 0.56,
  deckAt = 0.7,
  chine = 0.24,
  belt = 0.24,
  band = [0.5, 0.76];
const walls = (half: number, top: number, bottom: number): Corner[] => {
  const low = bottom + (top - bottom) * chine,
    high = top - (top - bottom) * belt;
  return [
    [half, low],
    [half, low + (high - low) * band[0], 0],
    [half, low + (high - low) * band[1], 0],
    [half, high, 1.3],
  ];
};
const section =
  (k: number) =>
  ([, half, top, bottom]: number[]) =>
    outline(mirror([[half * keelAt, bottom, 3], ...walls(half, top, bottom), [half * deckAt, top, 1.3]]), 2.4, k);
// One side of the forebody: the same walls, cut off at the trench. Its keel
// and deck edges meet those of the citadel at the fork.
const [, forkHalf] = ease(hull, fork);
const inKeel = (forkHalf * keelAt - trench) / (forkHalf - trench),
  inDeck = (forkHalf * deckAt - trench) / (forkHalf - trench);
const prong =
  (k: number, side: number) =>
  ([, half, top, bottom, gap]: number[]) =>
    outline(
      [
        [gap, bottom, 0.7],
        [gap + (half - gap) * inKeel, bottom, 3],
        ...walls(half, top, bottom),
        [gap + (half - gap) * inDeck, top, 1.3],
        [gap, top, 0.7],
      ],
      2.4,
      k,
    ).map(([y, z]): P2 => [side * y, z]);
// The middle of the deck that runs along each side of the trench.
const walk = (s: number) => {
  const [, half, , , gap] = ease(hull, s);
  return gap + (half - gap) * inDeck * 0.5 - 0.3;
};
// Where the belt lies in a section of the citadel, below and above the band,
// and the shoulder over it: port, then starboard.
const strakes = (k: number): [number, number][] => [
  [2 * k + 1, 2 * k + 2],
  [2 * k + 3, 2 * k + 4],
  [6 * k + 9, 6 * k + 10],
  [6 * k + 7, 6 * k + 8],
];
const shoulders = (k: number): [number, number][] => [
  [3 * k + 4, 3 * k + 5],
  [5 * k + 6, 5 * k + 7],
];
// The same two strakes of the belt in a section of a prong.
const foreStrakes = (k: number): [number, number][] => [
  [3 * k + 2, 3 * k + 3],
  [3 * k + 4, 3 * k + 5],
];

// A sponson on each shoulder: station, reach beyond the wall, top and bottom.
const sponson = [
  [86, 0.3, 2.4, -1.4],
  [97, 6, 4.8, -4.8],
  [119, 6.4, 4.8, -4.8],
  [129, 4.2, 4, -3.6],
  [137, 0.3, 2, -1],
];
// The brace hoops along the rail bed.
const hoops = Array.from({ length: 8 }, (_, i) => 141 + i * 11.3);

export function destroyer(c: Ctx): Built {
  const { b, paint, battery, module } = c;
  const engines = [-17, 17];
  const k = c.fine ? 4 : c.mid ? 2 : 1,
    step = c.fine ? 5 : c.mid ? 12 : 60,
    seg = c.fine ? 16 : c.mid ? 8 : 6,
    planking = shade(slate, 0.12);

  // The hull: pale walls over a dark flare and keel, the band between its
  // marks, dark decks and the trench darker still. The tips wear the paint.
  const livery = (s: number, y: number, z: number) => {
    const [, half, top, bottom, gap] = ease(hull, s),
      off = Math.abs(y),
      f = (z - bottom) / (top - bottom),
      t = (f - chine) / (1 - chine - belt);
    if (s < 27) return slate;
    if (s > fork && off < gap + 0.8) return navy;
    if (f < 0.035) return navy;
    if (f < chine) return slate;
    if (t < band[0]) return silver;
    if (t < band[1]) return s > 44 ? paint : steel;
    if (f > 0.96 && off < (s > fork ? gap + (half - gap) * inDeck : half * deckAt) - 0.6) return planking;
    return s > 226 ? paint : pearl;
  };
  const citadel = sweep(c, hull, section(k), livery, { step, to: fork });
  cap(c, citadel[0], carbon);
  cap(c, citadel.at(-1)!, navy);
  for (const side of sides) {
    const fore = sweep(c, hull, prong(k, side), livery, { step, from: fork });
    cap(c, fore.at(-1)!, slate, 0, c.mid ? 1 : 0);
    if (c.mid) beacon(c, 239.6, side * 11.8, 1, ice, 0.7);
  }
  // The keel strake. Its crown is the floor of the trench as far as the split.
  const strake = sweep(
    c,
    hull,
    ([, , , bottom, gap]) =>
      outline(
        [
          [-gap - 0.3, bottom - 0.6],
          [gap + 0.3, bottom - 0.6],
          [gap + 0.3, floor],
          [-gap - 0.3, floor],
        ],
        0.5,
        1,
      ),
    (_s, _y, z) => (z > 0 ? carbon : slate),
    { from: 38, to: split },
  );
  cap(c, strake[0], slate);
  cap(c, strake.at(-1)!, carbon);
  for (const y of engines) bell(c, y, 11, { root: 25 });

  for (const side of sides) {
    // A sponson on the shoulder, the band carried across its face.
    const pod = sweep(
      c,
      sponson,
      ([s, reach, top, bottom]) => {
        const wall = beam(s),
          out = wall + reach,
          h = top - bottom;
        return outline(
          [
            [wall - 2, top],
            [out - 0.9, top],
            [out, top - 0.9],
            [out, bottom + h * 0.52],
            [wall + reach * 0.25, bottom],
            [wall - 2, bottom],
          ],
          0.8,
          c.fine ? 2 : 1,
        ).map(([y, z]): P2 => [side * y, z]);
      },
      (s, _y, z) => {
        const [, , top, bottom] = ease(sponson, s),
          t = (z - bottom) / (top - bottom);
        return t > 0.97 ? planking : t > 0.88 ? pearl : t > 0.5 ? (s > 98 && s < 128 ? paint : pearl) : steel;
      },
      { step },
    );
    cap(c, pod[0], steel);
    cap(c, pod.at(-1)!, steel);

    // Four angular radiators in a cross about the drives, a heat pipe glowing
    // along each face.
    const fins: [Rib[], Vec3][] = [
      [
        [
          { lead: point(68, side * 24.2, 10.2), trail: point(27, side * 24.6, 9.9), thick: 3 },
          { lead: point(63, side * 32.4, 19.9), trail: point(26, side * 32.4, 19.9), thick: 1.9 },
          { lead: point(52, side * 38, 26.4), trail: point(30, side * 38, 26.4), thick: 0.9 },
        ],
        [0, -side * 0.761, 0.648],
      ],
      [
        [
          { lead: point(62, side * 23, -9.5), trail: point(28, side * 23, -9.2), thick: 2.6 },
          { lead: point(57, side * 29.4, -16.1), trail: point(27.4, side * 29.4, -16.1), thick: 1.7 },
          { lead: point(48, side * 33.6, -20.3), trail: point(31, side * 33.6, -20.3), thick: 0.8 },
        ],
        [0, side * 0.707, 0.707],
      ],
    ];
    for (const [ribs, up] of fins) {
      blade(c, c.mid ? ribs : [ribs[0], ribs[2]], up, shade(slate, -0.14), paint);
      if (!c.fine) continue;
      for (const [chord, lift] of [
        [0.4, 0.99],
        [0.62, 0.8],
        [0.8, 0.53],
      ])
        for (const face of sides) {
          const on = ({ lead, trail, thick }: Rib) =>
            lead.map((v, i) => v + (trail[i] - v) * chord + up[i] * face * (thick * 0.5 * lift + 0.05)) as Vec3;
          tube(c, on(ribs[0]), on(ribs[2]), 0.28, amber, { glow: 0.7, seg: 4, open: true });
        }
    }
  }

  // The island: a broad house across the citadel, an after house, and the
  // bridge tower glazed round its second storey, under a tripod mast.
  pillar(
    c,
    [
      { z: 13.2, s0: 57, s1: 112, w: 32 },
      { z: 16.5, s0: 58, s1: 111, w: 30.6 },
      { z: 17.6, s0: 60.4, s1: 108.6, w: 27.4 },
    ],
    (level) => (level ? silver : pearl),
    { roof: planking, round: 3 },
  );
  pillar(
    c,
    [
      { z: 17.4, s0: 62, s1: 75, w: 14 },
      { z: 20.2, s0: 63, s1: 74.4, w: 12.4 },
    ],
    silver,
    { roof: steel, round: 2 },
  );
  pillar(
    c,
    [
      { z: 17.4, s0: 76, s1: 106, w: 20 },
      { z: 19.4, s0: 76.6, s1: 105.4, w: 19.2 },
      { z: 22.2, s0: 78.6, s1: 102.8, w: 17.2 },
      { z: 23.2, s0: 79.4, s1: 101.8, w: 16.4 },
      { z: 24.2, s0: 82, s1: 98.6, w: 13.4 },
    ],
    (level) => (level === 1 ? glass : level === 3 ? silver : pearl),
    { roof: pearl, glow: glazed(1), round: 2.4 },
  );
  tube(c, point(85, 0, 24), point(85, 0, 30.8), 0.55, silver);
  if (c.mid) {
    for (const side of sides) tube(c, point(80.6, side * 5.4, 23), point(85, 0, 28.4), 0.3, steel, { seg: 6 });
    slab(c, 84.4, 85.6, 0, 12, 27.4, 28.3, white, { round: 0.3, bevel: 0.2 });
    spin(
      c,
      85,
      0,
      30.5,
      [
        [0.1, 0],
        [1.3, 0.4],
        [1.6, 1.1],
        [1.2, 1.8],
        [0.1, 2.1],
      ],
      white,
    );
    beacon(c, 85, 0, 32.9, white, 0.7);
    spin(
      c,
      68.5,
      0,
      20.1,
      [
        [0.5, 0],
        [0.7, 1.3],
        [3, 2.3],
        [3.2, 2.7],
        [0.6, 1.8],
        [0, 1.8],
      ],
      white,
    );
    // The fire control gallery looks down the rail.
    glazing(c, 111.1, 111.5, 0, 20, 15.2, 1.1);
    windows(c, () => 15.55, 63, 107, 15.2, 12, { size: 0.9 });
    windows(c, beam, 60, 84, 5.3, 7);
    windows(c, beam, 146, 172, 3.2, 7, { size: 0.9 });
  }
  if (c.fine) {
    b.box(at(92.4), 0, 24.26, 10.4, 7.6, 0.1, navy);
    stencil(c, 'DD', 92.4, 0, 24.36, 5.5);
    for (const side of sides) {
      b.box(at(100), side * 11.6, 17.9, 5, 2, 0.7, slate);
      b.box(at(66), side * 10.6, 17.9, 6, 3.4, 0.6, slate);
    }
  }

  // The guns: a twin mount aft of the island and one under the forefoot,
  // then a mount on each sponson, one each side of the trench and one under
  // the quarters.
  turret(c, 41, 0, deck(41) - 0.2, 3.8, { aim: -1, reach: 1.6 });
  if (c.mid) {
    turret(c, 150, 0, keel(150) - 0.5, 3.2, { normal: [0, -1], reach: 1.5, paint: steel, trim: navy });
    for (const side of sides) turret(c, 110, side * (beam(110) + 3.1), 4.65, 2.3, { reach: 1.6 });
  }
  if (c.fine) {
    turret(c, 66, 0, keel(66) - 0.5, 3, { normal: [0, -1], aim: -1, reach: 1.4, paint: steel, trim: navy });
    for (const side of sides) turret(c, 139, side * walk(139), deck(139) - 0.15, 2.6, { reach: 1.5 });
  }

  // The reinforced mount under the island and the rail bed that runs from it
  // to the gap between the prongs, tied across the open trench.
  slab(c, 113, 123.5, 0, 12.2, floor - 0.4, 12.6, silver, { round: 1.3, bevel: 1.2 });
  slab(c, 120, 227, 0, 6, 1, floor + 0.7, steel, { round: 0.6, bevel: 1.2 });
  for (const s of hoops.filter((s) => s > split))
    if (c.mid) slab(c, s - 1, s + 1, 0, 2 * trench + 0.6, 1.4, 3.4, slate, { round: 0.5, bevel: 0 });
    else b.box(at(s), 0, 2.4, 2, 2 * trench + 0.6, 2, slate);
  if (c.mid) {
    turn(
      c,
      0,
      axis,
      [
        [123.3, 3.7],
        [124.4, 3.7],
        [124.4, 2.7],
        [123, 2.7],
      ],
      steel,
      { seg },
    );
    turn(
      c,
      0,
      axis,
      [
        [123.9, 2.7],
        [123.8, 0],
      ],
      pit,
      { seg },
    );
  }
  // The brace hoops, each stayed to both walls of the trench.
  hoops.forEach((s, i) => {
    if (!c.mid || (!c.fine && i % 2)) return;
    turn(
      c,
      0,
      axis,
      [
        [s - 0.9, 2.5],
        [s - 0.9, 4.3],
        [s + 0.9, 4.3],
        [s + 0.9, 2.5],
        [s - 0.9, 2.5],
      ],
      pearl,
      { seg },
    );
    for (const side of sides) b.box(at(s), side * 5.3, axis, 1.2, 2.8, 1.6, slate);
    if (!c.fine) return;
    b.box(at(s), 0, axis + 4.5, 2.4, 2.6, 0.7, slate);
    for (const side of sides) b.box(at(s + 5.6), side * (trench - 0.05), deck(s + 5.6) - 1.6, 1.6, 0.3, 0.6, ice, 1.5);
  });

  if (battery === 'mac') {
    // The accelerator: a breech drum against the mount, the rail through
    // every hoop, a coil between each pair and the muzzle between the prongs.
    turn(
      c,
      0,
      axis,
      [
        [122.5, 3.6],
        [124.5, 4.6],
        [127, 4.6],
        [131, 4.6],
        [134, 4.6],
        [136.4, 3.5],
        [137, 2.5],
      ],
      steel,
      { seg, coat: (s) => (s > 127 && s < 131 ? paint : steel) },
    );
    turn(
      c,
      0,
      axis,
      c.mid
        ? [
            [136, 2.5],
            [223.5, 2.5],
            [224.5, 3.2],
            [230.6, 3.4],
            [231.6, 3],
            [231.6, 2.1],
            [228, 1.9],
          ]
        : [
            [136, 2.5],
            [231, 2.5],
          ],
      navy,
      { seg, coat: (s) => (s > 224 ? silver : navy) },
    );
    turn(
      c,
      0,
      axis,
      c.mid
        ? [
            [228.2, 1.9],
            [228.4, 0],
          ]
        : [
            [231, 2.5],
            [231.2, 0],
          ],
      pit,
      { seg },
    );
    if (c.mid)
      hoops.slice(0, -1).forEach((s, i) => {
        const m = s + 5.65;
        turn(
          c,
          0,
          axis,
          [
            [m - 2.4, 2.5],
            [m - 2, 3.1],
            [m + 2, 3.1],
            [m + 2.4, 2.5],
          ],
          i % 3 === 1 ? paint : pearl,
          { seg },
        );
      });
    if (c.fine)
      for (let j = 0; j < 4; j++) {
        const a = (j * Math.PI) / 2 + Math.PI / 4,
          y = 2.75 * Math.cos(a),
          z = axis + 2.75 * Math.sin(a);
        tube(c, point(137, y, z), point(223.6, y, z), 0.42, silver, { seg: 6 });
      }
  } else if (battery === 'torpedo') {
    // A boxed launcher over the forward hoops, fed from the mount: four
    // mouths at its face and a loading hatch over each pair of tubes.
    turn(
      c,
      0,
      axis,
      [
        [123, 2.3],
        [146.5, 2.3],
      ],
      slate,
      { seg },
    );
    slab(c, 146, 224, 0, 10.6, floor + 0.3, 12.4, steel, { round: 1.2, bevel: 1, ends: carbon });
    for (const y of c.mid ? [-2.5, 2.5] : [])
      for (const z of [5.9, 10]) {
        turn(
          c,
          y,
          z,
          [
            [224.1, 1.75],
            [225.4, 1.75],
            [225.4, 1.3],
            [223.6, 1.3],
          ],
          silver,
          { seg: c.fine ? 14 : 8 },
        );
        turn(
          c,
          y,
          z,
          [
            [224.4, 1.3],
            [224.3, 0],
          ],
          pit,
          { seg: c.fine ? 14 : 8 },
        );
      }
    for (let i = 0; i < 5; i++) {
      const s = 156 + i * 14;
      b.box(at(s), 0, 12.46, 10, 7.6, 0.3, navy);
      if (c.mid) b.box(at(s - 4.4), 0, 12.58, 1.2, 7.6, 0.2, amber);
      if (c.fine) for (const side of sides) b.box(at(s + 7), side * 5.36, 8, 1, 0.3, 7, slate);
    }
  }

  // The fitted module: on the belt, the decks or the drives.
  const after = deck(41);
  if (module === 'Plating') {
    const armour = { lift: 0.8, rim: silver };
    for (const span of strakes(k))
      for (const [from, to] of [
        [32, 57],
        [59, 84],
      ])
        plate(c, hull, section(k), from, to, span, white, armour);
    for (const span of shoulders(k))
      for (const [from, to] of [
        [72, 83],
        [85, 96],
        [98, 109],
      ])
        plate(c, hull, section(k), from, to, span, white, armour);
    for (const side of sides)
      for (const span of foreStrakes(k))
        for (const [from, to] of [
          [139, 157],
          [159, 177],
          [181, 203],
          [205, 226],
        ])
          plate(c, hull, prong(k, side), from, to, span, white, armour);
  }
  if (module === 'Screen')
    for (const side of sides) {
      // A projector on each wing of the house and each side of the trench,
      // and an emitter rail along the shoulder of each prong.
      for (const [s, y, z] of [
        [66, 10.8, 17.5],
        [164, walk(164), deck(164)],
      ]) {
        tube(c, point(s, side * y, z - 0.3), point(s, side * y, z + 4.6), 1, steel, {
          r2: 0.6,
          seg: c.mid ? 8 : 4,
          open: !c.mid,
        });
        spin(
          c,
          s,
          side * y,
          z + 4.2,
          [
            [0.1, 0],
            [1.5, 0.5],
            [2, 1.5],
            [1.5, 2.5],
            [0.1, 3],
          ],
          ice,
          { glow: 1.7, seg: c.fine ? 14 : c.mid ? 8 : 6 },
        );
        if (c.mid)
          spin(
            c,
            s,
            side * y,
            z + 3.7,
            [
              [1.1, 0],
              [2.4, 0.5],
              [2.4, 0.9],
              [1.1, 0.9],
            ],
            silver,
            { seg: c.fine ? 14 : 8 },
          );
      }
      const rim = (s: number) => point(s, side * (2 * walk(s) - trench - 0.7), deck(s) + 0.2);
      tube(c, rim(184), rim(226), 0.5, ice, { glow: 1.7, seg: c.mid ? 6 : 4, open: !c.mid });
    }
  if (module === 'Magazine')
    for (const side of sides) {
      // An armoured block of missile cells each side of the trench.
      const y = side * walk(163),
        z = deck(177);
      slab(c, 149, 177, y, 7.6, z - 0.8, z + 2, pearl, { round: 0.7, bevel: 0.8 });
      b.box(at(163), y, z + 2.04, 25.6, 6.6, 0.12, navy);
      if (c.mid)
        for (let i = 0; i < 6; i++)
          for (const row of sides)
            b.box(at(152.5 + i * 4.2), y + row * 1.65, z + 2.16, 3.2, 2.6, 0.24, i % 3 === 2 ? amber : white);
    }
  if (module === 'Decoys')
    for (const side of sides)
      for (const s of [31, 50]) {
        // Launcher boxes on the after deck, six tubes to a box.
        slab(c, s - 5, s + 5, side * 12.8, 8.4, deck(s - 5) - 0.6, after + 3.8, paint, { round: 0.7, bevel: 0.6 });
        if (c.mid)
          for (const u of [-3, 0, 3])
            for (const v of [-1.9, 1.9]) b.box(at(s + u), side * 12.8 + v, after + 3.86, 2, 2.4, 0.2, pit);
      }
  if (module === 'Baffles') {
    // Slatted exhaust baffles on the after deck and a cowl round each bell.
    for (const side of sides) {
      slab(c, 25, 56, side * 12.8, 9.6, deck(25) - 0.6, after + 2.4, navy, { round: 0.8, bevel: 1.4 });
      if (c.mid) for (let i = 0; i < 7; i++) b.box(at(28.5 + i * 4), side * 12.8, after + 2.5, 2.2, 7.6, 0.24, slate);
    }
    for (const y of engines)
      turn(
        c,
        y,
        0,
        [
          [23.5, 12.3],
          [11, 13.2],
          [5, 12.5],
          [5, 11.7],
          [11, 12.5],
          [23.5, 11.5],
        ],
        shade(navy, -0.1),
        { seg: c.fine ? 24 : c.mid ? 12 : 8 },
      );
  }

  if (c.fine) {
    // The mount's stripe, hatches on the decks and warning marks by the muzzle.
    b.box(at(118.4), 0, 12.66, 6, 8, 0.14, paint);
    for (const side of sides) {
      for (const s of [188, 200]) b.box(at(s), side * walk(s), deck(s) + 0.06, 6, 4.4, 0.2, s === 200 ? paint : navy);
      for (const s of [33, 48]) b.box(at(s), side * 12.8, deck(s) + 0.05, 7, 6, 0.2, navy);
      // A guard line along each lip of the trench.
      for (let s = 147; s < 226; s += 10) b.box(at(s), side * (trench + 1.5), deck(s) + 0.05, 7, 0.5, 0.3, silver);
      for (const s of [36, 48]) b.box(at(s), side * (beam(s) + 0.05), -2.9, 5, 0.5, 2.8, pit);
      // Docking skids each side of the strake.
      slab(c, 72, 104, side * 11.4, 2.2, -14.5, -13.2, steel, { round: 0.5, bevel: 1 });
    }
    // Hatches along the strake and the vent between the drives.
    for (let i = 0; i < 6; i++) {
      const s = 80 + i * 11;
      b.box(at(s), 0, keel(s) - 0.62, 7, 4.4, 0.24, i === 2 ? paint : navy);
    }
    b.box(at(20.9), 0, 0, 0.3, 4.6, 15, navy);
    for (let i = 0; i < 5; i++) b.box(at(20.8), 0, -5 + i * 2.5, 0.3, 3.6, 0.5, amber, 0.7);
  }

  // Red to port and green to starboard on the tips of the upper radiators.
  const lights = sides.map((side) => beacon(c, 41, side * 38.3, 26.7, side > 0 ? red : green));
  return { engines, lights };
}
