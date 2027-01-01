import type { Vec3 } from '../../lib/astro/kepler';
import { mixedLoad, stowage } from '../../lib/uncharted/pods';
import { magpie as sheet } from '../../lib/uncharted/ship';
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
  white,
  type Built,
  type Ctx,
} from './kit';
import { drawParkedArm, drawRail } from './magpie-arm';
import { drawCargo, drawRacks, magpieMetresPerUnit, magpiePodMetres, magpieRacks } from './magpie-cargo';

// The Magpie, a free captain's light armed trader, bought second-hand. A
// short wedge cabin stands forward under a band of bridge windows. Behind it
// an open keel beam carries racks of pods down each side, two high over the
// after bays, so the load shows as it is carried. An arm on a rail along the
// starboard racks lifts pods in and out (magpie-cargo.ts, magpie-arm.ts). A
// pressure tube runs through the beam, between the two rows of pods and under
// the arm, so her crew can walk aft to the engines. The wide stern quarter
// holds twin drives and a pair of radiators, and two cradles hang under it side
// by side, open below, for the small craft she works with. On its deck stand
// the engine house, with a light on, and three scout drones in a nest. Her guns are parts on her mounts
// (src/lib/fitting/class-frames.ts), so this hull draws none.

export { magpieMetresPerUnit, magpiePodMetres, magpieRacks };
/**
 * The radiator pair for whoever draws on it: a place so far out along a panel (0 at
 * the root), at a station from after edge to fore, so far off its face. Hull units.
 */
export const magpieRadiator = { cant: 0.42, span: 25.8, aft: 27, fore: 52 };
export function onRadiator(side: number, reach: number, s: number, lift = 0): Vec3 {
  const { cant, span } = magpieRadiator, run = Math.cos(cant), climb = Math.sin(cant);
  return point(s, side * (21 + span * reach * run - climb * lift), 7.6 + span * reach * climb + run * lift);
}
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
/** How far out the wall of one of her bodies is at a station and a height, rounded shoulder and all. */
const wallAt = (knots: number[][], s: number, z: number) => {
  const ring = section(4)(ease(knots, s));
  let out = 0;
  ring.forEach(([y, h], i) => {
    const [y2, h2] = ring[(i + 1) % ring.length];
    if (h === h2 || z < Math.min(h, h2) || z > Math.max(h, h2)) return;
    out = Math.max(out, y + ((y2 - y) * (z - h)) / (h2 - h));
  });
  return out;
};
// The bridge windows: one band over the brow of the cabin, from wall to wall.
const glazed = (s: number, f: number) => s > 200 && s < 212 && f > 0.6;

// The keel beam: two chords low down and one above, laced between frames.
const beamAft = 60,
  beamFore = 177,
  chord = 4,
  low = -3.5,
  apex = 7.6;
const { bays, firstBay, pitch } = magpieRacks;
const drive = 15;
// The gun tub on the beam with the level of its floor, and the ring under
// the cabin.
const [[tubX, , tubZ], [chinX, , chinZ]] = magpieGuns,
  tub = tubX + 120,
  chin = chinX + 120;

/** Her three scout drones, folded in their nest on the after deck: their stations, how far out they stand and the height of the deck. */
export const magpieScouts = { stations: [37, 40.2, 43.4], y: -14.2, deck: 9 };

/**
 * The crew's way aft: a pressure tube inside the keel beam, from the after
 * bulkhead of the cabin to the stern quarter. It is 2.6 m across, which is what
 * the lacing leaves free. The pods stand either side of it and the arm's rail
 * runs over it. Hull units: its two ends, the height of its middle, its radius,
 * and the trunk that climbs from it to the gun tub.
 */
export const magpiePassage = { from: 66, to: 177, z: -0.75, r: 2.25, trunk: tub };
/** The stations of its windows: one in the middle of every bay. */
export const passageWindows = Array.from({ length: bays }, (_, i) => firstBay + (i + 0.5) * pitch);

/** Her two drive bells: how far off the keel line each is, the radius of its lip and the station of its root. */
export const magpieBells = { y: [-drive, drive], r: 9.4, root: 21.5 };

