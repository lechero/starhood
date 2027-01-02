import { Group, Matrix4, Mesh, Quaternion, Vector3, type Material } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import type { Wing } from '../../lib/flight/aurora/grid';
import { shutDoors } from '../craft/bay-kit';
import {
  between,
  circle,
  close,
  cross,
  facing,
  flowing,
  intake,
  leading,
  leg,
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
  roundNozzle,
  section,
  stationsOf,
  trace,
  trailing,
  vent,
  type Flat,
  type Sheet,
  type Spar,
} from '../craft/hulls/eagle-kit';
import { eagle as plan } from '../craft/plans/eagle';
import { interceptorGeometry } from './interceptors';
import { black, gold, HullBuilder, ice, navy, pearl, red, silver, slate, steel, white } from './mesh';
import { sides } from './shell';
import { block, coarse, level, spin } from './surfaces';

// The Eagle, after the author's drawing of the EDF fighter. Her figures are
// read off that sheet: see docs/craft/eagle.md, and eagle-sheet.test.ts, which
// holds this model to them. All stations are thousandths aft of the nose.
//
// A nose with a hard chine, a canopy that runs into a round spine, cheek
// intakes, and one thin skin from the cheeks out into the wing. The outer
// panels lie inside that wing in space and swing out for an atmosphere.
export const sheet: Sheet = { unit: 14.4 / 1064, nose: 7.9, rise: 41 };
const at = onSheet(sheet);
const smoke = 0x23415c,
  sky = 0x53cafa,
  suit = 0xb9c4cf;

// Forward fuselage and belly: the keel corner, the chine, the shoulder and
// the crown, as y and z. The belly is flat where the weapons bay is.
const hull = [
  [0, 0.2, -44.6, 0.5, -44, 0.3, -43.5, -43.4],
  [3, 1.8, -47.4, 3, -44, 1.8, -41, -40.4],
  [30, 7.5, -57, 14, -43, 7.6, -31.5, -29.6],
  [60, 14, -68, 24, -42, 13.5, -18.6, -16],
  [102, 22, -80, 37.5, -39, 21, -4, -0.6],
  [150, 30, -90.5, 49, -34, 27, 4.6, 8],
  [210, 39, -99.5, 57, -27, 33, 9.6, 12.5],
  [256, 44, -104.5, 60, -18, 37, 13.6, 16],
  [345, 49, -109.5, 65, -5, 41, 18, 21.5],
  [405, 51, -111.5, 66, 0, 43, 20, 24],
  [710, 51, -111.5, 66, 0, 43, 18, 22],
  [760, 50, -102, 65, -3, 42, 16, 20],
  [820, 42, -78, 59, -7, 39, 13, 17],
  [885, 27, -50, 42, -9, 28, 8, 12],
];
// The spine is round all the way from the windscreen to the cowl: half its breadth, then its crown.
const spine = [
  [99, 1.6, -3],
  [104, 6.5, 0.6],
  [127, 23, 10.5],
  [160, 33, 19],
  [210, 39.3, 27.3],
  [256, 42.5, 32],
  [300, 44.5, 35.5],
  [360, 45.6, 38.5],
  [440, 46, 41],
  [600, 46, 41],
  [800, 45.6, 40.6],
  [860, 45.2, 40.2],
  [878, 44.6, 39.6],
  [886, 43, 38],
];
const crown = (s: number, y: number) => {
  const [, half, top] = flowing(spine, s);
  return top - half + Math.sqrt(Math.max(0, half * half - y * y));
};

// The outer edge of that one thin skin: the chine of the cheek, the lip of the
// slot and the hinge line of the flap.
const slot = { fore: [411, 146] as Flat, aft: [832, 260] as Flat, hinge: 767 };
const lipAt = (s: number) =>
  slot.fore[1] + ((slot.aft[1] - slot.fore[1]) * (s - slot.fore[0])) / (slot.aft[0] - slot.fore[0]);
/** The level of the middle of the slot, which is the plane the panel turns in. */
const slotLevel = (s: number) => -20 - (s - slot.fore[0]) * 0.064;
const edge = [
  [174, 84],
  [270, 108],
  [411, 146],
  [767, lipAt(767)],
  [871, 90],
  [906, 63],
];
// The skin from the inside of the cheek round its belly and out along the wing:
// inner bottom, outer bottom, bilge, root of the wing below, and the inner top.
const cheek = [
  [174, 60, -62, 84, -61, 98, -46, 90, -30, 60, -24],
  [220, 59.5, -72, 90, -70, 106, -51, 100, -32, 60.5, -17],
  [270, 58, -83, 97, -79, 113, -56, 108, -34, 61, -11],
  [340, 52, -100, 108, -91, 125, -63, 126, -38, 62, -1],
  [411, 46, -107.5, 114, -100, 134, -70, 140, -40, 62.5, 3],
  [500, 45, -109, 113, -105, 136, -78, 141, -46, 62.5, 5],
  [600, 45, -109, 108, -106, 130, -82, 134, -52, 62.5, 4],
  [700, 45, -104, 92, -95, 115, -71, 124, -52, 62, 1],
  [767, 45, -86, 80, -76, 102, -59, 116, -49, 61, -1],
  [871, 45, -42, 63, -36, 74, -28, 82, -23, 58, -4],
  [906, 45, -27, 54, -25, 58, -22, 60, -20, 56, -8],
];
// How thick the edge is, and how high its upper lip stands above the middle.
const thick = [
  [174, 0],
  [411, 0],
  [440, 7],
  [520, 16],
  [620, 21],
  [767, 17],
  [871, 17],
  [906, 10],
];
// The mouth of each intake is raked: its lower lip stands further aft.
const rake = (s: number, z: number) => Math.max(0, 1 - (s - 174) / 150) * Math.max(0, -18 - z) * 1.5;
const skinBends = [-1, 0.42, 0.42, 0.3, 0, -1, -1, 0, 0.42, -1];
function skinAt(s: number): Flat[] {
  const [, jy, jz, by, bz, wy, wz, ly, lz, iy, iz] = flowing(cheek, s),
    [, ey] = between(edge, s),
    [, t] = between(thick, s);
  // Past the hinge line the lip climbs along the flap back to the spine.
  const aft = (s - slot.hinge) / (906 - slot.hinge);
  const level = s < 411 ? cheekLevel(s) : aft > 0 ? slotLevel(767) + aft * 26 : slotLevel(s);
  const top = level + t / 2,
    low = level - t / 2;
  // The slot opens behind its front end and shuts at the hinge line.
  const open = aft > 0 ? 0 : Math.max(0, Math.min(6.2, t / 2 - 2.2)),
    deep = open > 0 ? 18 : 0;
  const before = s < 411;
  const l: Flat = before
    ? [ey, top]
    : [ly + (ey - ly) * Math.max(0, 1 - (s - 411) / 40), lz + (low - lz) * Math.max(0, 1 - (s - 411) / 40)];
  return trace(
    [
      [jy, jz],
      [by, bz],
      [wy, wz],
      l,
      [ey, low],
      [ey - deep, level - open],
      [ey - deep, level + open],
      [ey, top],
      [iy + (ey - iy) * 0.45, iz + (top - iz) * 0.45 + 3.2],
      [iy, iz],
    ],
    skinBends,
    5,
  );
}
const cheekLevel = (s: number) =>
  between(
    [
      [174, -17.5],
      [270, -16],
      [340, -17],
      [411, -20],
    ],
    s,
  )[1];

