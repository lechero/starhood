import type { Vec3 } from '../../lib/astro/kepler';
import { magpieGuns } from '../gun-points';
import {
  amber,
  at,
  beacon,
  bell,
  blade,
  cap,
  carbon,
  drum,
  ease,
  glass,
  green,
  ice,
  lamp,
  mirror,
  navy,
  outline,
  pearl,
  pit,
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
  white,
  type Built,
  type Ctx,
} from './kit';

// The Magpie, a free captain's light armed trader, bought second-hand. A
// short wedge cabin stands forward under a band of bridge windows. Behind it
// an open keel beam carries a rack of pods down each side, so the load shows
// as it is carried: port before starboard, the after bays first. The wide
// stern quarter holds twin drives and a pair of radiators, and two cradles
// hang under it side by side, open below, for the small craft she works with.
// Her guns are parts on her mounts (src/lib/fitting/class-frames.ts), so this
// hull draws none.

/** Metres to one unit of her frame: 140 m over the 240 stations of a class hull. */
export const magpieMetresPerUnit = 140 / 240;
/**
 * The radiator pair for whoever draws on it: a place so far out along a panel (0 at
 * the root), at a station from after edge to fore, so far off its face. Hull units.
 */
export const magpieRadiator = { cant: 0.42, span: 25.8, aft: 27, fore: 52 };
export function onRadiator(side: number, reach: number, s: number, lift = 0): Vec3 {
  const { cant, span } = magpieRadiator, run = Math.cos(cant), climb = Math.sin(cant);
  return point(s, side * (21 + span * reach * run - climb * lift), 7.6 + span * reach * climb + run * lift);
}
/** One freight pod in metres: long, wide and high. Her shuttle carries the same pod. */
export const magpiePodMetres: Vec3 = [4.6, 3.6, 3.4];
/**
 * Where a cradle's four clamps take a small craft, in metres from her middle:
 * so far fore and aft, so far abeam, and so far above. Her lifting lugs stand there.
 */
export const magpieGrip = { fore: 5, abeam: 1.5, above: 2.1 };
// The station a small craft hangs about, how far out, and the height of the
// clamp jaws that hold her.
const berth = 41,
  abeam = 15,
  grip = -11.6;
const reach = magpieGrip.fore / magpieMetresPerUnit,
  jaws = magpieGrip.abeam / magpieMetresPerUnit;
/** The middle of each cradle, where a 19 m shuttle hangs: port, then starboard. Her frame, hull units. */
export const magpieCradles: Vec3[] = [1, -1].map((side): Vec3 => [
  berth - 120,
  side * abeam,
  Math.round((grip - magpieGrip.above / magpieMetresPerUnit) * 10) / 10,
]);
// The docking collar on the port wall of the cabin.
const lock = 190,
  lockZ = 2.2;
/** The middle of the docking collar's outer face, on the port side of the cabin. Her frame, hull units. */
export const magpieCollar: Vec3 = [lock - 120, 19.3, lockZ];

// Station, half beam, crown, keel and corner radius.
const cabin = [
  [175, 12, 10.4, -8.4, 2.6],
  [180, 16, 13, -10, 3.4],
  [200, 16, 13, -10, 3.4],
  [212, 14, 7.2, -9.6, 3],
  [228, 9.6, 2.8, -8, 2.4],
  [238, 5.4, -0.2, -6, 1.6],
];
const stern = [
  [19, 24.5, 8, -6.4, 3.4],
  [24, 28, 9, -7, 4],
  [56, 28, 9, -7, 4],
  [64, 19, 8, -6.4, 3.4],
  [70, 6, 6, -5, 2],
];
// A chamfered section: flat keel, flared bilge, upright wall with a paint
// band marked on it, chamfered shoulder and flat deck.
const bilge = 0.28,
  flat = 0.54;
const section =
  (k: number) =>
  ([, half, top, bottom, radius]: number[]) => {
    const h = top - bottom;
    return outline(
      mirror([
        [half * flat, bottom, radius * 0.7],
        [half, bottom + h * bilge],
        [half, bottom + h * 0.46, 0],
        [half, bottom + h * 0.58, 0],
        [half, top - h * 0.22],
        [half * 0.64, top, radius * 0.7],
      ]),
      radius,
      k,
    );
  };