// The tube itself: plain at a distance, and closer with a hoop at every frame,
// a window to each side and one overhead in every bay, a lit hatch at both
// ends and the trunk up to the gun tub.
export function drawPassage(c: Ctx) {
  const { from, to, z, r, trunk } = magpiePassage,
    seg = c.fine ? 12 : 8;
  tube(c, point(from, 0, z), point(to, 0, z), r, white, { seg, open: true });
  // Where it comes out of the cabin and goes into the stern: a bellows, in her paint.
  for (const s of [71.6, 173.4])
    turn(c, 0, z, [[s - 1.1, r - 0.1], [s - 1.1, r + 0.75], [s + 1.1, r + 0.75], [s + 1.1, r - 0.1]], c.paint, { seg });
  tube(c, point(trunk, 0, z + r - 0.3), point(trunk, 0, apex - 0.6), 1.25, pearl, { seg: 8, open: true });
  if (!c.fine) return;
  for (let i = 0; i <= bays; i++) {
    const s = firstBay + i * pitch;
    turn(c, 0, z, [[s - 0.35, r - 0.05], [s - 0.35, r + 0.28], [s + 0.35, r + 0.28], [s + 0.35, r - 0.05]], slate, { seg });
    // It rests on the cross member of the frame.
    c.b.box(at(s), 0, z - r - 0.35, 0.8, 2.6, 1.1, steel);
  }
  for (const [i, s] of passageWindows.entries()) {
    for (const side of sides) c.b.box(at(s), side * (r - 0.02), z + 0.35, 2.6, 0.34, 1, i % 4 === 1 ? lamp : ice, 1.5);
    c.b.box(at(s), 0, z + r, 2.2, 1, 0.24, ice, 1.2);
  }
  // A grab rail along each shoulder of it, for whoever goes outside.
  for (const side of sides)
    tube(c, point(firstBay, side * 1.5, z + 1.95), point(firstBay + bays * pitch, side * 1.5, z + 1.95), 0.14, amber, { seg: 4 });
}

/**
 * The engine house: a small glazed deckhouse at the fore end of the after deck,
 * over the reactor, where whoever keeps her engines stands. Its stations, half
 * its width, the deck it stands on and its roof. Hull units.
 */
export const magpieEngineHouse = { from: 46, to: 55, half: 4.4, deck: 9, roof: 13.4 };
function drawEngineHouse(c: Ctx) {
  const { b } = c,
    { from, to, half, deck, roof } = magpieEngineHouse,
    mid = (from + to) / 2,
    pane = deck + 2.9;
  slab(c, from, to, 0, 2 * half, deck - 0.5, roof, white, { round: 1, bevel: 0.9, ends: pearl });
  // A light is always on in there: windows aft over the drives, and one to each side.
  b.box(at(from - 0.05), 0, pane, 0.4, 2 * half - 2.6, 1.7, lamp, 1.15);
  for (const side of sides) b.box(at(mid), side * (half + 0.02), pane, to - from - 2.8, 0.4, 1.7, lamp, 0.95);
  if (!c.fine) return;
  // Bars between the panes, and a band of her paint under them.
  for (const y of [-1.5, 1.5]) b.box(at(from - 0.2), y, pane, 0.35, 0.3, 1.9, white);
  for (const side of sides) for (const s of [mid - 1.4, mid + 1.4]) b.box(at(s), side * (half + 0.16), pane, 0.3, 0.35, 1.9, white);
  for (const side of sides) b.box(at(mid), side * (half + 0.05), deck + 1.2, to - from - 2, 0.3, 0.8, c.paint);
  // The door forward, the hatch and two fans on the roof, and a rail round it.
  b.box(at(to + 0.05), 0, deck + 1.9, 0.3, 2.2, 3.2, slate);
  b.box(at(to + 0.15), 0, deck + 2.6, 0.3, 1, 0.8, lamp, 1.1);
  b.box(at(mid), 0, roof + 0.05, to - from - 2.4, 2 * half - 2.6, 0.2, slate);
  for (const side of sides) {
    spin(c, mid + 1.6, side * 1.7, roof, [[1.2, 0.1], [1.2, 0.7], [0, 0.45]], steel, { seg: 8 });
    tube(c, point(from + 1, side * (half - 0.5), roof + 1), point(to - 1, side * (half - 0.5), roof + 1), 0.13, amber, { seg: 4 });
    for (const s of [from + 1, to - 1]) b.box(at(s), side * (half - 0.5), roof + 0.4, 0.3, 0.3, 1.3, slate);
  }
  b.box(at(from + 2.2), 0, roof + 0.3, 1.5, 1.5, 0.6, c.paint);
}