// The outer wing: from the front end of the slot out to the tip, and back.
const panelTip: Vec3 = [668, 402, -43];
const panelRoot: Vec3 = [806, 252.5, slotLevel(806)];
const panelFront: Vec3 = [414, 145, slotLevel(414)];
// A small one of the same kind hangs from the edge of each tailplane.
const tailFront: Vec3 = [895, 98.5, -8],
  tailTip: Vec3 = [1000, 160, -50],
  tailRoot: Vec3 = [1006, 143.5, -8];

const mirrorY = ([x, y, z]: Vec3, s: number): Vec3 => [x, s * y, z];
type Hinge = { pivot: Vec3; stowed: Quaternion };
/** The turn that lays one triangle's leading edge and face on another's. */
function swing(pivot: Vec3, edgeTo: Vec3, faceTo: Vec3, ontoEdge: Vec3, ontoFace: Vec3): Hinge {
  const frameOf = (a: Vec3, c: Vec3) => {
    const o = new Vector3(...pivot),
      x = new Vector3(...a).sub(o).normalize(),
      z = new Vector3(...cross(x.toArray(), new Vector3(...c).sub(o).toArray())).normalize(),
      y = new Vector3().crossVectors(z, x);
    return new Matrix4().makeBasis(x, y, z);
  };
  const turn = frameOf(ontoEdge, ontoFace).multiply(frameOf(edgeTo, faceTo).invert());
  return { pivot, stowed: new Quaternion().setFromRotationMatrix(turn) };
}
// The panels of both wings, then those of both tailplanes, starboard first as `sides` has it.
const hinges: Hinge[] = [
  ...sides.map((s) => {
    const p = (v: Vec3) => mirrorY(at(...v), s);
    // Its leading edge comes to rest a little inside the lip.
    return swing(
      p(panelFront),
      p(panelTip),
      p(panelRoot),
      p([800, lipAt(800) - 9, slotLevel(800)]),
      p([820, 60, slotLevel(820) + 5]),
    );
  }),
  ...sides.map((s) => {
    const p = (v: Vec3) => mirrorY(at(...v), s);
    return swing(p(tailFront), p(tailTip), p(tailRoot), p([1000, 139, -8]), p([1000, 100, -8]));
  }),
];
/** Where each loose panel stands on a fighter with her wings in, for rows that are drawn all at once. */
export const wingsIn = hinges.map(({ pivot, stowed }) =>
  new Matrix4().compose(new Vector3(...pivot), stowed, new Vector3(1, 1, 1)),
);

// A parked row is built coarser: see surfaces.ts.
export function eagleGeometry(airframeOnly = false, detail = 1, openBays = false) {
  return coarse(detail, () => airframe(airframeOnly, openBays));
}

function airframe(airframeOnly: boolean, openBays: boolean) {
  const b = new HullBuilder();
  mainSkin(b);
  const glazed = near();
  if (glazed) openings(b);
  if (openBays)
    for (const { at: middle, length, width, depth } of plan.bays)
      b.cutRoom(middle, [1, 0, 0], [0, 1, 0], [0, 0, -1], length, width, depth);
  const geometry = b.geometry(),
    on = plating(geometry, sheet);
  const top = pen(b, at, on, 'top'),
    under = pen(b, at, on, 'under');
  cockpit(b, glazed);
  tail(b);
  guns(b);
  for (const s of sides) {
    const starboard = s < 0;
    mouth(b, starboard);
    flank(b, pen(b, at, on, starboard ? 'starboard' : 'port'), s);
  }
  seams(top, under);
  if (near()) livery(top, under);
  if (!openBays) for (const bay of plan.bays) shutDoors(b, bay);
  if (!airframeOnly) for (const [i, { pivot }] of hinges.entries()) loosePanel(b, i, pivot, true);
  return b.geometry();
}

/** How many steps trace() takes round a bend at this level of detail. */
const bendsOf = (round: number) => Math.max(2, Math.round(round * level()));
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
    [-1, 0.4, 0, 0.42, -1],
    5,
    false,
  );
}
function mainSkin(b: HullBuilder) {
  const nose = stationsOf([0, 3, 12, 30, 60, 102, 150, 210, 256, 345, 405, 710, 760, 820, 885], 32);
  loft(
    b,
    at,
    nose.map((s) => section(s, mirrored(hullAt(s)))),
    (i, s) => {
      // The paint keeps to the lines of the section: belly, chine, shoulder, crown.
      const n = bendsOf(5),
        k = Math.min(i, 4 * n + 7 - i - 2);
      if (s < 12) return slate;
      if (k <= Math.ceil(n / 2)) return steel;
      if (k <= n + 2) return silver;
      return pearl;
    },
  );
  plug(
    b,
    at,
    mirrored(hullAt(885)).map(([y, z]): Vec3 => [885, y, z]),
    black,
    { aft: true },
  );
  const back = stationsOf(
    spine.map((k) => k[0]),
    26,
  );
  loft(
    b,
    at,
    back.map((s) => {
      const [, half, top] = flowing(spine, s);
      return section(s, circle(half, top - half, 36));
    }),
    (_, s) => (s > 868 ? steel : s < 300 ? pearl : silver),
  );
  const skin = stationsOf([174, 200, 230, 270, 340, 411, 440, 520, 620, 700, 767, 820, 871, 906], 34);
  for (const s of sides)
    loft(
      b,
      at,
      skin.map((x) => skinAt(x).map(([y, z]): Vec3 => [x + rake(x, z), y, z])),
      skinCoat,
      { starboard: s < 0 },
    );
  for (const s of sides)
    plug(
      b,
      at,
      skinAt(906).map(([y, z]): Vec3 => [906, s * y, z]),
      black,
      { aft: true },
    );
}
// The corners of the skin in the order trace() lays them: see skinAt().
function skinCoat(i: number, s: number) {
  const n = bendsOf(5) + 1,
    low = 1 + 3 * n,
    lip = low + 2;
  // The inside of the slot, then the strip under its lip, the top, the belly and the cheek.
  if (i > low && i < lip + 2) return black;
  if (i >= lip + 2) return i > low + n + 5 ? slate : pearl;
  if (i >= 1 + 2 * n) return s < 404 ? silver : steel;
  return i < 1.5 * n ? steel : silver;
}