// The underside of such a hull at a station, so far from the keel.
const under = (knots: number[][], s: number, y: number) => {
  const [, half, top, bottom] = ease(knots, s),
    out = (Math.abs(y) - half * flat) / (half * (1 - flat));
  return bottom + Math.max(0, out) * (top - bottom) * bilge;
};
/**
 * Her two plated bodies, for what a yard lays on them later: the knots each is
 * swept through (station, half beam, crown, keel, corner radius) and the
 * section at a knot, `k` points to a rounded corner.
 */
export const magpieBodies = { cabin, stern, section };
/**
 * A cradle as the stern quarter carries it, in hull units: the station a craft
 * hangs about and how far out, the stations its rails run between and how far
 * they stand apart, the height of the frame and of the clamp jaws, and how far
 * fore and aft of the middle the clamps close.
 */
export const magpieCradleRig = { berth, abeam, from: 22, to: 60, half: 10, level: grip + 2, grip, reach, jaws };
// The bridge windows: one band over the brow of the cabin, from wall to wall.
const glazed = (s: number, f: number) => s > 200 && s < 212 && f > 0.6;

// The keel beam: two chords low down and one above, laced between frames.
const beamAft = 66,
  beamFore = 177,
  chord = 4,
  low = -3.5,
  apex = 7.6;
// Ten bays of pods a side, and where a pod sits in its rack.
const bays = 10,
  firstBay = 72,
  pitch = 9.2,
  rackY = 8.4,
  podZ = -1;
/** Her pod racks, in hull units: so many bays a side from this station at this pitch, and where a pod sits abeam and above. */
export const magpieRacks = { bays, firstBay, pitch, y: rackY, z: podZ };
const [podLong, podWide, podHigh] = magpiePodMetres.map((m) => m / magpieMetresPerUnit);
const drive = 15;
// The gun tub on the beam with the level of its floor, and the ring under
// the cabin.
const [[tubX, , tubZ], [chinX, , chinZ]] = magpieGuns,
  tub = tubX + 120,
  chin = chinX + 120;

function pod(c: Ctx, s0: number, side: number, tone: number) {
  const y = side * rackY,
    s1 = s0 + podLong,
    mid = at((s0 + s1) / 2);
  // On the chart a pod is a plain box, so twenty of them stay cheap.
  if (!c.mid) return c.b.box(mid, y, podZ, podLong, podWide, podHigh, tone);
  slab(c, s0, s1, y, podWide, podZ - podHigh / 2, podZ + podHigh / 2, tone, {
    round: 0.9,
    bevel: 0.6,
    ends: shade(tone, -0.2),
  });
  // Two lashing bands, a label on the lid and the seal lamp on the outer wall.
  for (const s of [s0 + 1.5, s1 - 1.5])
    c.b.box(at(s), y, podZ, 0.9, podWide + 0.4, podHigh + 0.4, shade(tone, -0.42));
  if (!c.fine) return;
  c.b.box(mid, y, podZ + podHigh / 2 + 0.06, 2.6, podWide * 0.5, 0.2, tone === white ? slate : white);
  c.b.box(mid, y + side * (podWide / 2 + 0.06), podZ + 1.3, 1.1, 0.2, 0.6, green, 1.2);
}

/** Her two drive bells: how far off the keel line each is, the radius of its lip and the station of its root. */
export const magpieBells = { y: [-drive, drive], r: 9.4, root: 21.5 };