/** One panel of the pair, with the pipes on its faces. */
export function drawRadiator(c: Ctx, side: number) {
  const climb = Math.sin(magpieRadiator.cant),
    run = Math.cos(magpieRadiator.cant);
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
        tube(c, out(0.04, s, face * 0.75), out(0.96, s, face * 0.45), 0.28, amber, { glow: 0.6, seg: 4, open: true });
      for (const reach of [0.04, 0.96])
        tube(c, out(reach, 30.5, face * 0.7), out(reach, 49.5, face * 0.7), 0.4, steel, { seg: 5, open: true });
    }
}
/** One sphere of reaction mass beside the beam, with its belt and the line to the top chord. */
export function drawTank(c: Ctx, side: number) {
  const round = c.fine ? 20 : c.mid ? 12 : 8;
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

export function magpie(c: Ctx): Built {
  const { b, paint } = c;
  const engines = magpieBells.y;
  const k = c.fine ? 4 : c.mid ? 2 : 1,
    shape = section(k),
    round = c.fine ? 20 : c.mid ? 12 : 8;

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
      if (Math.abs(y) > half * 0.97 && f > 0.46 && f < 0.58) return paint;
      return f > 0.95 ? pearl : white;
    },
    { step: c.fine ? 3 : c.step },
  );
  cap(c, quarter[0], carbon);
  cap(c, quarter.at(-1)!, steel);
  for (const y of engines) {
    bell(c, y, magpieBells.r, { root: magpieBells.root });
    // A fairing where each bell comes out of the bulkhead, with a ring of her paint on it.
    if (c.fine)
      turn(c, y, 0, [[19.4, 7.9], [18, 7.7], [16.9, 7], [16.9, 5.6]], slate, {
        seg: 20,
        coat: (s, i) => (s > 18 ? paint : i % 5 === 2 ? steel : slate),
      });
  }
  if (c.fine) {
    // The service hatch between the bells.
    b.box(at(18.9), 0, 1, 0.5, 5, 7, slate);
    for (const z of [-1.6, 3.6]) b.box(at(18.7), 0, z, 0.5, 3.6, 0.6, amber);
    // The heat of each drive goes up to its radiator through a pair of pipes, over the edge of the deck.
    for (const side of sides)
      for (const s of [30.5, 33.5]) {
        // Along the deck, and down over its edge into the header at the root of the panel.
        tube(c, point(s, side * 9.4, 9.3), point(s, side * 18.4, 9.3), 0.5, silver, { seg: 5 });
        tube(c, point(s, side * 18.2, 9.35), point(s, side * 21.6, 8.1), 0.5, silver, { seg: 5 });
        b.box(at(s), side * 9.4, 9.1, 1.6, 1.6, 0.9, slate);
      }
  }

  // The radiator pair: a square panel canted up from each shoulder, ribbed
  // on both faces, with the running lights on their tips.
  const { cant, span } = magpieRadiator,
    [run, climb] = [Math.cos(cant), Math.sin(cant)];
  for (const side of sides) drawRadiator(c, side);
  // Each light stands on a shoe at the tip.
  if (c.mid) for (const side of sides) b.box(at(40), side * (21.1 + span * run), 7.7 + span * climb, 2.6, 1.3, 1.3, slate);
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
      tube(c, point(beamAft, 1.3, apex + 0.5), point(beamFore, 1.3, apex + 0.5), 0.3, amber, { glow: 0.6, seg: 4 });
      tube(c, point(beamAft, -1.3, apex + 0.4), point(beamFore, -1.3, apex + 0.4), 0.36, slate, { seg: 4 });
    }
    drawPassage(c);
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

  // Her cargo deck: the racks she is built with, the rail of her arm and, in
  // eighths, a mixed load of pods. Her own ship draws the pods and the arm as
  // parts that move.
  if (c.mid) {
    drawRacks(c, 0);
    drawRail(c);
  }
  if (!c.live) {
    drawCargo(c, stowage(mixedLoad(Math.round((c.racks * sheet.pods) / 8)), 0).flat());
    if (c.mid) drawParkedArm(c);
  }

  // Reaction mass: a sphere either side of the beam, hard against the cabin.
  for (const side of sides) drawTank(c, side);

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
    tube(c, point(171.5, 0, 27.4), point(171.5, 0, 28.8), 0.22, silver, { seg: 4 });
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
  // A raised collar over the roof behind the bridge windows, in her paint.
  // It runs from the corner of one chamfer to the corner of the other.
  if (c.mid) plate(c, cabin, shape, 195.6, 199.9, [3 * k + 4, 5 * k + 7], paint, { lift: 0.55, rim: slate, step: 3 });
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
        tube(c, point(s, y, wall(s, 0.6)), point(s, y, wall(s, 0.74)), 0.24, white, { seg: 4, open: true });
        // Over the shoulder to the frames on the brow.
        const rise = [0.74, 0.8, 0.86, 0.92, 0.97];
        for (let j = 0; j + 1 < rise.length; j++) {
          const on = (f: number) => point(s, side * (wallAt(cabin, s, wall(s, f)) + 0.05), wall(s, f) + 0.05);
          tube(c, on(rise[j]), on(rise[j + 1]), 0.24, white, { seg: 4, open: true });
        }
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
    for (const s of [196.7, 198.5]) b.box(at(s), -16.3, 1.8, 0.24, 0.5, 9.6, slate);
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
    for (const side of sides) b.box(at(239.3), side * 2.7, -3.1, 1.2, 1.5, 1, lamp, 1.7);
  }
  beacon(c, 235, 0, roof(235) + 0.5, ice, 0.8);
  if (c.fine) {
    // The cargo booth on the starboard after corner of the roof: whoever works
    // the arm sits here and looks aft over the racks.
    slab(c, 177.4, 183.4, -7.2, 4.8, 10.6, 15.5, white, { round: 0.9, bevel: 0.7, ends: slate });
    b.box(at(177.35), -7.2, 14.1, 0.3, 3.7, 1.8, glass, 0.9);
    for (const side of sides) b.box(at(179.4), -7.2 + side * 2.42, 14.1, 2.8, 0.2, 1.6, glass, 0.7);
    b.box(at(177.2), -7.2, 14.1, 0.3, 0.3, 1.9, white);
    b.box(at(180.4), -7.2, 15.6, 3.4, 2.6, 0.3, paint);
    // Two lamps under it and two on the port side light the racks at night.
    for (const y of [-6.9, -3.6, 3.6, 6.9]) {
      b.box(at(175.6), y, 10.6, 1.4, 1.7, 1.2, slate);
      b.box(at(174.85), y, 10.5, 0.3, 1.3, 0.8, lamp, 1.8);
    }
    // Two whips and a small dish on the roof.
    tube(c, point(181, 9, 12.9), point(180, 9.4, 21), 0.14, silver, { seg: 4 });
    spin(
      c,
      188.6,
      -8,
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
      for (const [knots, s, z] of [
        [cabin, 178.6, 5.2],
        [stern, 26.4, 5],
        [stern, 54, 5],
      ] as const) {
        // Let into the corner, so no edge of it stands off the plating.
        const corners = [-1.5, 1.5].flatMap((ds) => [-1.1, 1.1].map((dz) => wallAt(knots, s + ds, z + dz))),
          near = Math.min(...corners) - 0.3,
          far = Math.max(...corners) + 0.7;
        b.box(at(s), (side * (near + far)) / 2, z, 3, far - near, 2.2, slate);
        for (const v of [-0.7, 0.7]) b.box(at(s) + v, side * (far + 0.05), z, 0.9, 0.3, 1.2, pit);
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
          tube(c, point(berth, y, level + 1.2), point(berth + end * reach, y, level + 0.7), 0.22, silver, { seg: 4, open: true });
      }
    }

  if (c.mid) drawEngineHouse(c);
  if (c.fine)
    // A grab rail along each edge of the roof, and one round the fore end of the after deck.
    for (const side of sides) {
      tube(c, point(185.4, side * 10.3, 13.3), point(194.6, side * 10.3, 13.3), 0.2, amber, { seg: 4 });
      tube(c, point(53.5, side * 17.4, 9.7), point(63, side * 11.4, 8.9), 0.2, amber, { seg: 4 });
      for (const [s, y, z] of [[186, 10.3, 13], [194, 10.3, 13], [54, 17, 9.3], [58.2, 14.5, 8.9], [62.4, 11.8, 8.4]]) b.box(at(s), side * y, z, 0.5, 0.5, 0.9, slate);
    }
  if (c.mid)
    // Slate lockers along the walls of the stern quarter.
    for (const side of sides) slab(c, 31, 50, side * 28.5, 2.2, -1.6, 4.6, slate, { round: 0.6, bevel: 1.2 });

  if (c.fine) {
    // The after deck: vents, tie-downs, and the class code on its port side.
    for (const side of sides) {
      b.box(at(29), side * 14.2, 9.06, 9, 5, 0.2, navy);
      for (let i = 0; i < 4; i++) b.box(at(25.8 + i * 2.1), side * 14.2, 9.2, 0.9, 4.2, 0.2, slate);
      for (const s of [24.5, 35, 45.5, 56]) b.box(at(s), side * 10.05, 9.2, 1, 0.8, 0.5, amber);
    }
    // A slate pad in the middle of the deck, and a walkway on the cabin roof.
    b.box(at(40), 0, 9.03, 30, 19, 0.08, slate);
    b.box(at(40), 0, 9.08, 26, 15, 0.08, shade(slate, 0.12));
    b.box(at(190), 0, 13.02, 17, 9, 0.08, slate);
    b.box(at(46), 13.8, 9.04, 9.6, 6.4, 0.1, navy);
    stencil(c, 'MG', 46, 13.8, 9.12, 4.4);
    // To starboard the nest of her three scouts, folded on their pads with the scanner down.
    const { stations, y: nest, deck } = magpieScouts;
    b.box(at(stations[1]), nest, deck + 0.1, 10, 5, 0.24, navy);
    for (const edge of sides) b.box(at(stations[1]), nest + edge * 2.5, deck + 0.3, 10, 0.3, 0.5, steel);
    for (const s of stations) {
      spin(c, s, nest, deck, [[1.5, 0.1], [1.5, 0.36], [1.1, 0.36]], amber, { seg: 8 });
      spin(c, s, nest, deck, [[0.5, 0.2], [0.95, 0.5], [1.12, 0.9], [0.9, 1.3]], white, { seg: 8 });
      spin(c, s, nest, deck, [[0.95, 1.25], [0.5, 1.52], [0, 1.58]], c.paint, { seg: 8 });
      b.box(at(s) + 1, nest, deck + 0.95, 0.4, 0.6, 0.46, ice, 1.7);
      for (const edge of sides) b.box(at(s), nest + edge * 1.4, deck + 0.9, 2.1, 0.6, 0.6, slate);
    }

    // What the years have left on her: scuffed plating, soot round the
    // drives, and one plate on the starboard wall that came off another ship.
    const worn = shade(white, -0.14),
      soot = shade(slate, -0.35);
    // Each scuff lies on the plating, wherever that turns.
    const scuff = (knots: number[][], s: number, l: number, z: number, side: number) => {
      const on = (u: number, h: number): Vec3 => point(u, side * (wallAt(knots, u, h) + 0.07), h);
      const n = Math.ceil(l / 1.5);
      for (let i = 0; i < n; i++) {
        const [u, v] = [s + (l * i) / n, s + (l * (i + 1)) / n],
          face = [on(u, z - 0.25), on(v, z - 0.25), on(v, z + 0.25), on(u, z + 0.25)];
        const [p0, p1, p2, p3] = side > 0 ? face.reverse() : face;
        b.quad(p0, p1, p2, p3, worn);
      }
    };
    for (const side of sides) {
      scuff(stern, 53.5 + side * 1.5, 8, 3.4, side);
      scuff(stern, 41.5 + side * 1.5, 7, 5.6, side);
      scuff(stern, 27.5 + side, 3, 3.6, side);
    }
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