// What is cut out of the skin before anything is laid on it: the cockpit and the vents on the cheeks.
const sill: Flat[] = [
  [101.5, 0],
  [110, 10.5],
  [127, 20.6],
  [150, 28.6],
  [180, 33.6],
  [215, 36],
  [245, 35.2],
  [268, 30],
  [285, 20.5],
  [296, 8.5],
  [299, 0],
];
const rim = [
  ...sill,
  ...sill
    .slice(1, -1)
    .reverse()
    .map(([s, y]): Flat => [s, -y]),
];
const cheekVents = { top: [309, 86] as Flat, side: [309, -37] as Flat, size: 20 };
const axes = (from: Vec3, along: Vec3, up: Vec3) => {
  const unit = (v: Vec3) => new Vector3(...v).sub(new Vector3(...from)).normalize();
  const a = unit(along),
    out = a.clone().cross(unit(up)).normalize();
  return { along: a.toArray() as Vec3, up: out.clone().cross(a).toArray() as Vec3, out: out.toArray() as Vec3 };
};
let ventPlaces: { middle: Vec3; along: Vec3; up: Vec3 }[] = [];
function openings(b: HullBuilder) {
  b.cutWell(
    rim.map(([s, y]): Flat => [at(s, 0, 0)[0], sheet.unit * y]),
    at(0, 0, -52)[2],
  );
  const on = plating(b.geometry(), sheet);
  ventPlaces = sides.flatMap((s) => {
    const face = s > 0 ? 'port' : 'starboard';
    const top = (x: number, y: number) => at(x, s * y, on('top', x, s * y) ?? -12),
      side = (x: number, z: number) => at(x, on(face, x, z) ?? s * 115, z);
    const [x, y] = cheekVents.top,
      [u, v] = cheekVents.side;
    // Each recess lies square to the skin about it. Its third axis must look out.
    const a = axes(top(x, y), top(x - 8 * s, y), top(x, y + 8)),
      c = axes(side(u, v), side(u - 8 * s, v), side(u, v - 8));
    return [
      { middle: top(x, y), along: a.along, up: a.up },
      { middle: side(u, v), along: c.along, up: c.up },
    ];
  });
  const size = cheekVents.size * sheet.unit;
  for (const { middle, along, up } of ventPlaces) b.cutRoom(middle, along, up, cross(along, up), size, size, 0.12);
}