export function magpie(c: Ctx): Built {
  const { b, paint } = c;
  const engines = magpieBells.y;
  const k = c.fine ? 4 : c.mid ? 2 : 1,
    shape = section(k),
    round = c.fine ? 20 : c.mid ? 12 : 8;
  const cargo = [white, paint, silver, white, shade(amber, -0.2), pearl, paint, steel];

  // The stern quarter: white over slate bilges, closed aft by the thrust
  // bulkhead the two bells hang on.
  const quarter = sweep(
    c,
    stern,
    shape,
    (s, y, z) => {
      const [, half, top, bottom] = ease(stern, s),
        f = (z - bottom) / (top - bottom);
      if (s < 24 || f < 0.26) return slate;
      if (Math.abs(y) > half * 0.97 && f > 0.46 && f < 0.58) return silver;
      return f > 0.95 ? pearl : white;
    },
    { step: c.fine ? 3 : c.step },
  );
  cap(c, quarter[0], carbon);
  cap(c, quarter.at(-1)!, steel);
  for (const y of engines) bell(c, y, magpieBells.r, { root: magpieBells.root });
  if (c.fine) {
    // The service hatch between the bells.
    b.box(at(18.9), 0, 1, 0.5, 5, 7, slate);
    for (const z of [-1.6, 3.6]) b.box(at(18.7), 0, z, 0.5, 3.6, 0.6, amber);
  }

  // The radiator pair: a square panel canted up from each shoulder, ribbed
  // on both faces, with the running lights on their tips.
  const { cant, span } = magpieRadiator,
    [run, climb] = [Math.cos(cant), Math.sin(cant)];
  for (const side of sides) {
    const out = (reach: number, s: number, lift = 0) => onRadiator(side, reach, s, lift);
    blade(
      c,
      [
        { lead: out(0, 52), trail: out(0, 27), thick: 1.5 },
        { lead: out(1, 50), trail: out(1, 29), thick: 0.8 },
      ],
      [0, -side * climb, run],
      shade(slate, -0.22),
      steel,
    );
    if (c.mid) slab(c, 28, 51, side * 20.4, 3.4, 6.2, 9, steel, { round: 0.7, bevel: 1 });
    if (c.fine)
      // Heat pipes down both faces, and the headers they run between.
      for (const face of sides) {
        for (const s of [32, 36, 40, 44, 48])
          tube(c, out(0.04, s, face * 0.75), out(0.96, s, face * 0.45), 0.28, amber, { glow: 0.6, seg: 4 });
        for (const reach of [0.04, 0.96])
          tube(c, out(reach, 30.5, face * 0.7), out(reach, 49.5, face * 0.7), 0.4, steel, { seg: 5 });
      }
  }
  const lights = sides.map((side) =>
    beacon(c, 40, side * (21.5 + span * run), 7.9 + span * climb, side > 0 ? red : green),
  );

  // The keel beam. On the chart it is one member. Closer, a keel strake and
  // three chords, with a frame at each bay and the lacing between them.
  if (!c.mid) slab(c, beamAft, beamFore, 0, 8.4, -5, 5.4, silver, { round: 1.4, bevel: 0 });
  else {
    slab(c, beamAft, beamFore, 0, 5.2, -5, -4.2, steel, { round: 0.3, bevel: 0 });
    for (const side of sides)
      tube(c, point(beamAft, side * chord, low), point(beamFore, side * chord, low), 0.8, silver, {
        seg: 6,
        open: true,
      });
    tube(c, point(beamAft, 0, apex), point(beamFore, 0, apex), 0.85, pearl, { seg: 6, open: true });
    for (let i = 0; i <= bays; i++) {
      const s = firstBay + i * pitch;
      for (const side of sides)
        tube(c, point(s, side * chord, low), point(s, 0, apex), 0.5, silver, { seg: 5, open: true });
      b.box(at(s), 0, low - 0.6, 0.9, 2 * chord, 0.7, silver);
      if (!c.fine || i === bays) continue;
      const [from, to] = i % 2 ? [s + pitch, s] : [s, s + pitch];
      for (const side of sides)
        tube(c, point(from, side * chord, low), point(to, 0, apex), 0.34, steel, { seg: 4, open: true });
      tube(c, point(from, -chord, low - 0.6), point(to, chord, low - 0.6), 0.3, steel, { seg: 4, open: true });
    }
    if (c.fine) {
      // A coolant line and a cable tray along the top chord.
      tube(c, point(68, 1.3, apex + 0.5), point(176, 1.3, apex + 0.5), 0.3, amber, { glow: 0.6, seg: 4 });
      tube(c, point(68, -1.3, apex + 0.4), point(176, -1.3, apex + 0.4), 0.36, slate, { seg: 4 });
    }
    // The gun tub: a ringed platform on the beam amidships, for the deck ring.
    slab(c, tub - 4.6, tub + 4.6, 0, 6.4, apex - 1, tubZ - 0.2, slate, { round: 0.8, bevel: 0.8 });
    spin(
      c,
      tub,
      0,
      tubZ,
      [
        [4.9, -1.4],
        [5.1, 0],
        [5.1, 0.9],
        [4.5, 0.9],
        [4.5, 0],
        [0, 0],
      ],
      steel,
      { seg: c.fine ? 16 : 10 },
    );
    if (c.fine)
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4;
        b.box(at(tub) + 4.8 * Math.cos(a), 4.8 * Math.sin(a), tubZ + 1.05, 0.9, 0.9, 0.3, j % 2 ? amber : silver);
      }
  }

  // The pod racks: two bearers under each seat, a rail along their ends and
  // a post at every frame. A seat is filled where the hold is.
  const laden = Math.round((c.racks * 2 * bays) / 8);
  for (let n = 0; n < 2 * bays; n++) {
    const bay = n >> 1,
      side = n % 2 ? -1 : 1,
      s0 = firstBay + bay * pitch + (pitch - podLong) / 2;
    if (c.mid)
      for (const s of [s0 + 1.5, s0 + podLong - 1.5]) b.box(at(s), side * 8.3, -4.45, 1, 8.6, 0.9, steel);
    if (n < laden) pod(c, s0, side, cargo[(bay * 3 + (side > 0 ? 0 : 5)) % cargo.length]);
    else if (c.fine)
      // An empty seat shows its four locks.
      for (const s of [s0 + 0.6, s0 + podLong - 0.6])
        for (const edge of sides) b.box(at(s), side * rackY + edge * (podWide / 2 - 0.5), -3.6, 0.9, 0.9, 0.9, amber);
  }
  if (c.mid)
    for (const side of sides) {
      tube(c, point(firstBay, side * 12.5, -4.45), point(firstBay + bays * pitch, side * 12.5, -4.45), 0.5, slate, {
        seg: 5,
      });
      if (c.fine)
        for (let i = 0; i <= bays; i++) {
          const s = firstBay + i * pitch;
          b.box(at(s), side * 12.5, -3.2, 0.8, 0.8, 2.6, slate);
          b.box(at(s), side * 12.5, -1.7, 0.9, 0.9, 0.5, i % 5 ? silver : amber);
        }
    }

  // Reaction mass: a sphere either side of the beam, hard against the cabin.
  for (const side of sides) {
    drum(c, 164.2, 174.6, side * 9.6, 0.4, 5.2, white, { seg: round, head: 5.2 });
    if (c.mid)
      turn(
        c,
        side * 9.6,
        0.4,
        [
          [168.3, 5.22],
          [168.3, 5.6],
          [170.5, 5.6],
          [170.5, 5.22],
        ],
        slate,
        { seg: round },
      );
    if (c.fine) tube(c, point(169.4, side * 6, 4), point(169.4, side * 1.2, apex), 0.4, silver, { seg: 5 });
  }

  // The sensor mast behind the cabin: a house at its foot, a yard, a dish
  // and a lamp at the truck.
  tube(c, point(171.5, 0, apex), point(171.5, 0, 26.4), 0.6, silver, { r2: 0.34 });
  if (c.mid) {
    slab(c, 169.6, 173.4, 0, 4.4, 8.3, 10.8, slate, { round: 0.6, bevel: 0.5 });
    slab(c, 170.9, 172.1, 0, 11, 21.6, 22.6, white, { round: 0.3, bevel: 0.2 });
    spin(
      c,
      171.5,
      0,
      26.2,
      [
        [0.5, 0],
        [0.7, 1.1],
        [2.5, 1.9],
        [2.7, 2.3],
        [0.6, 1.6],
        [0, 1.6],
      ],
      white,
      { seg: c.fine ? 14 : 8 },
    );
    beacon(c, 171.5, 0, 29, amber, 0.8);
  }
  if (c.fine)
    for (const side of sides) {
      spin(
        c,
        171.5,
        side * 4.6,
        22.6,
        [
          [0.9, 0],
          [0.9, 0.8],
          [0.6, 1.2],
          [0, 1.3],
        ],
        slate,
        { seg: 8 },
      );
      tube(c, point(171.5, side * 5.3, 22.6), point(171.1, side * 5.5, 30.6), 0.14, silver, { seg: 4 });
    }

  // The cabin: a wedge, white over slate, with the one band of the
  // operator's paint along its wall and the bridge windows over its brow.
  const half = (s: number) => ease(cabin, s)[1],
    roof = (s: number) => ease(cabin, s)[2],
    keel = (s: number) => ease(cabin, s)[3],
    wall = (s: number, f: number) => keel(s) + (roof(s) - keel(s)) * f;
  const share = (s: number, z: number) => (z - keel(s)) / (roof(s) - keel(s));
  const house = sweep(
    c,
    cabin,
    shape,
    (s, y, z) => {
      const f = share(s, z);
      if (s > 232) return slate;
      if (glazed(s, f)) return glass;
      if (Math.abs(y) > half(s) * 0.97 && f > 0.46 && f < 0.58) return paint;
      if (f < 0.26) return slate;
      return f > 0.95 ? pearl : white;
    },
    { step: c.fine ? 3 : c.step, glow: (s, _y, z) => (glazed(s, share(s, z)) ? 0.42 : 0) },
  );
  cap(c, house[0], steel);
  cap(c, house.at(-1)!, slate, 0, 2);
  if (c.fine) {
    // Frames across the glazing: five over the brow and two down each wall.
    const brow = [200.2, 204, 208, 211.8];
    for (const across of [-0.68, -0.34, 0, 0.34, 0.68])
      for (let j = 0; j + 1 < brow.length; j++) {
        const [s0, s1] = [brow[j], brow[j + 1]];
        tube(
          c,
          point(s0, across * 0.64 * half(s0), roof(s0) + 0.08),
          point(s1, across * 0.64 * half(s1), roof(s1) + 0.08),
          0.24,
          white,
          { seg: 4, open: true },
        );
      }
    for (const side of sides)
      for (const s of [204, 208]) {
        const y = side * (half(s) + 0.05);
        tube(c, point(s, y, wall(s, 0.6)), point(s, y, wall(s, 0.76)), 0.24, white, { seg: 4, open: true });
      }
  }
  if (c.mid) {
    // Cabin ports under the band, clear of the collar, and two for the crew
    // forward of the bridge.
    const ports = c.fine ? [182.5, 186, 189.5, 193, 196.5] : [184.5, 195.5];
    for (const side of sides) {
      for (const s of ports) {
        if (side > 0 && Math.abs(s - lock) < 5) continue;
        b.box(at(s), side * (half(s) + 0.05), -1.6, 1.8, 0.5, 1.3, s === 193 ? lamp : ice, 1.5);
      }
      if (c.fine)
        for (const s of [216, 221]) b.box(at(s), side * (half(s) + 0.02), wall(s, 0.38), 1.5, 0.5, 1, ice, 1.5);
    }
  }

  // The ring under the chin, flush with the keel.
  if (c.mid)
    spin(
      c,
      chin,
      0,
      chinZ,
      [
        [4.3, 0.5],
        [4.3, -0.12],
        [3.5, -0.12],
        [3.5, 0.2],
      ],
      steel,
      { seg: c.fine ? 16 : 10 },
    );

  // The docking collar on the port wall: a flange, a lip and the hatch.
  tube(c, point(lock, 15.6, lockZ), point(lock, 18.5, lockZ), 4.4, silver, { seg: round });
  tube(c, point(lock, 18.5, lockZ), point(lock, magpieCollar[1], lockZ), 3.7, slate, { seg: round, ends: navy });
  if (c.mid) b.box(at(lock), 16.25, 7.3, 2.2, 0.6, 0.7, lamp, 1.5);
  if (c.fine) {
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4 + Math.PI / 8;
      b.box(at(lock) + 4.05 * Math.cos(a), 18.7, lockZ + 4.05 * Math.sin(a), 0.8, 0.6, 0.8, amber);
    }
    // The crew door to starboard, and the rungs up to the roof beside it.
    b.box(at(lock), -16.1, 1.2, 3.6, 0.3, 6.4, silver);
    b.box(at(lock), -16.2, 3, 1.4, 0.3, 1.2, ice, 1.2);
    for (let j = 0; j < 5; j++) b.box(at(197.6), -16.2, -2.4 + j * 2.1, 1.6, 0.5, 0.3, steel);
  }

  // The foredeck: a hatch, the headlamps and a white light on the bow.
  if (c.mid) {
    spin(
      c,
      221,
      0,
      roof(221) - 0.7,
      [
        [2, 0],
        [2, 1],
        [1.5, 1.3],
        [0, 1.3],
      ],
      steel,
      { seg: c.fine ? 12 : 8 },
    );
    for (const side of sides) b.box(at(238.3), side * 2.7, -3.1, 0.6, 1.5, 1, lamp, 1.7);
  }
  beacon(c, 235, 0, roof(235) + 0.5, ice, 0.8);
  if (c.fine) {
    // Two whips and a small dish on the after corners of the roof.
    tube(c, point(181, 9, 12.9), point(180, 9.4, 21), 0.14, silver, { seg: 4 });
    spin(
      c,
      181.8,
      -8.6,
      13,
      [
        [0.4, 0],
        [0.5, 0.8],
        [1.7, 1.4],
        [1.8, 1.7],
        [0.4, 1.2],
        [0, 1.2],
      ],
      white,
      { seg: 10 },
    );
    // Thruster blocks on the corners of the cabin and of the stern quarter.
    for (const side of sides) {
      for (const [s, y, z] of [
        [178.6, 15.4, 5.9],
        [26.4, 28, 5.4],
        [54, 28, 5.4],
      ]) {
        b.box(at(s), side * (y + 0.3), z, 3, 1, 2.2, slate);
        for (const v of [-0.7, 0.7]) b.box(at(s) + v, side * (y + 0.85), z, 0.9, 0.3, 1.2, pit);
      }
    }
  }

  // The cradles under the stern quarter, side by side and open below. Each
  // is a frame on four hangers, four clamps that close on a craft's lifting
  // lugs, and a lamp over her back.
  if (c.mid)
    for (const side of sides) {
      const y = side * abeam,
        level = grip + 2;
      for (const edge of sides) {
        slab(c, 22, 60, y + edge * 10, 1.4, level - 0.65, level + 0.65, steel, { round: 0.3, bevel: 0 });
        for (const s of [27, 55]) {
          const top = under(stern, s, y + edge * 10) + 0.4;
          b.box(at(s), y + edge * 10, (top + level) / 2, 1.3, 1.3, top - level, slate);
        }
      }
      for (const s of [22.7, 59.3]) b.box(at(s), y, level, 1.4, 20, 1.1, steel);
      for (const end of sides) {
        const s = berth + end * reach;
        b.box(at(s), y, level, 1.6, 20, 1.2, slate);
        for (const edge of sides) {
          const jaw = y + edge * jaws;
          b.box(at(s), jaw, grip + 1, 1.2, 1, 2, steel);
          b.box(at(s), jaw, grip + 0.25, 2.2, 1.5, 0.5, amber);
        }
      }
      // The lamp is dark while the cradle is empty. A ship with a craft in it lights hers.
      b.box(at(berth), y, level, 2.4, 2.4, 1, slate);
      b.box(at(berth), y, level - 0.7, 1.5, 1.5, 0.5, navy);
      if (c.fine) {
        // The winch between the clamps, and the line to each.
        slab(c, berth - 2.4, berth + 2.4, y, 3.4, level + 0.5, level + 2.2, steel, { round: 0.6, bevel: 0.5 });
        for (const end of sides)
          tube(c, point(berth, y, level + 1.2), point(berth + end * reach, y, level + 0.7), 0.22, silver, { seg: 4 });
      }
    }

  // The pod crane on the starboard shoulder, its jib stowed forward along
  // the beam.
  if (c.mid) {
    const foot = point(61, -13.5, 8.4),
      head = point(61, -13.5, 15.6),
      tip = point(101, -2.2, 10.4);
    tube(c, foot, head, 1.1, slate, { r2: 0.8 });
    slab(c, 58.6, 63.4, -13.5, 3.6, 14.6, 16.8, steel, { round: 0.6, bevel: 0.6 });
    tube(c, point(62.6, -13.1, 15.8), tip, 0.62, white, { r2: 0.42 });
    b.box(at(101.4), -2.1, 9.6, 2.2, 1.6, 1.4, amber);
    if (c.fine) {
      tube(c, point(60, -13.5, 16.6), point(92, -4.7, 12.2), 0.16, silver, { seg: 4 });
      for (const t of [0.3, 0.6]) {
        const s = 62.6 + (101 - 62.6) * t;
        b.box(at(s), -13.1 + 10.9 * t, 15.8 - 5.4 * t, 1.4, 1.5, 1.5, amber);
      }
      b.box(at(100), -2.4, 8.9, 1.2, 3, 0.8, slate);
    }
  }

  if (c.mid)
    // Slate lockers along the walls of the stern quarter.
    for (const side of sides) slab(c, 31, 50, side * 28.5, 2.2, -1.6, 4.6, slate, { round: 0.6, bevel: 1.2 });

  if (c.fine) {
    // The after deck: vents, tie-downs, and the class code on its port side.
    for (const side of sides) {
      b.box(at(29), side * 14.2, 9.06, 9, 5, 0.2, navy);
      for (let i = 0; i < 5; i++) b.box(at(25.8 + i * 1.6), side * 14.2, 9.2, 0.7, 4.2, 0.2, slate);
      for (const s of [24.5, 35, 45.5, 56]) b.box(at(s), side * 11.6, 9.2, 1, 1, 0.5, amber);
    }
    // A slate pad in the middle of the deck, and a walkway on the cabin roof.
    b.box(at(40), 0, 9.03, 30, 19, 0.08, slate);
    b.box(at(40), 0, 9.08, 26, 15, 0.08, shade(slate, 0.12));
    b.box(at(190), 0, 13.02, 17, 9, 0.08, slate);
    b.box(at(46), 13.8, 9.04, 9.6, 6.4, 0.1, navy);
    stencil(c, 'MG', 46, 13.8, 9.12, 4.4);
    b.box(at(42), -14.2, 9.06, 6, 5, 0.2, slate);
    b.box(at(42), -14.2, 9.2, 4.4, 3.4, 0.2, silver);

    // What the years have left on her: scuffed plating, soot round the
    // drives, and one plate on the starboard wall that came off another ship.
    const worn = shade(white, -0.14),
      soot = shade(slate, -0.35);
    for (const [s, l, z] of [
      [58, 9, 3.4],
      [45, 7, 6.2],
      [27.5, 3, 5.6],
    ])
      for (const side of sides) b.box(at(s + side * 1.5), side * (s > 56 ? 26.3 : 28.02), z, l, 0.16, 0.5, worn);
    for (const side of sides) {
      b.box(at(26.6), side * 28.02, 1.4, 4.2, 0.16, 4.6, soot);
      b.box(at(22.2), side * 9, 8.92, 2.4, 9, 0.12, soot);
    }
    for (const [s, y, l, w] of [
      [186, 6.6, 9, 0.7],
      [193, -4.2, 6, 0.5],
      [184, -7.8, 4, 0.9],
    ])
      b.box(at(s), y, 13.03, l, w, 0.1, worn);
    b.box(at(186), 16.02, -2.9, 7, 0.16, 0.5, worn);
    b.box(at(184.4), -16.06, 4.6, 8.4, 0.3, 5.6, shade(steel, 0.18));
    for (const s of [180.9, 187.9])
      for (const z of [2.4, 6.8]) b.box(at(s), -16.22, z, 0.5, 0.2, 0.5, navy);
    b.box(at(184.4), -16.22, 4.6, 0.3, 0.2, 4.6, slate);
  }

  return { engines, lights };
}
