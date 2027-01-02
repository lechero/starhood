import { Matrix4, Vector3 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import {
  black,
  gold,
  graphite,
  HullBuilder,
  ice,
  iron,
  navy,
  pearl,
  red,
  silver,
  slate,
  steel,
} from '../../aurora/mesh';
import { sides } from '../../aurora/shell';
import { block, coarse } from '../../aurora/surfaces';
import { shutDoors } from '../bay-kit';
import { superEagle as plan } from '../plans/super-eagle';
import type { HullOptions } from '../types';
import { cockpit, rimOf, type Cockpit } from './eagle-cockpit';
import {
  bendsOf,
  between,
  bore,
  circle,
  close,
  facing,
  flowing,
  intake,
  leading,
  letters,
  loft,
  mirrored,
  near,
  onSheet,
  pen,
  pipe,
  plank,
  plating,
  plug,
  recesses,
  section,
  stationsOf,
  swing,
  trace,
  trailing,
  vent,
  wingSkin,
  type Flat,
  type Pen,
  type Recess,
  type Sheet,
  type Spar,
} from './eagle-kit';

// The Super Eagle is our own design. No drawing of her was found, and the only
// things the author says are that she takes the floor space of an Eagle and
// that she has the same lift fans and ducts: see docs/craft/eagle.md.
//
// She is drawn as the next step from the measured Eagle, on the same kind of
// sheet and at the same scale: thousandths of the Eagle's length, aft of the
// nose. She keeps the chined nose, the raked cheek intakes, the slotted wing
// that holds its own outer panel and the canted fins. What is new: two seats,
// two engines in a flat tail with nozzles that turn, a broad flat belly with
// room for four bays, and a second pair of guns in the shoulders.
export const sheet: Sheet = { unit: 14.4 / 1064, nose: 8.4, rise: 41 };
const at = onSheet(sheet);

// Her paint is darker than the Eagle's. It is ours, like the rest of her.
const storm = 0x4f5d73,
  dusk = 0x3a4558,
  under = graphite,
  smoke = 0x1d3f5c,
  green = 0x2bff8a;

const mirrorY = ([s, y, z]: Vec3, side: number): Vec3 => [s, side * y, z];
const lerp = (a: Vec3, c: Vec3, t: number) => a.map((v, k) => v + (c[k] - v) * t) as Vec3;

// Nose and body: the keel corner, the chine, the shoulder and the crown, as y
// and z. The belly is one flat plate where the bays are.
const hull = [
  [0, 0.2, -40.6, 0.6, -40, 0.3, -39.5, -39.4],
  [3, 2.6, -44, 4.8, -40, 2.4, -37, -36.4],
  [34, 11, -55, 23, -39, 9, -28, -26],
  [76, 21, -68, 41, -37, 17, -14, -11],
  [124, 33, -81, 56, -34, 25, -2, 2],
  [180, 46, -92, 67, -30, 32, 7, 11],
  [250, 60, -102, 76, -24, 40, 14, 18],
  [330, 72, -110, 82, -16, 47, 20, 24],
  [430, 82, -117, 88, -8, 53, 24, 28],
  [500, 84, -118, 90, -4, 57, 26, 30],
  [850, 84, -118, 90, -4, 57, 26, 30],
  [900, 80, -105, 88, -6, 55, 22, 26],
  [960, 66, -79, 80, -9, 50, 16, 20],
  [1034, 42, -50, 60, -13, 42, 8, 12],
];
const keelBend = [
  [0, 0.4],
  [330, 0.4],
  [430, 0.05],
  [850, 0.05],
  [960, 0.34],
  [1034, 0.34],
];
// The spine carries the canopy and the lift fan, and then runs out between the engines as a sting.
const spine = [
  [112, 1.6, 0.6],
  [118, 7, 4.6],
  [142, 25, 15],
  [176, 36, 24],
  [222, 43, 32.5],
  [270, 46.5, 39],
  [322, 48.5, 44.6],
  [372, 49.5, 47.4],
  [440, 50, 47.6],
  [560, 49, 45],
  [640, 40, 42.6],
  [720, 29, 40],
  [860, 19, 36],
  [1000, 13, 24],
  [1080, 9.5, 12],
  [1126, 5, 2],
  [1134, 2, -1],
];
const crown = (s: number, y: number) => {
  const [, half, top] = flowing(spine, s);
  return top - half + Math.sqrt(Math.max(0, half * half - y * y));
};
// The two engines lie side by side under backs of their own: inner side, outer
// side, keel, crown, and how round the back is. It goes flat to meet the nozzle.
const engineBack = [
  [600, 28, 92, -40, 16, 0.46],
  [650, 21, 97, -44, 32, 0.46],
  [720, 16, 100, -48, 41, 0.46],
  [820, 14, 102, -50, 44, 0.46],
  [920, 14, 102, -50, 42, 0.42],
  [980, 15, 101, -47, 35, 0.28],
  [1036, 16, 99, -40, 23, 0.12],
];
const nozzle = { s: 1036, y: 57.5, z: -8.5, half: 41.5, high: 31.5, exit: 17, length: 82 };

// The wing, as on the Eagle: cheek, lip of the slot, hinge line of the flap.
const slot = { fore: [450, 172] as Flat, aft: [868, 296] as Flat, hinge: 803 };
const slotLevel = (s: number) => -14 - (s - slot.fore[0]) * 0.03;
/** The flat outer wall of the cheek, where the side bays open. */
const wall = 163;
const rake = (s: number, z: number) => Math.max(0, 1 - (s - 236) / 160) * Math.max(0, -20 - z) * 1.05;
const skin = wingSkin({
  sheet,
  edge: [
    [236, 131],
    [300, 143],
    [450, 172],
    [803, 276.7],
    [948, 122],
    [1012, 104],
  ],
  cheek: [
    [236, 80, -80, 120, -78, 129, -70, 129, -25, 82, -21],
    [300, 80, -94, 128, -92, 139, -84, 139, -27, 83, -13],
    [380, 81, -110, 138, -107, 152, -99, 152, -30, 85, -4],
    [450, 83, -116, 147, -115, 161, -110, 161, -32, 87, 1],
    [485, 84, -118, 149, -118, wall, -115, wall, -34, 88, 2.5],
    [780, 84, -118, 149, -118, wall, -115, wall, -36, 88, 2.5],
    [860, 84, -113, 138, -107, 150, -96, 152, -40, 87, 0],
    [940, 82, -86, 118, -76, 128, -62, 130, -38, 84, -2],
    [1012, 78, -46, 98, -40, 102, -34, 104, -28, 80, -8],
  ],
  thick: [
    [236, 0],
    [450, 0],
    [480, 8],
    [560, 17],
    [660, 22],
    [803, 18],
    [948, 17],
    [1012, 10],
  ],
  rake,
  slot: { ...slot, level: slotLevel, climb: 16 },
  chine: [
    [236, -21],
    [300, -18],
    [380, -15],
    [450, -14],
  ],
  // The wall keeps its full height flat for the doors, over a rounded bilge.
  round: [0.42, 0.05, 0.04],
  step: 36,
});
const { lipAt } = skin;

// The outer panel, from the front end of the slot out to a cut tip.
const panel = {
  front: [453, 171, slotLevel(453)] as Vec3,
  tip: [757, 454, -38] as Vec3,
  tipTe: [783, 452, -38] as Vec3,
  root: [842, 287.5, slotLevel(842)] as Vec3,
};
const hinges = sides.map((s) => {
  const p = (v: Vec3) => at(...mirrorY(v, s));
  return swing(
    p(panel.front),
    p(panel.tip),
    p(panel.root),
    p([836, lipAt(836) - 11, slotLevel(836) - 1.3]),
    p([856, 70, slotLevel(856) + 2]),
  );
});

export const superEagleGeometry = ({ detail = 1, openBays = false }: HullOptions = {}) =>
  coarse(detail, () => airframe(openBays, false));
/** The same craft with her wings in, as she stands on a deck or flies in space. */
export const superEagleFolded = (detail = 1) => coarse(detail, () => airframe(false, true));

function airframe(openBays: boolean, folded: boolean) {
  const b = new HullBuilder();
  mainSkin(b);
  if (near()) openings(b);
  if (openBays)
    for (const { at: middle, out, length, width, depth } of plan.bays)
      b.cutRoom(middle, [1, 0, 0], out[2] ? [0, 1, 0] : [0, 0, 1], out, length, width, depth);
  const on = plating(b.geometry(), sheet);
  const top = pen(b, at, on, 'top'),
    below = pen(b, at, on, 'under');
  cockpit(b, glass);
  tail(b);
  for (const s of sides) {
    const starboard = s < 0;
    mouth(b, starboard);
    cheek(b, pen(b, at, on, starboard ? 'starboard' : 'port'), s);
    shoulder(b, s);
    chineGun(b, s);
    flatNozzle(b, s);
    outerPanel(b, s, folded);
  }
  seams(top, below);
  if (near()) livery(top, below);
  if (!openBays) for (const bay of plan.bays) shutDoors(b, bay);
  return b.geometry();
}

// Skin

function hullAt(s: number) {
  const [, by, bz, cy, cz, sy, sz, tz] = flowing(hull, s);
  return trace(
    [
      [0, bz],
      [by, bz],
      [cy, cz],
      [sy, sz],
      [0, tz],
    ],
    [-1, between(keelBend, s)[1], 0, 0.42, -1],
    5,
    false,
  );
}
function mainSkin(b: HullBuilder) {
  const marks = (rows: number[][]) => rows.map((row) => row[0]);
  loft(
    b,
    at,
    stationsOf(marks(hull), 34).map((s) => section(s, mirrored(hullAt(s)))),
    (i, s) => {
      const n = bendsOf(5),
        k = Math.min(i, 4 * n + 7 - i - 2);
      if (s < 14) return iron;
      if (k <= Math.ceil(n / 2)) return under;
      if (k <= n + 2) return dusk;
      return storm;
    },
  );
  plug(
    b,
    at,
    mirrored(hullAt(1034)).map(([y, z]): Vec3 => [1034, y, z]),
    black,
    { aft: true },
  );
  const back = stationsOf(marks(spine), 28).map((s) => {
    const [, half, top] = flowing(spine, s);
    return section(s, circle(half, top - half, 32));
  });
  loft(b, at, back, (_, s) => (s > 1066 ? iron : s > 1040 ? steel : storm));
  plug(b, at, back.at(-1)!, ice, { aft: true, glow: 1.4 });
  skin.build(b, (zone, s) =>
    zone === 'top' ? storm : zone === 'under' ? (s < 444 ? dusk : under) : zone === 'belly' ? under : dusk,
  );
  for (const s of sides) {
    const rings = stationsOf(marks(engineBack), 34).map((x) => {
      const [, y0, y1, lo, hi, round] = flowing(engineBack, x);
      return section(
        x,
        trace(
          [
            [y0, lo],
            [y1, lo],
            [y1, hi],
            [y0, hi],
          ],
          [round * 0.6, round * 0.6, round, round],
          7,
        ),
      );
    });
    loft(b, at, rings, (_, x, __, z) => (x > 1012 ? iron : x > 986 ? steel : z < -20 ? under : storm), {
      starboard: s < 0,
    });
  }
}

// Two seats under one glass, the second higher so that it looks over the first.
const sill: Flat[] = [
  [115.5, 0],
  [124, 10],
  [142, 21.5],
  [168, 30.5],
  [200, 37],
  [245, 41],
  [295, 42.6],
  [338, 41.6],
  [366, 36.5],
  [390, 26],
  [404, 12],
  [410, 0],
];
const glass: Cockpit = {
  sheet,
  crown,
  sill,
  seats: [
    { s: 222, up: 1 },
    { s: 322, up: 13 },
  ],
  hoops: [
    [237, 217],
    [338, 320],
  ],
  shelf: 366,
};
const cheekVents = { top: [378, 126] as Flat, side: [420, -66] as Flat, size: 22 };
let ventPlaces: Recess[] = [];
function openings(b: HullBuilder) {
  b.cutWell(
    rimOf(sill).map(([s, y]): Flat => [at(s, 0, 0)[0], sheet.unit * y]),
    at(0, 0, -52)[2],
  );
  ventPlaces = recesses(b, sheet, cheekVents, cheekVents.size);
}

// Cheeks

function mouth(b: HullBuilder, starboard: boolean) {
  const lip = skin.outline(236).map(([y, z]): Vec3 => [236 + rake(236, z), y, z]);
  // The corners that stand on one spot here would tear the lip.
  const ring = lip.filter((p, i) => {
    const q = lip[(i + lip.length - 1) % lip.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 0.02;
  });
  intake(b, at, ring, { starboard, throat: 432, fan: { y: 112, z: -60, r: 31 }, trim: steel });
}
function cheek(b: HullBuilder, on: Pen, s: number) {
  const face = s > 0 ? 1 : 0;
  if (!near()) {
    on.plate(
      [
        [410, -56],
        [431, -56],
      ],
      [
        [410, -76],
        [431, -76],
      ],
      navy,
    );
    return;
  }
  for (const { middle, along, up } of ventPlaces.slice(face * 2, face * 2 + 2))
    vent(b, middle, along, up, cheekVents.size * sheet.unit, 0.12);
  // Bands round the cheek, and a saw-toothed joint behind the lip.
  for (const x of [342, 454])
    on.line(
      [
        [x, -24],
        [x + 5, -50],
        [x + 5, -76],
        [x + 14, -104],
      ],
      1.3,
      iron,
    );
  on.line(
    [
      [352, -44],
      [366, -50],
      [352, -56],
      [366, -62],
      [352, -68],
    ],
    1.1,
    iron,
  );
  // The same warning on both walls: a bay opens here.
  for (const [x0, x1] of [
    [474, 484],
    [778, 788],
  ])
    on.plate(
      [
        [x0, -44],
        [x1, -44],
      ],
      [
        [x0, -106],
        [x1, -106],
      ],
      gold,
      { lift: 0.8 },
    );
}

// The shoulder fairing above each duct. It is round a gun in front, and lies down into the wing behind.
const fairing = [
  // Station, middle, half the breadth, crown.
  [424, 116, 9.6, 20.2],
  [428, 116, 11, 21.6],
  [450, 116.6, 13.4, 22.8],
  [500, 118.6, 16.4, 24],
  [570, 122.5, 18.6, 23.6],
  [650, 129, 17.6, 20],
  [720, 137, 13, 12.5],
  [770, 144, 6.5, 3.5],
  [796, 148, 1.5, -6],
];
function shoulder(b: HullBuilder, s: number) {
  const starboard = s < 0,
    [x, y, z] = plan.guns[starboard ? 2 : 3],
    muzzle = x + reach,
    aft = (sheet.nose - muzzle) / sheet.unit,
    mid = Math.abs(y) / sheet.unit,
    level = z / sheet.unit - sheet.rise;
  const row = (v: number) => {
    const [, c, half, top] = flowing(fairing, v);
    // Steeper outboard than inboard, like the Eagle's.
    return section(
      v,
      trace(
        [
          [c - half * 1.5, -22],
          [c + half * 1.1, -22],
          [c + half * 0.94, top],
          [c - half * 0.86, top],
        ],
        [0, 0, 0.4, 0.46],
        7,
      ),
    );
  };
  const rings = stationsOf(
    fairing.map((k) => k[0]),
    26,
  ).map(row);
  loft(b, at, rings, (_, v) => (v < 428 ? navy : storm), { starboard });
  plug(
    b,
    at,
    rings[0].map((p) => mirrorY(p, s)),
    navy,
  );
  const sleeve = [
    [aft + 9, 5.6],
    [aft + 10.5, 7],
    [aft + 22, 7.4],
    [aft + 60, 7.8],
  ].map(([v, r]) =>
    section(
      v,
      circle(1, 0, 16).map(([p, q]): Flat => [mid + p * r, level + q * r]),
    ),
  );
  loft(b, at, sleeve, (_, v) => (v < aft + 10.5 ? navy : v < aft + 20 ? gold : dusk), { starboard });
  plug(
    b,
    at,
    sleeve[0].map((p) => mirrorY(p, s)),
    navy,
  );
  bore(b, [muzzle, y, z], 1.1);
  if (!near()) return;
  // Joints where the fairing comes off for the gun to be served.
  for (const v of [474, 604]) {
    const line = [v - 0.8, v + 0.8].map((w) => {
      const ring = row(w).slice(2);
      const c = flowing(fairing, w)[1];
      return ring.map(([q, d, e]) => at(q, s * (c + (d - c) * 1.03), e + 0.5));
    });
    b.patch(facing(line, [0, 0, 1]), iron);
  }
}
/** From the breech in the plan to the mouth of the barrel. */
const reach = 2.24;

// The guns in the chine, as on the Eagle, in a longer and flatter housing.
function chineGun(b: HullBuilder, s: number) {
  const [x, y, z] = plan.guns[s < 0 ? 0 : 1],
    r = sheet.unit;
  const rows = [112, 114, 126, 150, 176, 196, 212].map((v, k) => {
    const [, , , cy, cz] = flowing(hull, v);
    const w = [5.6, 7.2, 7.8, 7.8, 7, 4.6, 0.8][k],
      h = [5, 6.8, 7.6, 7.6, 6.8, 4.6, 1.2][k];
    return section(
      v,
      trace(
        [
          [cy - 10, cz - h],
          [cy + w - 2, cz - h],
          [cy + w, cz],
          [cy + w - 4, cz + h],
          [cy - 10, cz + h + 2],
        ],
        [0.2, 0.3, 0.3, 0.3, 0.2],
        3,
      ),
    );
  });
  loft(b, at, rows, (_, v) => (v < 114 ? navy : v < 125 ? gold : dusk), { starboard: s < 0 });
  plug(
    b,
    at,
    rows[0].map((p) => mirrorY(p, s)),
    navy,
  );
  bore(b, [x + reach, y, z], 1.1);
  if (!close()) return;
  for (let k = 0; k < 5; k++) {
    const v = 132 + k * 9,
      [, , , cy, cz] = flowing(hull, v);
    block(b, ...at(v, s * (cy + 7.2), cz + 1.6), 5 * r, 1.6 * r, 2 * r, ice, { n: 6, glow: 0.9 });
  }
}

// Tail

const fin = {
  root: [926, 112, -4] as Vec3,
  rootTe: [1096, 118, -4] as Vec3,
  tip: [1062, 192, 146] as Vec3,
  tipTe: [1114, 193, 148] as Vec3,
};
function tail(b: HullBuilder) {
  for (const s of sides) {
    const starboard = s < 0;
    // The flap, with its last part bevelled down.
    plank(
      b,
      at,
      [
        { le: [951, 122, -10], te: [1014, 128, -11], t: 15 },
        { le: [808, lipAt(805) - 0.5, -27], te: [868, 295.5, -29], t: 15 },
      ],
      trailing,
      (_, c, up) => (c > 0.68 ? slate : up ? dusk : under),
      { starboard, m: 6, cut: 44, marks: [0.1, 0.68] },
    );
    // A boom outside each engine carries the fin, the tailplane and the strake.
    loft(
      b,
      at,
      stationsOf([900, 950, 1010, 1070, 1100, 1116], 32).map((x) => {
        const [, a, c, hi, lo] = between(
          [
            [900, 92, 128, -2, -46],
            [950, 94, 130, 0, -40],
            [1010, 98, 132, 1, -32],
            [1070, 104, 132, -1, -24],
            [1100, 110, 130, -4, -18],
            [1116, 117, 124, -8, -13],
          ],
          x,
        );
        return section(
          x,
          trace(
            [
              [a, lo],
              [c, lo],
              [c, hi],
              [a, hi],
            ],
            [0.3, 0.3, 0.3, 0.3],
            3,
          ),
        );
      }),
      (i) => (i < 2 * bendsOf(3) ? under : dusk),
      { starboard },
    );
    plank(
      b,
      at,
      [
        { le: [1018, 130, -10], te: [1124, 124, -10], t: 11 },
        { le: [1106, 222, -18], te: [1128, 226, -18], t: 5.5 },
      ],
      leading,
      (_, c, up) => (c < 0.08 ? pearl : up ? storm : under),
      { starboard, m: 7, cut: 22, marks: [0.08], edge: black },
    );
    plank(
      b,
      at,
      [
        { le: [1126.5, 124, -10], te: [1146, 121, -11], t: 8.6 },
        { le: [1130.5, 226.5, -18], te: [1151, 232, -20], t: 4.6 },
      ],
      trailing,
      (span, _, up) => (span > 0.8 ? gold : up ? slate : navy),
      { starboard, m: 4, cut: 24, spans: [0.8] },
    );
    // Fins, with a rudder behind a gap.
    const split = 0.74;
    const ribs = (from: number, to: number, t: number): Spar[] => [
      { le: lerp(fin.root, fin.rootTe, from), te: lerp(fin.root, fin.rootTe, to), t },
      { le: lerp(fin.tip, fin.tipTe, from), te: lerp(fin.tip, fin.tipTe, to), t: t * 0.48 },
    ];
    plank(
      b,
      at,
      ribs(0, split, 12.5),
      leading,
      (span, c) =>
        span > 0.86 ? gold : span > 0.82 ? iron : c < 0.08 ? pearl : span > 0.34 && span < 0.4 ? pearl : storm,
      { starboard, m: 8, cut: 24, marks: [0.08], spans: [0.34, 0.4, 0.82, 0.86], tip: 1.8 },
    );
    plank(
      b,
      at,
      ribs(split + 0.03, 1, 9.4).map((r, i) =>
        i ? r : { ...r, le: lerp(r.le, fin.tip, 0.02), te: lerp(r.te, fin.tipTe, 0.02) },
      ),
      trailing,
      (span) => (span > 0.86 ? gold : span > 0.82 ? iron : dusk),
      { starboard, m: 4, cut: 24, spans: [0.82, 0.86], tip: 1.3 },
    );
    // A strake below, to hold her straight when the fins are in the lee of that broad body.
    plank(
      b,
      at,
      [
        { le: [966, 122, -30], te: [1076, 124, -22], t: 8 },
        { le: [1024, 158, -104], te: [1066, 160, -102], t: 3.6 },
      ],
      (c) => Math.min(1, Math.sqrt(c / 0.2)) * Math.min(1, (1 - c) / 0.5),
      (span, c) => (span > 0.84 ? gold : c < 0.09 ? pearl : under),
      { starboard, m: 7, cut: 22, marks: [0.09], spans: [0.84], tip: 1.5 },
    );
    if (!near()) continue;
    for (const [lo, hi] of [
      [0.18, 0.3],
      [0.56, 0.68],
    ]) {
      const q = (c: number, t: number) => lerp(lerp(fin.root, fin.rootTe, c), lerp(fin.tip, fin.tipTe, c), t);
      const [a, c] = [q(split + 0.012, lo), q(split + 0.012, hi)].map((p) => at(p[0], s * (p[1] + 2.4), p[2] - 1));
      pipe(b, [a, c], 2.2 * sheet.unit, steel, { n: 6 });
    }
    block(b, ...at(1112, s * 193.4, 143), 0.13, 0.05, 0.1, s > 0 ? red : green, { n: 8, glow: 2 });
    pipe(
      b,
      [at(918, s * 111, -2), at(990, s * 114, -1), at(1096, s * 118, -3)],
      (k) => [0.6, 4, 3][k] * sheet.unit,
      dusk,
      { n: 8 },
    );
  }
}

// A flat nozzle: two hinged paddles with saw-toothed edges between side plates,
// and the fire behind them. The paddles turn up and down together.
function flatNozzle(b: HullBuilder, side: number) {
  const { s, y, z, half, high, exit, length } = nozzle;
  const starboard = side < 0,
    put = (x: number, v: number, w: number) => at(x, side * (y + v), z + w);
  const teeth = near() ? 4 : 2,
    fine = teeth * (near() ? 4 : 2);
  const saw = (v: number) => {
    const t = ((v / half + 1) / 2) * teeth;
    return Math.abs((t % 1) - 0.5) * 2;
  };
  const across = Array.from({ length: fine + 1 }, (_, i) => ((2 * i) / fine - 1) * (half - 3));
  const sheetOf = (rows: Vec3[][], out: Vec3, paint: number, glow = 0) => b.patch(facing(rows, out), paint, glow);
  // The dark gap the paddles turn in.
  const collar = (x: number, k: number) =>
    section(
      x,
      trace(
        [
          [y - half * k, z - high * k],
          [y + half * k, z - high * k],
          [y + half * k, z + high * k],
          [y - half * k, z + high * k],
        ],
        [0.08, 0.08, 0.12, 0.12],
        7,
      ),
    );
  loft(b, at, [collar(s - 2, 1), collar(s + 1, 0.97), collar(s + 2, 0.86)], black, { starboard });
  for (const up of [1, -1]) {
    const outer = (t: number) => (high - 3) * (1 - t) + (exit + 1.5) * t + 3.2 * Math.sin(Math.PI * t) * 0.6,
      inner = (t: number) => (high - 7) * (1 - t) ** 1.4 + exit * (1 - (1 - t) ** 1.4) - 1.2;
    const row = (t: number, height: (t: number) => number) =>
      across.map((v) => put(s + 2 + length * t - (t > 0.99 ? 11 * saw(v) : 0), v, up * height(t)));
    const ts = [0, 0.3, 0.62, 0.86];
    for (let i = 1; i < ts.length; i++)
      sheetOf([row(ts[i - 1], outer), row(ts[i], outer)], [0, 0, up], i === 2 ? slate : steel);
    sheetOf([row(0.86, outer), row(1, outer)], [0, 0, up], iron);
    // The edge has some thickness, and a gold line where the heat ends.
    sheetOf([row(1, outer), row(1, inner)], [-1, 0, 0], gold);
    const back = [1, 0.7, 0.36, 0.06];
    // The closer to the fire, the more of its light lies on the paddles.
    for (let i = 1; i < back.length; i++)
      sheetOf(
        [row(back[i - 1], inner), row(back[i], inner)],
        [0, 0, -up],
        [navy, 0x23486f, 0x2f7fd0][i - 1],
        [0.06, 0.34, 0.8][i - 1],
      );
    if (!near()) continue;
    // Joints between the plates, and the arms that turn them.
    for (const v of [-half / 3, half / 3])
      sheetOf(
        [0.02, 0.45, 0.9].map((t) => [-0.7, 0.7].map((d) => put(s + 2 + length * t, v + d, up * (outer(t) + 0.5)))),
        [0, 0, up],
        black,
      );
    for (const v of [-half * 0.64, half * 0.64])
      pipe(
        b,
        [0, 0.24, 0.5].map((t, k) => put(s - 4 + length * t, v, up * (outer(t) + [-1, 1.6, 0.2][k]))),
        (k) => [2.3, 2.3, 1.2][k] * sheet.unit,
        silver,
        { n: 6 },
      );
  }
  // Side plates, cut back at the rear so that the paddles may turn past them.
  for (const v of [-1, 1]) {
    const line = (w: number): Vec3[][] =>
      [
        [0, high - 3],
        [0.4, high - 7],
        [0.8, exit + 1],
        [0.94, exit * 0.3],
      ].map(([t, h]) => [1, 0, -1].map((k) => put(s + 1 + length * t, v * w, k * h)));
    sheetOf(line(half - 0.6), [0, side * v, 0], steel);
    sheetOf(line(half - 4), [0, -side * v, 0], navy, 0.08);
    const rim = [line(half - 0.6), line(half - 4)].map((rows) => rows.at(-1)!);
    sheetOf(rim, [-1, 0, 0], gold);
    for (const end of [0, 2])
      sheetOf(
        [line(half - 0.6), line(half - 4)].map((rows) => rows.map((r) => r[end])),
        [0, 0, end ? -1 : 1],
        slate,
      );
  }
  // Plasma: a blue wall, a bright bar across it and the grid that holds it back.
  const fire = s + 2 + length * 0.1,
    deep = high - 8;
  const plate = (x: number, w: number, h: number, paint: number, glow: number) =>
    sheetOf(
      [1, 0, -1].map((k) => [-1, 0, 1].map((v) => put(x, v * w, k * h))),
      [-1, 0, 0],
      paint,
      glow,
    );
  plate(fire, half - 4, deep, 0x248eff, 1);
  plate(fire + 1.5, half - 9, deep * 0.5, ice, 2);
  if (!close()) return;
  for (let i = -3; i <= 3; i++)
    pipe(
      b,
      [-1, 1].map((k) => put(fire + 4, (i * (half - 6)) / 3.5, k * deep)),
      0.7 * sheet.unit,
      navy,
      { n: 4 },
    );
  for (const w of [-0.62, 0.62])
    pipe(
      b,
      [-1, 1].map((k) => put(fire + 4, k * (half - 5), w * deep)),
      0.9 * sheet.unit,
      navy,
      { n: 4 },
    );
}

// The panel that comes out of the wing.
function outerPanel(b: HullBuilder, side: number, folded: boolean) {
  const starboard = side < 0;
  const { pivot, stowed } = hinges[starboard ? 0 : 1];
  const turn = new Matrix4()
    .makeTranslation(...pivot)
    .multiply(new Matrix4().makeRotationFromQuaternion(stowed))
    .multiply(new Matrix4().makeTranslation(-pivot[0], -pivot[1], -pivot[2]));
  const place = (s: number, y: number, z: number): Vec3 => {
    const p = at(s, y, z);
    return folded ? (new Vector3(...p).applyMatrix4(turn).toArray() as Vec3) : p;
  };
  const { front, tip, tipTe, root } = panel;
  const hinge: Vec3 = [790, 273, slotLevel(790)],
    hingeTip = lerp(tip, tipTe, 0.62);
  const half = lerp(front, tip, 0.5),
    halfTe = lerp(hinge, hingeTip, 0.5);
  plank(
    b,
    place,
    [
      { le: front, te: hinge, t: 10.5 },
      { le: half, te: halfTe, t: 8.6 },
      { le: tip, te: hingeTip, t: 4.2 },
    ],
    leading,
    (span, c, up) =>
      c < 0.075 ? pearl : !up ? under : span > 0.62 && span < 0.74 ? gold : span > 0.74 && span < 0.78 ? iron : storm,
    { starboard, m: 9, cut: 32, marks: [0.075], spans: [0.62, 0.74, 0.78], edge: navy },
  );
  plank(
    b,
    place,
    [
      { le: [792.5, 273.6, slotLevel(792)], te: root, t: 10 },
      { le: [hingeTip[0] + 1.5, hingeTip[1], hingeTip[2]], te: tipTe, t: 3.6 },
    ],
    trailing,
    (_, __, up) => (up ? dusk : under),
    { starboard, m: 4, cut: 40, edge: navy },
  );
  // A lamp closes the cut tip: red to port and green to starboard.
  const out = (p: Vec3, by: number): Vec3 => [p[0] + by * 0.5, p[1] + by, p[2] - by * 0.06];
  plank(
    b,
    place,
    [
      { le: tip, te: tipTe, t: 4.2 },
      { le: out(tip, 5), te: out(tipTe, 3), t: 2.8 },
    ],
    (c) => Math.min(1, Math.sqrt(c / 0.2)) * Math.min(1, (1 - c) / 0.4 + 0.05),
    starboard ? green : red,
    { starboard, m: 4, cut: 20, tip: 1.5, glow: 1.3 },
  );
}

// Seams and paint

const both = (path: Flat[]): Flat[][] => [path, path.map(([s, y]): Flat => [s, -y])];
function seams(top: Pen, below: Pen) {
  if (!near()) return;
  const all = (path: Flat[], width = 1.2, paint = iron, lift?: number) => {
    for (const line of both(path)) top.line(line, width, paint, { lift });
  };
  // The doors of the lift fan: two leaves with a saw-toothed front and back.
  const fan: Flat[] = [
    [438, 0],
    [428, 11],
    [438, 22],
    [430, 33],
    [440, 42],
    [548, 41],
    [557, 32],
    [549, 21],
    [559, 10],
    [549, 0],
  ];
  for (const s of sides) {
    const g = (k: number) => fan.map(([x, y]): Flat => [x, s * Math.max(0.9, y * k)]);
    top.plate(g(0.96), g(0.02), dusk, { lift: 1, wide: 5, step: 8 });
  }
  all(fan, 1.5);
  top.line(
    [
      [438, 0],
      [549, 0],
    ],
    1.3,
    iron,
    { lift: 1.5 },
  );
  for (const s of [456, 482, 508, 534])
    all(
      [
        [s, 1.6],
        [s, 6.4],
      ],
      3.6,
      iron,
      1.7,
    );
  // Air for the fan in hover: slats on both shoulders of the spine.
  for (let i = 0; i < 5; i++)
    all(
      [
        [578 + i * 9, 14],
        [586 + i * 9, 30],
      ],
      3.2,
      i % 2 ? iron : black,
      1.2,
    );
  // Round each engine: two hoops, the hatch over its front, and the joint before the nozzle.
  for (const s of [760, 940])
    all(
      [
        [s, 24],
        [s + 1, 40],
        [s + 1, 74],
        [s + 5, 94],
      ],
      1.2,
    );
  all(
    [
      [786, 42],
      [786, 74],
      [872, 74],
      [880, 58],
      [872, 42],
      [786, 42],
    ],
    1.1,
  );
  for (let i = 0; i < 4; i++)
    all(
      [
        [898 + i * 8, 46],
        [898 + i * 8, 70],
      ],
      3,
      black,
      1.1,
    );
  // The wing: spars, a tank and the seam along the root.
  all(
    [
      [470, 172],
      [560, 198],
      [700, 239],
      [792, 265],
    ],
    1,
  );
  all(
    [
      [660, 152],
      [660, 222],
    ],
    1,
  );
  all(
    [
      [770, 150],
      [770, 252],
    ],
    1,
  );
  all(
    [
      [772, 106],
      [846, 128],
      [926, 112],
    ],
    1.1,
  );
  all(
    [
      [300, 88],
      [304, 138],
    ],
    1.3,
  );
  all(
    [
      [420, 90],
      [430, 162],
    ],
    1.3,
  );
  for (const s of sides) {
    const g = (path: Flat[]) => path.map(([x, y]): Flat => [x, s * y]);
    // Below: the joint between duct and belly, the exits of the lift fan and the doors of the gear.
    below.line(
      g([
        [330, 79],
        [420, 84],
        [548, 86],
      ]),
      1.3,
      black,
    );
    below.line(
      g([
        [852, 86],
        [920, 82],
        [960, 76],
      ]),
      1.3,
      black,
    );
    for (let i = 0; i < 7; i++)
      below.line(
        g([
          [444 + i * 14, 12],
          [444 + i * 14, 52],
        ]),
        7.5,
        i % 2 ? iron : black,
      );
    below.line(
      g([
        [435, 7],
        [435, 57],
        [537, 57],
        [537, 7],
        [435, 7],
      ]),
      1.5,
      navy,
    );
    below.line(
      g([
        [306, 1],
        [306, 17],
        [404, 17],
        [404, 1],
      ]),
      1.3,
      navy,
    );
    below.line(
      g([
        [794, 100],
        [794, 146],
        [858, 138],
        [890, 120],
        [890, 100],
        [794, 100],
      ]),
      1.3,
      navy,
    );
    // The jets that hold her level in hover.
    below.plate(
      g([
        [700, 196],
        [722, 196],
      ]),
      g([
        [700, 218],
        [722, 218],
      ]),
      black,
    );
    below.line(
      g([
        [696, 192],
        [726, 192],
        [726, 222],
        [696, 222],
        [696, 192],
      ]),
      1.3,
      steel,
    );
  }
}

function livery(top: Pen, below: Pen) {
  // Dark ahead of the glass, so the nose does not blind the crew.
  top.plate(
    [
      [18, -1.6],
      [70, -10],
      [113, -13],
    ],
    [
      [18, 1.6],
      [70, 10],
      [113, 13],
    ],
    iron,
    { lift: 0.5, wide: 4, step: 10 },
  );
  for (const s of sides) {
    const g = (path: Flat[]) => path.map(([x, y]): Flat => [x, s * y]);
    // A pale leading edge, and the gold flash of the Eagle beside the glass.
    top.plate(
      g([
        [262, 129],
        [340, 144],
        [446, 165],
      ]),
      g([
        [262, 135],
        [340, 150],
        [446, 171],
      ]),
      pearl,
    );
    top.plate(
      g([
        [272, 92],
        [356, 94],
      ]),
      g([
        [272, 100],
        [356, 102],
      ]),
      gold,
    );
    // Three chevrons, where the Eagle has two.
    for (const [i, paint] of [iron, gold, pearl].entries()) {
      const x = i * 26;
      top.plate(
        g([
          [700 + x, 166],
          [674 + x, 188],
          [700 + x, 210],
        ]),
        g([
          [713 + x, 166],
          [687 + x, 188],
          [713 + x, 210],
        ]),
        paint,
        { lift: 1.1 },
      );
    }
    // Lit strips for the one who flies beside her.
    top.line(
      g([
        [396, 146],
        [444, 156],
      ]),
      3.6,
      ice,
      { lift: 1.4, glow: 1.2 },
    );
    top.line(
      g([
        [806, 85],
        [862, 85],
      ]),
      2.8,
      ice,
      { lift: 1.6, glow: 1.2 },
    );
  }
  letters(top, 'EDF', [596, 172], 24, [0.96, 0.285], pearl);
  letters(top, 'EDF', [656, -190], 24, [-0.96, 0.285], pearl);
  // Eyes under the chin: four dark panes that look ahead and down.
  for (const s of sides)
    for (const [x0, x1, y0, y1] of [
      [84, 104, 1.5, 11],
      [107, 128, 1.5, 15],
    ])
      below.plate(
        [
          [x0, s * y0],
          [x1, s * y0],
        ],
        [
          [x0 + 4, s * y1],
          [x1, s * (y1 + 3)],
        ],
        smoke,
        { lift: 0.9, glow: 0.12, wide: 5, step: 8 },
      );
  // Warning stripes round the belly bays.
  for (const s of [551, 850])
    below.line(
      [
        [s, -80],
        [s, 80],
      ],
      3.4,
      gold,
    );
}