// A seat, a pilot and lit panels under clear glass. The glass itself is only
// its frame and what shines on it: nothing else of it would be seen.
function cockpit(b: HullBuilder, glazed: boolean) {
  const over = (s: number, y: number, lift = 0) => at(s, y, crown(s, y) + lift);
  const across = (s: number) => {
    const i = Math.max(
      1,
      sill.findIndex((p) => p[0] >= s),
    );
    const [a, c] = [sill[i - 1], sill[i]];
    return a[1] + ((c[1] - a[1]) * (s - a[0])) / (c[0] - a[0]);
  };
  const r = sheet.unit;
  pipe(
    b,
    rim.map(([s, y]) => over(s, y, 0.3)),
    1.5 * r,
    navy,
    { n: 6, closed: true },
  );
  // The hoop leans forward from the sill to the crown, as on the sheet.
  const hoop = (foot: number, head: number, size: number, paint: number, lift = 0) => {
    const half = across(foot);
    pipe(
      b,
      Array.from({ length: 13 }, (_, i) => {
        const a = (Math.PI * i) / 12,
          y = half * Math.cos(a);
        return over(foot + (head - foot) * Math.sin(a), y, lift);
      }),
      size * r,
      paint,
      { n: 6 },
    );
  };
  hoop(219, 199, 1.6, navy, 0.2);
  if (!glazed) {
    // From afar the glass is a dark shell with the sky in it.
    const rows = stationsOf([103, 127, 160, 210, 256, 298], 40);
    b.shell(
      rows.map((s) =>
        Array.from({ length: 9 }, (_, i) => {
          const y = across(s) * Math.sin((Math.PI * (i - 4)) / 8);
          return over(s, y, 0.8);
        }),
      ),
      (_, i) => (i === 4 ? sky : smoke),
      { open: true },
    );
    return;
  }
  // The tub.
  const inside = (s: number, z: number, y: number): Vec3 => at(s, y, z);
  const face = (rows: Vec3[][], out: Vec3, paint: number, glow = 0) => b.patch(facing(rows, out), paint, glow);
  const wallRows = stationsOf([103, 127, 160, 215, 268, 297], 26);
  for (const s of sides)
    b.shell(
      (s < 0 ? wallRows : wallRows.slice().reverse()).map((x) => {
        const w = across(x),
          d = Math.min(1, (x - 99) / 46);
        return [
          over(x, s * w, -0.6),
          inside(x, -12 - 6 * d, s * w * 0.9),
          inside(x, -12 - 38 * d, s * w * 0.66),
          inside(x, -12 - 40 * d, 0),
        ];
      }),
      (_, i) => (i === 0 ? slate : i === 1 ? navy : black),
      { open: true },
    );
  // Rear bulkhead, parcel shelf and the gear behind the seat.
  face(
    [
      [inside(256, -50, -24), inside(256, -50, 24)],
      [inside(252, 6, -33), inside(252, 6, 33)],
    ],
    [1, 0, 0],
    slate,
  );
  const shelf = stationsOf([252, 275, 297], 16);
  b.shell(
    shelf.map((x) =>
      [-1, -0.5, 0, 0.5, 1].map((k) => inside(x, 6 + (x - 252) * 0.42, k * Math.max(2, across(x) - 1.5))),
    ),
    navy,
    { open: true },
  );
  block(b, ...inside(268, 15, 0), 20 * r, 30 * r, 9 * r, slate, { n: 10 });
  block(b, ...inside(262, 21, 9), 8 * r, 7 * r, 5 * r, steel, { n: 8 });
  block(b, ...inside(262, 21, -9), 8 * r, 7 * r, 5 * r, steel, { n: 8 });
  // Ejection seat on its rails.
  const seat = 206;
  block(b, ...inside(seat - 4, -34, 0), 32 * r, 27 * r, 9 * r, navy, { n: 10, round: 5 });
  face(
    [
      [inside(seat + 8, -32, -13), inside(seat + 8, -32, 13)],
      [inside(seat + 20, 0, -13), inside(seat + 20, 0, 13)],
      [inside(seat + 23, 15, -8), inside(seat + 23, 15, 8)],
      [inside(seat + 27, 15, -8), inside(seat + 27, 15, 8)],
      [inside(seat + 25, -32, -13), inside(seat + 25, -32, 13)],
    ],
    [1, 0, 1],
    slate,
  );
  block(b, ...inside(seat + 19, 11, 0), 7 * r, 17 * r, 11 * r, steel, { n: 10 });
  for (const s of sides) {
    pipe(b, [inside(seat + 20, -40, s * 12), inside(seat + 26, 13, s * 7)], 1.2 * r, silver, { n: 5 });
    pipe(b, [inside(seat + 21, 17, s * 5), inside(seat + 15, 17.6, s * 3)], 0.9 * r, gold, { n: 5 });
  }
  // The pilot: boots, legs, torso with a harness, arms to the stick and throttle, and a helmet.
  for (const s of sides) {
    pipe(
      b,
      [inside(seat + 4, -25, s * 6), inside(seat - 22, -19, s * 8), inside(seat - 46, -38, s * 8)],
      (k) => [6, 5.4, 4][k] * r,
      suit,
      { n: 8 },
    );
    block(b, ...inside(seat - 51, -38, s * 8), 11 * r, 7 * r, 7 * r, navy, { n: 8 });
    pipe(
      b,
      [inside(seat + 11, -1, s * 15), inside(seat - 2, -17, s * 20), inside(seat - 20, -17, s * (s > 0 ? 22 : 13))],
      (k) => [4.6, 4, 3][k] * r,
      suit,
      { n: 8 },
    );
    pipe(b, [inside(seat + 9, 1, s * 6), inside(seat - 1, -12, s * 4), inside(seat - 1, -25, s * 3)], 1.1 * r, gold, {
      n: 5,
    });
  }
  pipe(
    b,
    [inside(seat + 6, -28, 0), inside(seat + 10, -12, 0), inside(seat + 13, 1, 0)],
    (k) => [10, 12, 9][k] * r,
    suit,
    { n: 10 },
  );
  const head = inside(seat + 11, 11.5, 0);
  spin(
    b,
    [head[0], head[1], head[2] - 8 * r],
    [
      [3.4, -2],
      [6.6, 1.6],
      [8.5, 6],
      [8.8, 9],
      [7.6, 13],
      [4.4, 16],
      [0, 17],
    ].map(([u, v]) => [u * r, v * r]),
    (k, i) => (k > 0 && k < 4 && (i < 4 || i > 11) ? (k === 3 ? white : 0x103a58) : white),
    { axis: 'z', n: 16 },
  );
  // Instrument panel under its hood, side consoles, stick and throttle.
  const board = 141;
  face(
    [
      [inside(board, -26, -19), inside(board, -26, 19)],
      [inside(board - 7, -5, -22), inside(board - 7, -5, 22)],
    ],
    [-1, 0, 1],
    navy,
  );
  block(b, ...inside(board - 9, -1, 0), 20 * r, 42 * r, 6 * r, black, { n: 10 });
  const lit = (y: number, z: number, w: number, h: number, paint: number, glow: number) => {
    const x = (v: number) => board + 0.7 - ((v + 26) / 21) * 7;
    face(
      [
        [inside(x(z - h), z - h, y - w), inside(x(z - h), z - h, y + w)],
        [inside(x(z + h), z + h, y - w), inside(x(z + h), z + h, y + w)],
      ],
      [-1, 0, 1],
      paint,
      glow,
    );
  };
  lit(0, -13.5, 6.4, 5.6, 0x2fd3c4, 0.9);
  for (const s of sides) {
    lit(s * 14, -12.5, 5, 4.4, s > 0 ? 0x4db6ff : 0x37c98a, 0.8);
    for (let i = 0; i < 3; i++) lit(s * (10 + i * 4), -21.5, 1.1, 1, [gold, red, ice][i], 1);
    block(b, ...inside(188, -19, s * 25), 74 * r, 9 * r, 7 * r, slate, { n: 8 });
    for (let i = 0; i < 4; i++)
      block(b, ...inside(168 + i * 12, -15, s * 25), 4 * r, 4 * r, 1.4 * r, [ice, gold, ice, 0x37c98a][i], {
        n: 6,
        glow: 0.8,
      });
  }
  pipe(b, [inside(seat - 20, -44, -10), inside(seat - 21, -15, -12)], 1.1 * r, steel, { n: 5 });
  // A dark shelf runs from the top of the panel to the foot of the windscreen.
  face(
    stationsOf([103, 112, 124, board - 5], 9).map((x) =>
      [-1, -0.5, 0, 0.5, 1].map((k) => inside(x, crown(x, across(x)) - 1.2 + 1.6 * (1 - k * k), k * (across(x) - 0.8))),
    ),
    [0, 0, 1],
    navy,
  );
  // A head-up display.
  face(
    [
      [inside(127, 2.5, -6), inside(127, 2.5, 6)],
      [inside(133, 10, -5), inside(133, 10, 5)],
    ],
    [-1, 0, 1],
    0x2c8f86,
    0.25,
  );
  // The edge of each pane is dark with its frame behind it, and shines like the rest.
  for (const s of sides)
    for (const [from, to] of [
      [104, 217],
      [222, 297],
    ])
      face(
        stationsOf([from, (from + to) / 2, to], 9).map((x) =>
          [1, 0.96, 0.91, 0.86].map((k) => over(x, s * k * across(x), 0.35)),
        ),
        [0, 0, 1],
        smoke,
      );
  // What the glass throws back: a long streak on either side and one on the crown.
  const glint = (from: number, to: number, y0: number, y1: number, paint: number, glow: number) => {
    const n = 10;
    face(
      Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n,
          x = from + (to - from) * t,
          slim = Math.sin(Math.PI * t) ** 0.6,
          m = (y0 + y1) / 2,
          h = ((y1 - y0) / 2) * slim;
        const w = across(x);
        return [over(x, (m - h) * w, 0.5), over(x, (m + h) * w, 0.5)];
      }),
      [0, 0, 1],
      paint,
      glow,
    );
  };
  for (const s of sides) {
    glint(116, 196, s * 0.68, s * 0.76, 0xbfe9ff, 0.35);
    glint(226, 288, s * 0.62, s * 0.72, 0xbfe9ff, 0.35);
    glint(132, 192, s * 0.8, s * 0.83, sky, 0.3);
  }
  glint(120, 190, -0.06, 0.04, sky, 0.3);
  glint(222, 290, -0.06, 0.05, sky, 0.3);
}

// The cheek: the lip of the intake, its duct, the two vents and the grille the sheet shows.
function mouth(b: HullBuilder, starboard: boolean) {
  const lip = skinAt(174).map(([y, z]): Vec3 => [174 + rake(174, z), y, z]);
  // The corners that stand on one spot here would tear the lip.
  const ring = lip.filter((p, i) => {
    const q = lip[(i + lip.length - 1) % lip.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 0.02;
  });
  intake(b, at, ring, { starboard, throat: 352, fan: { y: 84, z: -58, r: 25 }, trim: silver });
}
function flank(b: HullBuilder, on: ReturnType<typeof pen>, s: number) {
  const face = s > 0 ? 1 : 0;
  if (near())
    for (const { middle, along, up } of ventPlaces.slice(face * 2, face * 2 + 2))
      vent(b, middle, along, up, cheekVents.size * sheet.unit, 0.11);
  else
    on.plate(
      [
        [300, -28],
        [319, -28],
      ],
      [
        [300, -46],
        [319, -46],
      ],
      navy,
    );
  if (!near()) return;
  // Bands round the cheek and the line along its bilge.
  for (const x of [276, 338])
    on.line(
      [
        [x, -19],
        [x + 4, -40],
        [x + 9, -60],
      ],
      1.3,
      navy,
    );
  on.line(
    [
      [344, -62],
      [420, -68],
      [505, -76],
      [600, -80],
    ],
    1.2,
    slate,
  );
  on.line(
    [
      [352, -25],
      [364, -25],
      [364, -34],
      [352, -34],
      [352, -25],
    ],
    0.9,
    slate,
  );
  // A teardrop that opens aft, between the lip and the first vent.
  const r = sheet.unit,
    skin = on.put(246, -38, 0);
  if (!skin) return;
  const y = skin[1] / r;
  const rings = [232, 236, 242, 248, 254].map((x, i): Vec3[] =>
    circle(1, 0, 12).map(([u, v]): Vec3 => {
      const k = [0.05, 2.6, 4.6, 5.6, 5.8][i];
      return [x, y - s * 1.4 + u * k * 0.8, -38 + v * k];
    }),
  );
  loft(b, at, rings, silver);
  plug(
    b,
    at,
    rings[4].map(([x, v, z]): Vec3 => [x - 2.5, v, z]),
    black,
    { aft: true },
  );
  for (let i = -1; i <= 1; i++)
    pipe(b, [at(254, y - s * 1.4, -42 + i * 2), at(254, y + s * 2.6, -42 + i * 2)], 0.5 * r, steel, { n: 4 });
}

// Everything behind the hinge line: flaps, tailplanes, fins and the engine.
const fin = {
  root: [793, 78, -6] as Vec3,
  rootTe: [950, 84, -3] as Vec3,
  tip: [939, 138, 112] as Vec3,
  tipTe: [1001, 139, 114] as Vec3,
};
function tail(b: HullBuilder) {
  roundNozzle(b, sheet, 884, 0, -5, 44, 54);
  for (const s of sides) {
    const starboard = s < 0;
    const lerp = (a: Vec3, c: Vec3, t: number) => a.map((v, i) => v + (c[i] - v) * t) as Vec3;
    // The flap hangs in the gap behind the hinge line, and its last part is bevelled down.
    plank(
      b,
      at,
      [
        { le: [873.5, 92, -12], te: [941, 97, -14], t: 15 },
        { le: [772, lipAt(769) - 0.5, -44], te: [832, 259.5, -47], t: 14.5 },
      ],
      trailing,
      (_, c, up) => (c > 0.68 ? slate : up ? silver : steel),
      { starboard, m: 6, cut: 44, marks: [0.1, 0.68] },
    );
    // A boom carries the tailplane clear of the nozzle.
    loft(
      b,
      at,
      stationsOf([838, 880, 920, 948, 962], 30).map((x) => {
        const [, a, c, hi, lo] = between(
          [
            [838, 64, 96, -5, -24],
            [880, 68, 100, -2, -24],
            [920, 75, 106, -1, -18],
            [948, 82, 110, -3, -14],
            [962, 88, 106, -6, -10],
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
      (i) => (i < 2 * bendsOf(3) ? steel : silver),
      { starboard },
    );
    plank(
      b,
      at,
      [
        { le: [888, 90, -8], te: [1042, 84, -8], t: 12 },
        { le: [995, 138.5, -8], te: [1008, 144, -8], t: 7 },
      ],
      leading,
      (_, c, up) => (up ? (c < 0.07 ? silver : pearl) : steel),
      { starboard, m: 7, cut: 18, marks: [0.07], edge: black },
    );
    plank(
      b,
      at,
      [
        { le: [1044.5, 84, -8], te: [1064, 81.5, -10], t: 9.4 },
        { le: [1010.5, 145, -8], te: [1021, 173, -11], t: 6 },
      ],
      trailing,
      (_, __, up) => (up ? slate : navy),
      { starboard, m: 4, cut: 24 },
    );
    // Fins, with a gap ahead of each rudder and the two arms that turn it.
    const split = 0.76;
    const ribs = (from: number, to: number, t: number): Spar[] => [
      { le: lerp(fin.root, fin.rootTe, from), te: lerp(fin.root, fin.rootTe, to), t },
      { le: lerp(fin.tip, fin.tipTe, from), te: lerp(fin.tip, fin.tipTe, to), t: t * 0.5 },
    ];
    plank(
      b,
      at,
      ribs(0, split, 11),
      leading,
      (span, c) => (span > 0.84 ? gold : span > 0.79 ? navy : c < 0.09 ? silver : pearl),
      { starboard, m: 8, cut: 22, marks: [0.09], spans: [0.79, 0.84], tip: 1.6 },
    );
    plank(
      b,
      at,
      ribs(split + 0.03, 1, 8.4).map((r, i) =>
        i ? r : { ...r, le: lerp(r.le, fin.tip, 0.02), te: lerp(r.te, fin.tipTe, 0.02) },
      ),
      trailing,
      (span) => (span > 0.84 ? gold : span > 0.79 ? navy : silver),
      { starboard, m: 4, cut: 22, spans: [0.79, 0.84], tip: 1.2 },
    );
    if (!near()) continue;
    for (const [lo, hi] of [
      [0.2, 0.34],
      [0.58, 0.72],
    ]) {
      const q = (c: number, t: number) => lerp(lerp(fin.root, fin.rootTe, c), lerp(fin.tip, fin.tipTe, c), t);
      const [a, c] = [q(split + 0.012, lo), q(split + 0.012, hi)].map((p) => at(p[0], s * (p[1] + 2), p[2] - 1));
      pipe(b, [a, c], 2 * sheet.unit, steel, { n: 6 });
    }
    // A lamp at the head of each fin, and the fillet at its foot.
    block(b, ...at(1000, s * 139.4, 110), 0.12, 0.05, 0.09, s > 0 ? red : 0x2bff8a, { n: 8, glow: 2 });
    pipe(
      b,
      [at(786, s * 77, -5), at(850, s * 80, -4), at(948, s * 84, -3)],
      (k) => [0.6, 3.6, 3][k] * sheet.unit,
      silver,
      { n: 8 },
    );
  }
}

// Railguns in the chine, behind the step in it that the sheet shows.
function guns(b: HullBuilder) {
  const r = sheet.unit;
  for (const [i, [x, y, z]] of plan.guns.entries()) {
    const s = i ? 1 : -1;
    const muzzle = x + 2.24;
    const stations = [99, 101, 112, 135, 158, 172];
    const rows = stations.map((v, k) => {
      const [, , , cy, cz] = flowing(hull, v);
      const w = [5.4, 6.8, 7.2, 7, 5.5, 1][k],
        h = [5, 6.6, 7.4, 7.4, 6, 1.4][k];
      return section(
        v,
        trace(
          [
            [cy - 9, cz - h],
            [cy + w - 1.6, cz - h],
            [cy + w, cz + h * 0.2],
            [cy + w - 3.4, cz + h + 1.6],
            [cy - 9, cz + h + 2.4],
          ],
          [0.2, 0.3, 0.3, 0.3, 0.2],
          3,
        ),
      );
    });
    loft(b, at, rows, (_, v) => (v < 101 ? navy : v < 112 ? gold : silver), { starboard: s < 0 });
    plug(
      b,
      at,
      rows[0].map(([a, c, d]): Vec3 => [a, s * c, d]),
      navy,
    );
    // The bore, with its coils lit from the breech.
    spin(
      b,
      [muzzle, y, z],
      [
        [0.066, -0.16],
        [0.066, -0.01],
        [0.062, 0.02],
        [0.05, 0.03],
        [0.04, 0.02],
        [0.036, -0.02],
        [0.034, -0.3],
        [0, -0.3],
      ],
      (k) => (k < 3 ? steel : k < 5 ? gold : ice),
      { n: 16, glow: (k) => (k > 5 ? 1.6 : 0) },
    );
    if (!close()) continue;
    for (let k = 0; k < 4; k++) {
      const v = 118 + k * 8,
        [, , , cy, cz] = flowing(hull, v);
      block(b, ...at(v, s * (cy + 6.6), cz + 2.2), 4.6 * r, 1.6 * r, 2 * r, ice, { n: 6, glow: 0.9 });
    }
  }
}

// Seams

type Ink = ReturnType<typeof pen>;
const both = (path: Flat[]): Flat[][] => [path, path.map(([s, y]): Flat => [s, -y])];
function seams(top: Ink, under: Ink) {
  // The long shoulder fairing above each duct, with its steep outer face.
  for (const s of sides) {
    const f = (path: Flat[]): Flat[] => path.map(([x, y]) => [x, s * y]);
    const inner = f([
        [334, 72],
        [352, 60],
        [388, 52],
        [431, 50],
        [533, 56],
        [576, 72],
        [606, 104],
      ]),
      ridge = f([
        [337, 82],
        [354, 89],
        [388, 93],
        [431, 95],
        [533, 104],
        [578, 110],
        [610, 116],
      ]),
      outer = f([
        [337, 85],
        [354, 92],
        [388, 96],
        [431, 98],
        [533, 107],
        [580, 113],
        [616, 118],
      ]);
    top.hump(inner, ridge, outer, 14);
    if (near())
      for (const [x, y0, y1] of [
        [420, 53, 96],
        [518, 58, 103],
      ])
        top.seam([x, s * y0], [x + 7, s * y1], 14);
  }
  if (!near()) return;
  const all = (path: Flat[], width = 1.3, paint = navy, lift?: number) => {
    for (const line of both(path)) top.line(line, width, paint, { lift });
  };
  // The door of the lift fan behind the canopy, in two leaves, then the D-shaped hatch of the auxiliary intake.
  const fan: Flat[] = [
    [303, 0],
    [303, 12],
    [309, 27],
    [322, 39],
    [338, 40],
    [358, 32],
    [372, 28.5],
    [412, 28.5],
    [414, 14],
    [412, 0],
  ];
  const hatch: Flat[] = [
    [448, 0],
    [448, 10],
    [457, 30],
    [486, 33.5],
    [520, 33],
    [542, 25],
    [552, 11],
    [553, 0],
  ];
  const doors = (edgeOf: Flat[], paint: number) => {
    const spread = (k: number) => edgeOf.map(([s, y]): Flat => [s, y * k]);
    for (const s of sides) {
      const g = (path: Flat[]) => path.map(([x, y]): Flat => [x, s * y]);
      top.plate(g(spread(0.95)), g(spread(0.03)), paint, { lift: 1, wide: 5, step: 8 });
    }
    all(edgeOf, 1.5);
  };
  doors(fan, pearl);
  doors(hatch, pearl);
  top.line(
    [
      [303, 0],
      [412, 0],
    ],
    1.2,
    navy,
    { lift: 1.3 },
  );
  for (const s of [318, 344, 370, 396])
    all(
      [
        [s, 1.5],
        [s, 5.5],
      ],
      3.4,
      slate,
      1.6,
    );
  // Lines along the spine and round the engine bay.
  all(
    [
      [420, 20],
      [444, 20],
    ],
    1,
  );
  all(
    [
      [560, 24],
      [740, 24],
    ],
    1,
  );
  all(
    [
      [596, 0],
      [598, 22],
      [606, 38],
      [626, 56],
    ],
    1,
  );
  for (const s of [770, 786])
    all(
      [
        [s, 0],
        [s + 1, 22],
        [s + 4, 38],
        [s + 6, 43.5],
      ],
      1.1,
    );
  all(
    [
      [700, 52],
      [722, 49],
      [770, 48.5],
    ],
    1,
  );
  // The wing: the seam from the fairing to the fin, the spars and the tanks.
  all(
    [
      [632, 101],
      [752, 110],
      [800, 90],
    ],
    1.2,
  );
  all(
    [
      [440, 146],
      [520, 168],
      [640, 200],
      [752, 231],
    ],
    1,
  );
  all(
    [
      [700, 108],
      [700, 212],
    ],
    1,
  );
  all(
    [
      [560, 112],
      [560, 176],
    ],
    1,
  );
  all(
    [
      [276, 66],
      [278, 104],
    ],
    1.3,
  );
  all(
    [
      [330, 66],
      [338, 118],
    ],
    1.3,
  );
  // Below: the seam between duct and belly, the exits of the lift fan and the doors of the gear.
  for (const s of sides) {
    const g = (path: Flat[]) => path.map(([x, y]): Flat => [x, s * y]);
    under.line(
      g([
        [262, 52],
        [350, 51],
        [420, 53],
        [700, 53],
        [770, 50],
      ]),
      1.3,
      navy,
    );
    for (let i = 0; i < 6; i++)
      under.line(
        g([
          [308 + i * 13, 20],
          [308 + i * 13, 42],
        ]),
        7,
        i % 2 ? slate : black,
      );
    under.line(
      g([
        [300, 17],
        [300, 45],
        [381, 45],
        [381, 17],
        [300, 17],
      ]),
      1.4,
      navy,
    );
    under.line(
      g([
        [330, 12],
        [396, 12],
      ]),
      1.2,
      navy,
    );
    under.line(
      g([
        [772, 84],
        [800, 132],
        [838, 132],
      ]),
      1.2,
      navy,
    );
    under.line(
      g([
        [600, 142],
        [600, 168],
        [626, 168],
        [626, 142],
        [600, 142],
      ]),
      1.2,
      navy,
    );
    under.plate(
      g([
        [604, 146],
        [622, 146],
      ]),
      g([
        [604, 164],
        [622, 164],
      ]),
      black,
    );
  }
}

// Paint and lamps. The sheet has no colours, so these are ours.
function livery(top: Ink, under: Ink) {
  // The crew look over a dark panel, so the nose does not blind them.
  top.plate(
    [
      [15, -1.4],
      [60, -9],
      [99.5, -11],
    ],
    [
      [15, 1.4],
      [60, 9],
      [99.5, 11],
    ],
    navy,
    { lift: 0.5, wide: 4, step: 10 },
  );
  for (const s of sides) {
    const g = (path: Flat[]) => path.map(([x, y]): Flat => [x, s * y]);
    // A gold flash on each cheek and a dark walkway along the root.
    top.plate(
      g([
        [200, 66],
        [262, 66],
      ]),
      g([
        [200, 72],
        [262, 72],
      ]),
      gold,
    );
    top.plate(
      g([
        [640, 66],
        [760, 66],
      ]),
      g([
        [640, 76],
        [760, 74],
      ]),
      steel,
    );
    // Chevrons that point ahead, and a lit strip for the one who flies beside her.
    for (const x of [0, 26])
      top.plate(
        g([
          [664 + x, 128],
          [640 + x, 148],
          [664 + x, 168],
        ]),
        g([
          [677 + x, 128],
          [653 + x, 148],
          [677 + x, 168],
        ]),
        x ? gold : navy,
        { lift: 1.1 },
      );
    top.line(
      g([
        [392, 122],
        [430, 132],
      ]),
      3.4,
      ice,
      { lift: 1.4, glow: 1.2 },
    );
    top.line(
      g([
        [700, 47],
        [742, 47],
      ]),
      2.6,
      ice,
      { lift: 1.6, glow: 1.2 },
    );
  }
  letters(top, 'EDF', [596, 178], 22, [0.96, 0.27], navy);
  letters(top, 'EDF', [655, -195], 22, [-0.96, 0.27], navy);
  // A warning stripe ahead of the weapons bay.
  under.line(
    [
      [397, -38],
      [397, 38],
    ],
    3,
    gold,
  );
}

// The panels that come out of the wing and the tailplane, about their own pivots.
function loosePanel(b: HullBuilder, i: number, pivot: Vec3, fixed: boolean) {
  const starboard = i % 2 === 0;
  const place = (s: number, y: number, z: number): Vec3 => {
    const p = at(s, y, z);
    return fixed ? p : [p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]];
  };
  if (i > 1) {
    plank(
      b,
      place,
      [
        { le: tailFront, te: tailRoot, t: 6.5 },
        { le: tailTip, te: [tailTip[0] + 9, tailTip[1] - 1, tailTip[2] + 1], t: 2.6 },
      ],
      (c) => Math.min(1, Math.sqrt(c / 0.2)) * Math.min(1, (1 - c) / 0.4 + 0.03),
      (_, c) => (c > 0.72 ? slate : c < 0.1 ? gold : silver),
      { starboard, m: 7, cut: 16, marks: [0.1, 0.72], tip: 1.5, edge: slate },
    );
    return;
  }
  // The flap of the panel has the same width all the way, so it meets the leading edge short of the tip.
  const lerp = (a: Vec3, c: Vec3, t: number) => a.map((v, k) => v + (c[k] - v) * t) as Vec3;
  const rear: Vec3 = [757, 239.5, slotLevel(757)],
    outer = lerp(panelFront, panelTip, 0.93);
  plank(
    b,
    place,
    [
      { le: panelFront, te: rear, t: 10.5 },
      { le: lerp(panelFront, outer, 0.5), te: lerp(rear, [outer[0] + 7, outer[1], outer[2]], 0.5), t: 8.4 },
      { le: outer, te: [outer[0] + 7, outer[1], outer[2]], t: 4 },
    ],
    leading,
    (span, c, up) =>
      c < 0.085 ? slate : !up ? steel : span > 0.5 && span < 0.64 ? gold : span > 0.64 && span < 0.69 ? navy : pearl,
    { starboard, m: 9, cut: 30, marks: [0.085], spans: [0.5, 0.64, 0.69], edge: navy },
  );
  plank(
    b,
    place,
    [
      { le: [759.5, 240, slotLevel(759.5)], te: panelRoot, t: 10 },
      { le: [outer[0] + 8.5, outer[1] + 0.5, outer[2]], te: [panelTip[0] + 9, panelTip[1], panelTip[2]], t: 3.6 },
    ],
    trailing,
    (_, __, up) => (up ? silver : steel),
    { starboard, m: 4, cut: 40, edge: navy },
  );
  // The tip, with its lamp: red to port and green to starboard.
  plank(
    b,
    place,
    [
      { le: outer, te: [outer[0] + 14, outer[1] + 2, outer[2]], t: 4 },
      { le: panelTip, te: [panelTip[0] + 9, panelTip[1], panelTip[2]], t: 2.4 },
    ],
    (c) => Math.min(1, Math.sqrt(c / 0.2)) * Math.min(1, (1 - c) / 0.4 + 0.05),
    starboard ? 0x2bff8a : red,
    { starboard, m: 4, cut: 20, tip: 1.5, glow: 1.3 },
  );
}

// Three oleo legs on catapult shoes: two under the wing roots and one under
// the nose. The feet stand where every clamp and pad of Aurora expects them.
const legs: { top: Vec3; foot: Vec3; brace?: Vec3; size?: number }[] = [
  ...sides.map((s) => ({
    top: [-2.42, s * 1.5, -0.14] as Vec3,
    foot: [-2.95, s * 1.74, -1.575] as Vec3,
    brace: [-1.72, s * 1.42, -0.3] as Vec3,
  })),
  { top: [3.44, 0, -0.55], foot: [3.32, 0, -1.575], size: 0.92 },
];
// The main legs swing forward into the wing roots, and the nose leg draws straight up.
const folded = -1.92,
  drawn = 0.72;

/** Where the engines of each fighter blow, on her port side. One nozzle on the middle line serves both. */
export const jets: Record<Wing, Record<'main' | 'lift' | 'down' | 'retro' | 'side', Vec3>> = (() => {
  const twin: Record<'main' | 'lift' | 'down' | 'retro' | 'side', Vec3> = {
    main: [-6.48, 1.72, 0],
    lift: [-2.16, 1.73, -1.03],
    down: [-2.5, 1.72, 1.2],
    retro: [3.54, 0.72, -0.16],
    side: [-1.55, 2.98, 0.28],
  };
  return {
    corinari: twin,
    takaran: twin,
    eagle: {
      main: at(930, 0, -5),
      // The exits under her wings, the two vents on each cheek and the front of each shoulder fairing.
      lift: at(613, 155, -58),
      down: at(309, 86, -6),
      retro: at(330, 84, -3),
      side: at(309, 122, -37),
    },
  };
})();

export function eagleParts(detail = 0.65) {
  return coarse(detail, () => parts(detail));
}
function parts(detail: number) {
  const wings = hinges.map(({ pivot }, i) => {
    const b = new HullBuilder();
    loosePanel(b, i, pivot, false);
    return b.geometry();
  });
  // Plain legs for the two fighters that stand in for her.
  const struts = new HullBuilder();
  for (const { foot } of legs) {
    spin(
      struts,
      [foot[0], foot[1], -1.42],
      [
        [0.11, 0],
        [0.11, 0.42],
        [0.075, 0.46],
        [0.075, 0.97],
      ],
      silver,
      { axis: 'z', n: 12 },
    );
    block(struts, foot[0], foot[1], -1.5, 0.9, 0.42, 0.15, slate, { n: 10, round: 5, bevel: 0.05 });
  }
  // Her own, all down at once for a parked row, and one by one about their trunnions.
  const gear = new HullBuilder();
  for (const { top, foot, ...o } of legs) leg(gear, top, foot, o);
  const loose = legs.map(({ top, foot, brace, size }) => {
    const b = new HullBuilder(),
      from = ([x, y, z]: Vec3): Vec3 => [x - top[0], y - top[1], z - top[2]];
    leg(b, [0, 0, 0], from(foot), { brace: brace && from(brace), size });
    return b.geometry();
  });
  return {
    bodies: {
      eagle: eagleGeometry(true, detail),
      takaran: interceptorGeometry('takaran', detail),
      corinari: interceptorGeometry('corinari', detail),
    },
    wings,
    struts: struts.geometry(),
    gear: gear.geometry(),
    legs: loose,
  };
}

export function makeEagle(parts: ReturnType<typeof eagleParts>, material: Material) {
  const root = new Group();
  const gear = new Group(),
    struts = new Mesh(parts.struts, material);
  const own = parts.legs.map((geometry, i) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.fromArray(legs[i].top);
    return mesh;
  });
  gear.add(struts, ...own);
  const frame = new Mesh(parts.bodies.eagle, material);
  root.add(frame, gear);
  const panels = parts.wings.map((geo, i) => {
    const panel = new Mesh(geo, material);
    panel.position.fromArray(hinges[i].pivot);
    root.add(panel);
    return panel;
  });
  const out = new Quaternion();
  // `spread` is how far out a stage of the flight lets her wings come. The
  // sheet has them in for space flight, so they only move where there is air.
  function rig(extension: number, spread: number, air = false) {
    for (const [i, panel] of panels.entries())
      panel.quaternion.slerpQuaternions(hinges[i].stowed, out, air ? spread : 0);
    struts.position.z = (1 - extension) * 1.1;
    for (const [i, mesh] of own.entries()) {
      if (i < 2) mesh.rotation.y = folded * (1 - extension);
      else mesh.position.z = legs[i].top[2] + drawn * (1 - extension);
    }
    gear.visible = extension > 0.012;
  }
  function equip(type: Wing) {
    frame.geometry = parts.bodies[type];
    for (const panel of [...panels, ...own]) panel.visible = type === 'eagle';
    struts.visible = type !== 'eagle';
  }
  rig(1, 0);
  equip('eagle');
  return { root, rig, equip };
}
