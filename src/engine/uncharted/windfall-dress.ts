import type { BufferGeometry } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import {
  amber,
  at,
  blade,
  drum,
  ease,
  glass,
  green,
  ice,
  lamp,
  outlet,
  pearl,
  pit,
  plate,
  point,
  quality,
  shade,
  sides,
  silver,
  slab,
  slate,
  spin,
  steel,
  tube,
  turn,
  white,
  type Ctx,
} from '../classes/kit';
import { magpieBells, magpieBodies, magpieCradleRig, magpieMetresPerUnit, magpiePodMetres, magpieRacks } from '../classes/magpie';
import { forwardCradle } from './cradles';
import type { Dress, Hurt } from './windfall-look';

// What the yards add to Windfall, drawn on her class hull in the same units:
// stations from 0 at the stern to 240 at the bow, +Y to port and +Z up. Each
// line of the upgrade table has one place on her, so every tier of every line
// can be worn together and none stands in a rack, a cradle or a window:
//
//   drive       sleeves on the bells, then a second radiator pair under the first
//   tanks       saddle tanks on the top chord, forward of the gun tub and then aft
//   provisions  store modules under the keel behind the cabin, then a garden under them
//   frame       ribs along the spine, doubled plates on the brow, a belt round the stern
//   gun mounts  a ring on the foredeck, one under the cabin, one at the fore end of the after deck
//   reactor     a housing under the stern between the cradles, then its radiators
//   hold        a rack row over each of the first two, then seats outboard at both ends
//   cabins      two more windows, then a band of cabins round the cabin, then a second
//   cradles     a third and a fourth frame ahead of the first two, then one long one
//   lines       a workshop blister on the starboard wall, longer, then one to port
//   bunker      bins on the after deck to starboard, a second row, then to port

const [podLong, podWide, podHigh] = magpiePodMetres.map((m) => m / magpieMetresPerUnit);
const { cabin, stern, section } = magpieBodies;
const rig = magpieCradleRig;
const { firstBay, pitch } = magpieRacks;
// Her section at the finest, 44 points round: from the port keel corner up the
// port side, over the roof and down to starboard.
const shape = section(4);
const round = { keel: 3, bilge: 5, bandLow: 10, bandTop: 11, shoulder: 12, chamfer: 16, deck: 18 };
const starboard = (i: number) => 43 - i;
const half = (s: number) => ease(cabin, s)[1],
  roof = (s: number) => ease(cabin, s)[2],
  keel = (s: number) => ease(cabin, s)[3];

/** A seat for a pod beyond her first twenty: its after end, and its middle abeam and above. Hull units. */
export interface Seat {
  s0: number;
  y: number;
  z: number;
}
// The rack rows over the first two, and the seats outboard of them at both ends of the spine.
const upperY = 8.8,
  upperZ = 5.67,
  bearerZ = 2.5,
  outerY = 15.5;
// Amidships stays as narrow as she was built: a station's arm lies there.
const outerBays = [0, 1, 2, 7, 8, 9];
/** The seats a tier of the hold adds, in the order they fill: 8, 16 and 28 of them. */
export function extraSeats(hold: number): Seat[] {
  const seat = (bay: number, side: number, y: number, z: number): Seat => ({
    s0: firstBay + bay * pitch + (pitch - podLong) / 2,
    y: side * y,
    z,
  });
  const seats: Seat[] = [];
  const row = (side: number) => {
    for (let bay = 0; bay < 8; bay++) seats.push(seat(bay, side, upperY, upperZ));
  };
  if (hold >= 1) row(1);
  if (hold >= 2) row(-1);
  if (hold >= 3) for (const bay of outerBays) for (const side of [1, -1]) seats.push(seat(bay, side, outerY, magpieRacks.z));
  return seats;
}
/** The box a pod fills in its seat: least and greatest corner. Hull units. */
export const seatBox = ({ s0, y, z }: Seat): [Vec3, Vec3] => [
  [at(s0), y - podWide / 2, z - podHigh / 2],
  [at(s0 + podLong), y + podWide / 2, z + podHigh / 2],
];

function pod(c: Ctx, { s0, y, z }: Seat, tone: number) {
  slab(c, s0, s0 + podLong, y, podWide, z - podHigh / 2, z + podHigh / 2, tone, {
    round: 0.9,
    bevel: 0,
    ends: shade(tone, -0.2),
  });
  for (const s of [s0 + 1.5, s0 + podLong - 1.5])
    c.b.box(at(s), y, z, 0.9, podWide + 0.4, podHigh + 0.4, shade(tone, -0.42));
  c.b.box(at(s0 + podLong / 2), y + Math.sign(y) * (podWide / 2 + 0.06), z + 1.3, 1.1, 0.2, 0.6, green, 1.2);
}

function drive(c: Ctx, tier: number) {
  if (!tier) return;
  // A sleeve on the lip of each bell carries it further aft, and at the third tier further still.
  const lip =
    tier >= 3
      ? [
          [4.4, 9.1],
          [2.2, 9.85],
          [0.5, 10.6],
          [-0.9, 11.4],
        ]
      : [
          [4.4, 9.1],
          [2.2, 9.75],
          [0.7, 10.4],
        ];
  for (const y of [-15, 15]) {
    turn(c, y, 0, lip, steel, { seg: 16, coat: (_s, i) => (i % 2 ? steel : shade(steel, -0.24)) });
    turn(
      c,
      y,
      0,
      lip.map(([s, r]) => [s, r - 0.14]),
      pit,
      { seg: 16 },
    );
    turn(
      c,
      y,
      0,
      [
        [5, 8.9],
        [4.8, 9.85],
        [4, 9.85],
        [3.8, 9],
      ],
      c.paint,
      { seg: 16 },
    );
    if (tier >= 3)
      turn(
        c,
        y,
        0,
        [
          [1.4, 10.1],
          [1.2, 10.8],
          [0.4, 11.1],
          [0.2, 10.6],
        ],
        slate,
        { seg: 16 },
      );
  }
  if (tier < 2) return;
  // The second radiator pair: a panel canted down from each bilge, under the first.
  const cant = 0.42,
    [run, climb] = [Math.cos(cant), Math.sin(cant)],
    span = 19;
  for (const side of sides) {
    const out = (reach: number, s: number, lift = 0): Vec3 =>
      point(s, side * (24.4 + span * reach * run + climb * lift), -3.9 - span * reach * climb + run * lift);
    blade(
      c,
      [
        { lead: out(0, 50), trail: out(0, 30), thick: 1.4 },
        { lead: out(1, 48.5), trail: out(1, 31.5), thick: 0.8 },
      ],
      [0, side * climb, run],
      shade(slate, -0.22),
      steel,
    );
    slab(c, 31, 49, side * 25.3, 3, -5.4, -3.1, steel, { round: 0.7, bevel: 1 });
    for (const face of sides)
      for (const s of [35, 40, 45])
        tube(c, out(0.06, s, face * 0.7), out(0.95, s, face * 0.45), 0.28, amber, { glow: 0.6, seg: 4 });
  }
}

function tanks(c: Ctx, tier: number) {
  // Saddle tanks ride the top chord in pairs: forward of the gun tub first, and aft of it last.
  // The crane's jib lies over the starboard chord there, so that tank is the shorter.
  const pairs = [
    [],
    [[146, 166]],
    [
      [146, 166],
      [126, 144],
    ],
    [
      [126, 166],
      [73, 85.5],
      [88, 111, 104],
    ],
  ][tier];
  for (const [s0, s1, short] of pairs) {
    for (const side of sides) {
      if (short && side < 0) {
        drum(c, short, s1, side * 3.4, 11.4, 2.8, white, { seg: 12, head: 2.6 });
        continue;
      }
      drum(c, s0, s1, side * 3.4, 11.4, 2.8, white, { seg: 12, head: 2.6 });
      for (const [i, s] of [s0 + 3.2, (s0 + s1) / 2, s1 - 3.2].entries())
        turn(
          c,
          side * 3.4,
          11.4,
          [
            [s - 0.7, 2.76],
            [s - 0.7, 3.02],
            [s + 0.7, 3.02],
            [s + 0.7, 2.76],
          ],
          i === 1 ? c.paint : slate,
          { seg: 12 },
        );
    }
    // The saddles they lie in, and the feed down to the chord.
    for (const s of [s0 + 3.2, s1 - 3.2]) c.b.box(at(s), 0, 8.95, 1.3, 9.2, 1, steel);
    tube(c, point(s1 - 1.4, 0, 11.4), point(s1 - 1.4, 0, 8.3), 0.36, silver, { seg: 5 });
  }
}

function provisions(c: Ctx, tier: number) {
  // Store modules slung under the keel, hard against the cabin.
  const module = (s0: number, s1: number) => {
    slab(c, s0, s1, 0, 12, -10, -4.95, white, { round: 1.3, bevel: 0.9, ends: slate });
    slab(c, s0 + 1.6, s1 - 1.6, 0, 12.3, -7.9, -7, c.paint, { round: 0.4, bevel: 0 });
    for (const side of sides) c.b.box(at((s0 + s1) / 2), side * 6.03, -5.9, 1.8, 0.3, 1, lamp, 1.5);
  };
  if (tier >= 1) module(165.8, 175.4);
  if (tier >= 2) module(155.8, 165.4);
  if (tier < 3) return;
  // The garden: a glazed blister along the underside of both, lit green from inside.
  drum(c, 157.5, 173.5, 0, -10.1, 3.3, glass, { seg: 12, head: 3.3, glow: 0.42 });
  for (const s of [160, 163.6, 167.4, 171])
    turn(
      c,
      0,
      -10.1,
      [
        [s - 0.25, 3.26],
        [s - 0.25, 3.48],
        [s + 0.25, 3.48],
        [s + 0.25, 3.26],
      ],
      slate,
      { seg: 12 },
    );
  for (const s of [161.8, 165.5, 169.2]) c.b.box(at(s), 0, -13.38, 1.6, 0.9, 0.2, green, 1.4);
}

function frame(c: Ctx, tier: number, foredeckRing: boolean) {
  if (tier >= 1)
    // A second rib beside every frame of the spine, and a gusset where they meet the top chord.
    for (let i = 0; i <= magpieRacks.bays; i++) {
      const s = firstBay + i * pitch;
      c.b.box(at(s), 0, 8.3, 1.8, 2.6, 2, white);
      for (const side of sides)
        tube(c, point(s + 1, side * 4.3, -3.4), point(s + 1, side * 0.4, 7.4), 0.72, white, { seg: 5, open: true });
    }
  if (tier >= 2) {
    // Doubled plates on the brow of the cabin: down each wall, and over the foredeck.
    const lay = (from: number, to: number, span: [number, number]) =>
      plate(c, cabin, shape, from, to, span, pearl, { lift: 0.45, rim: steel, step: 3 });
    lay(213, 231.5, [round.bandTop, round.chamfer]);
    lay(213, 231.5, [starboard(round.chamfer), starboard(round.bandTop)]);
    lay(213, 218.4, [round.deck, starboard(round.deck)]);
    if (!foredeckRing) lay(224, 231.5, [round.deck, starboard(round.deck)]);
  }
  if (tier >= 3) {
    // A belt of plate round the stern quarter, from the keel up to the paint band.
    const belt = (span: [number, number]) =>
      plate(c, stern, shape, 24.5, 55.5, span, silver, { lift: 0.6, rim: steel, step: 4 });
    belt([round.keel, round.bandLow]);
    belt([starboard(round.bandLow), starboard(round.keel)]);
  }
}

const afterDeck = (s: number) => ease(stern, s)[2];
/**
 * Where the gun rings of the line stand, in hull units: on the foredeck, under
 * the cabin, and at the fore end of the after deck. The third is clear of what
 * a yard fits on her defense mount, which has the middle of that deck.
 */
export const gunRings: { s: number; z: number; r: number; up: 1 | -1; falls?: number }[] = [
  { s: 227.2, z: roof(227.2 - 3.5) + 0.2, r: 3.5, up: 1, falls: roof(227.2 + 3.5) },
  { s: 204.5, z: keel(204.5), r: 4.6, up: -1 },
  { s: 61.2, z: afterDeck(61.2 - 4.4) + 0.2, r: 4.4, up: 1, falls: afterDeck(61.2 + 4.4) },
];
function mounts(c: Ctx, tier: number) {
  gunRings.slice(0, tier).forEach(({ s, z, r, up, falls }) => {
    // Where the deck falls away forward, the ring stands on a skirt.
    const deep = falls === undefined ? 0.5 : z - falls + 0.5;
    spin(
      c,
      s,
      0,
      z,
      [
        [r, -up * deep],
        [r, up * 0.6],
        [r - 0.8, up * 0.6],
        [r - 0.8, up * 0.15],
        [0, up * 0.15],
      ],
      steel,
      { seg: 14 },
    );
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4;
      c.b.box(
        at(s) + (r - 0.4) * Math.cos(a),
        (r - 0.4) * Math.sin(a),
        z + up * 0.7,
        0.7,
        0.7,
        0.25,
        j % 2 ? amber : silver,
      );
    }
  });
}

function reactor(c: Ctx, tier: number) {
  if (!tier) return;
  // The housing hangs under the stern quarter, between the two cradles.
  const wide = tier >= 3 ? 8.2 : 7.2,
    deep = tier >= 3 ? -11.2 : -10.4;
  slab(c, 27, 55, 0, wide, deep, -6.6, slate, { round: 1.2, bevel: 1.4, ends: steel });
  for (const s of [31, 36, 41, 46, 51]) c.b.box(at(s), 0, deep - 0.1, 1, wide - 1.8, 0.3, steel);
  c.b.box(at(55.1), 0, -8.4, 0.3, 1.6, 0.8, amber, 1.3);
  if (tier < 2) return;
  // The third radiator: a fin straight down from it.
  blade(
    c,
    [
      { lead: point(50, 0, deep + 0.3), trail: point(31, 0, deep + 0.3), thick: 1.3 },
      { lead: point(47.5, 0, -25.5), trail: point(33.5, 0, -25.5), thick: 0.7 },
    ],
    [0, 1, 0],
    shade(slate, -0.22),
    steel,
  );
  for (const face of sides)
    for (const s of [36, 40.5, 45])
      tube(c, point(s, face * 0.75, deep - 0.6), point(s, face * 0.5, -24.8), 0.28, amber, { glow: 0.6, seg: 4 });
  if (tier < 3) return;
  // And a short fin splayed out from each side of the housing.
  for (const side of sides)
    blade(
      c,
      [
        { lead: point(52, side * 1.5, deep + 0.4), trail: point(41, side * 1.5, deep + 0.4), thick: 1 },
        { lead: point(50.5, side * 6.2, -19.5), trail: point(42.5, side * 6.2, -19.5), thick: 0.6 },
      ],
      [0, 0.88, side * 0.475],
      shade(slate, -0.22),
      steel,
    );
}

function racks(c: Ctx, tier: number) {
  // A rack row over each of her first two: posts on the rail, a rail and a stringer, and two bearers to a seat.
  const upper = (side: number) => {
    const from = firstBay,
      to = firstBay + 8 * pitch;
    for (let i = 0; i <= 8; i++) c.b.box(at(from + i * pitch), side * 12.6, 0.65, 0.8, 0.8, 4.2, slate);
    tube(c, point(from, side * 12.6, bearerZ), point(to, side * 12.6, bearerZ), 0.45, slate, { seg: 5 });
    tube(c, point(from, side * 2, bearerZ), point(to, side * 2, bearerZ), 0.4, steel, { seg: 5 });
    for (let bay = 0; bay < 8; bay++) {
      const s0 = from + bay * pitch + (pitch - podLong) / 2;
      for (const s of [s0 + 1.5, s0 + podLong - 1.5]) c.b.box(at(s), side * 7.3, bearerZ, 1, 10.6, 0.5, steel);
    }
  };
  if (tier >= 1) upper(1);
  if (tier >= 2) upper(-1);
  if (tier < 3) return;
  // Seats outboard of the first rows, at both ends of the spine: bearers out from the rail and a rail along their ends.
  for (const side of sides)
    for (const first of [0, 7]) {
      const from = firstBay + first * pitch,
        to = from + 3 * pitch;
      tube(c, point(from, side * 19.2, -4.45), point(to, side * 19.2, -4.45), 0.5, slate, { seg: 5 });
      for (let i = 0; i <= 3; i++) c.b.box(at(from + i * pitch), side * 19.2, -3.2, 0.8, 0.8, 2.6, slate);
      for (let bay = 0; bay < 3; bay++) {
        const s0 = from + bay * pitch + (pitch - podLong) / 2;
        for (const s of [s0 + 1.5, s0 + podLong - 1.5]) c.b.box(at(s), side * 15.9, -4.45, 1, 6.9, 0.9, steel);
      }
    }
}

function cabins(c: Ctx, tier: number) {
  // A band of cabins round the cabin, from one shoulder under the keel to the other. The roof stays clear.
  const band = (from: number, to: number) => {
    plate(c, cabin, shape, from, to, [starboard(round.chamfer), round.chamfer], white, {
      lift: 1.3,
      rim: slate,
      step: 3,
    });
    const mid = (from + to) / 2,
      wall = half(mid) + 1.3;
    for (const side of sides) {
      // Her paint band carries on across it, between two rows of windows.
      c.b.box(at(mid), side * (wall + 0.02), 1.96, to - from - 0.3, 0.2, 2.7, c.paint);
      for (const z of [-1.4, 4.9]) c.b.box(at(mid), side * (wall + 0.05), z, (to - from) * 0.56, 0.3, 1.2, ice, 1.5);
    }
  };
  const second = [194.8, 199.6],
    first = [180.5, 185.3];
  if (tier >= 2) band(second[0], second[1]);
  if (tier >= 3) band(first[0], first[1]);
  if (!tier) return;
  // Two more windows a side, high on the wall, wherever no band has taken their place.
  const covered = (s: number) =>
    (tier >= 2 && s > second[0] - 1 && s < second[1] + 1) || (tier >= 3 && s > first[0] - 1 && s < first[1] + 1);
  for (const [side, places] of [
    [1, [183, 197]],
    [-1, [183, 193.5]],
  ] as const)
    for (const s of places)
      if (!covered(s)) c.b.box(at(s), side * (half(s) + 0.05), 5, 1.8, 0.5, 1.3, ice, 1.5);
}

function cradles(c: Ctx, tier: number) {
  // A frame like the two under the stern, ahead of each: hung from the spine and from an outrigger on the rack rail.
  const { level, grip, half: wide, reach, jaws } = rig,
    from = rig.from + forwardCradle,
    to = rig.to + forwardCradle,
    berth = rig.berth + forwardCradle;
  const forward = (side: number) => {
    const y = side * rig.abeam;
    for (const edge of sides) slab(c, from, to, y + edge * wide, 1.4, level - 0.65, level + 0.65, steel, { round: 0.3, bevel: 0 });
    for (const s of [from + 0.7, to - 0.7]) c.b.box(at(s), y, level, 1.4, 2 * wide, 1.1, steel);
    for (const s of [firstBay, firstBay + 3 * pitch]) {
      c.b.box(at(s), side * 4.6, (level - 4.1) / 2, 1.3, 1.3, -4.1 - level, slate);
      c.b.box(at(s), side * 25, (level - 4) / 2, 1.3, 1.3, -4 - level, slate);
      c.b.box(at(s), side * 18.8, -4.45, 1.2, 13.6, 0.9, steel);
    }
    for (const end of sides) {
      const s = berth + end * reach;
      c.b.box(at(s), y, level, 1.6, 2 * wide, 1.2, slate);
      for (const edge of sides) {
        c.b.box(at(s), y + edge * jaws, grip + 1, 1.2, 1, 2, steel);
        c.b.box(at(s), y + edge * jaws, grip + 0.25, 2.2, 1.5, 0.5, amber);
      }
    }
    c.b.box(at(berth), y, level, 2.4, 2.4, 1, slate);
  };
  if (tier >= 1) forward(1);
  if (tier >= 2) forward(-1);
  if (tier < 3) return;
  // The long cradle: the two port frames joined into one, with a third pair of clamps between them.
  const y = rig.abeam,
    middle = (rig.to + from) / 2;
  for (const edge of sides) {
    slab(c, rig.to - 0.4, from + 0.4, y + edge * wide, 1.4, level - 0.65, level + 0.65, steel, { round: 0.3, bevel: 0 });
    c.b.box(at(middle), y + edge * wide, level - 0.75, 5, 1.5, 0.2, amber);
  }
  c.b.box(at(middle), y, level, 1.6, 2 * wide, 1.2, slate);
  for (const edge of sides) {
    c.b.box(at(middle), y + edge * jaws, grip + 1, 1.2, 1, 2, steel);
    c.b.box(at(middle), y + edge * jaws, grip + 0.25, 2.2, 1.5, 0.5, amber);
  }
}

function workshop(c: Ctx, tier: number) {
  // A blister on the wall of the stern quarter, over the lockers there.
  const blister = (side: number, s0: number, s1: number) => {
    slab(c, s0, s1, side * 29.3, 3.8, -2, 5.2, white, { round: 1.2, bevel: 1.5, ends: slate });
    c.b.box(at((s0 + s1) / 2), side * 31.2, 0.2, s1 - s0 - 4, 0.14, 0.9, c.paint);
    for (let s = s0 + 3; s < s1 - 2.4; s += 3.4) c.b.box(at(s), side * 31.22, 2.9, 1.7, 0.2, 1.1, lamp, 1.5);
    c.b.box(at(s1 - 2.8), side * 29.3, 5.3, 2.2, 2, 0.4, slate);
  };
  if (tier >= 1) blister(-1, tier >= 2 ? 30.2 : 40, 51.6);
  if (tier >= 3) blister(1, 30.2, 51.6);
}

function bunker(c: Ctx, tier: number) {
  // Bins on the after deck, let into it, with a lid each.
  const row = (y: number, starts: number[]) => {
    for (const s0 of starts) {
      slab(c, s0, s0 + 2.8, y, 2.9, 8.3, 11.2, slate, { round: 0.5, bevel: 0.4 });
      c.b.box(at(s0 + 1.4), y, 11.3, 2, 2.1, 0.25, amber);
    }
  };
  if (tier >= 1) row(-12.7, [46.6, 49.8, 53]);
  if (tier >= 2) row(-16.1, [46.6, 49.8, 53]);
  if (tier >= 3) for (const y of [12.7, 16.1]) row(y, [34.3, 37.5]);
}

// The liveries pods come in, as on her first racks.
const liveries = (paint: number) => [white, paint, silver, white, shade(amber, -0.2), pearl, paint, steel];
const context = (paint: number): Ctx => ({ ...quality('flight'), b: new HullBuilder(), paint, racks: 0 });

/**
 * A shutter across the throat of each bell, astern of the lit bed: closed
 * while she is not burning, so her bells are dark in the flip. Hull units.
 */
export const bellShutter = (() => {
  // As kit's `bell` draws it: the throat narrows from the lip to the bed, which lies 0.4 to 0.46 of the way in.
  const inward = 0.35,
    wall = magpieBells.r * (0.8 + ((0.58 - 0.8) * (inward - 0.22)) / (0.46 - 0.22));
  return { s: outlet + inward * (magpieBells.root - outlet), r: wall + 0.08 };
})();
export function bellShutters(): BufferGeometry {
  const c = context(0);
  const { s, r } = bellShutter;
  for (const y of magpieBells.y) {
    turn(
      c,
      y,
      0,
      [
        [s, r],
        [s - 0.12, r * 0.24],
        [s - 0.3, 0],
      ],
      pit,
      { seg: 18, coat: (_, i) => (i % 3 ? pit : shade(slate, -0.5)) },
    );
    // The hub the blades close on.
    turn(
      c,
      y,
      0,
      [
        [s - 0.1, r * 0.24],
        [s - 0.45, r * 0.18],
        [s - 0.5, 0],
      ],
      shade(slate, -0.35),
      { seg: 12 },
    );
  }
  return c.b.geometry();
}

/** One line of the dress alone at a tier, for a test or a picture. */
export function dressLine(line: keyof Dress, tier: number, paint: number): BufferGeometry {
  const c = context(paint);
  draw(c, { ...bare, [line]: tier } as Dress);
  return c.b.geometry();
}
const bare: Dress = {
  drive: 0,
  tanks: 0,
  provisions: 0,
  frame: 0,
  mounts: 0,
  reactor: 0,
  hold: 0,
  cabins: 0,
  cradles: 0,
  lines: 0,
  bunker: 0,
};
function draw(c: Ctx, dress: Dress) {
  drive(c, dress.drive);
  tanks(c, dress.tanks);
  provisions(c, dress.provisions);
  frame(c, dress.frame, dress.mounts >= 1);
  mounts(c, dress.mounts);
  reactor(c, dress.reactor);
  racks(c, dress.hold);
  cabins(c, dress.cabins);
  cradles(c, dress.cradles);
  workshop(c, dress.lines);
  bunker(c, dress.bunker);
}

/**
 * Everything the yards have added, with the pods beyond her first twenty in
 * their seats, as one mesh in the units of her class hull. Nothing: she is as
 * she was built.
 */
export function windfallDress(dress: Dress, extraPods: number, paint: number): BufferGeometry | undefined {
  const c = context(paint);
  draw(c, dress);
  const tones = liveries(paint);
  extraSeats(dress.hold)
    .slice(0, Math.max(0, extraPods))
    .forEach((seat, n) => pod(c, seat, tones[(n * 3 + (seat.y > 0 ? 0 : 5)) % tones.length]));
  const geometry = c.b.geometry();
  if (geometry.index!.count) return geometry;
  geometry.dispose();
  return undefined;
}

/** Where the port reaction tank vents when she is nearly lost, and the way the gas goes. Hull units. */
export const ventAt: Vec3 = [at(169.4), 9.6 + 5.2 * Math.cos(0.7), 0.4 + 5.2 * Math.sin(0.7)];
export const ventWay: Vec3 = [0, Math.cos(0.7), Math.sin(0.7)];

/**
 * What a fight leaves on her, by how hurt she is: scorched plates, then an
 * open panel and a dead running light as well, then a holed tank. `lights`
 * are her running lights. Nothing: she is whole.
 */
export function windfallDamage(hurt: Hurt, lights: Vec3[], paint: number): BufferGeometry | undefined {
  if (!hurt) return undefined;
  const c = context(paint);
  const soot = 0x0d1014,
    smoke = 0x3b424c;
  // A burn on her plating: black where it was hottest, grey smoke round it and a streak drawn aft.
  const scorch = (knots: number[][], from: number, to: number, [first, last]: [number, number], lift = 0.62) => {
    plate(c, knots, shape, from - 1.5, to + 1.2, [first - 1, last + 1], smoke, { lift: lift - 0.08, step: 3 });
    plate(c, knots, shape, from, to, [first, last], soot, { lift, step: 3 });
    const mid = Math.round((first + last) / 2);
    plate(c, knots, shape, from - 5.5, from - 1.5, [mid - 1, mid], smoke, { lift: lift - 0.08, step: 3 });
  };
  // On the port shoulder of the cabin, on the starboard brow, and where the stern quarter narrows to the spine.
  scorch(cabin, 187, 193.4, [14, 19]);
  scorch(cabin, 223, 231, [starboard(18), starboard(11)]);
  scorch(stern, 57, 63.4, [10, 17]);
  // And along the top chord, with two ribs under it burnt black.
  tube(c, point(97.5, 0, 7.6), point(110.5, 0, 7.6), 1.05, soot, { seg: 6 });
  for (const s of [99.6, 108.8])
    for (const side of sides)
      tube(c, point(s, side * 4.2, -3.5), point(s, side * 0.3, 7.5), 0.86, soot, { seg: 5, open: true });
  if (hurt >= 2) {
    // An access panel blown open on the starboard shoulder of the cabin: the
    // hole, the frames in it, something still burning, and the door hanging by its lower edge.
    const [from, to] = [186.6, 193.2],
      span: [number, number] = [starboard(16), starboard(13)];
    plate(c, cabin, shape, from - 0.4, to + 0.4, [span[0] - 1, span[1] + 1], slate, { lift: 0.5, step: 3 });
    plate(c, cabin, shape, from, to, span, pit, { lift: 0.56, step: 3 });
    for (const s of [188.2, 190.4, 192.1]) plate(c, cabin, shape, s, s + 0.45, span, steel, { lift: 0.74, step: 1 });
    plate(c, cabin, shape, 189, 190, [span[0] + 1, span[1] - 1], amber, { lift: 0.66, step: 1, glow: 1.9 });
    const hinge = shape(ease(cabin, 190))[starboard(12)];
    const [y, z] = [hinge[0] - 0.4, hinge[1]];
    c.b.quad(point(from, y, z), point(to, y, z), point(to, y - 3.6, z - 2.6), point(from, y - 3.6, z - 2.6), white);
    c.b.quad(
      point(from, y - 0.1, z - 0.3),
      point(to, y - 0.1, z - 0.3),
      point(to, y - 3.5, z - 2.9),
      point(from, y - 3.5, z - 2.9),
      slate,
    );
    // The starboard running light is out: a burnt cap where it shone.
    const [lx, ly, lz] = lights.find((light) => light[1] < 0) ?? lights[0];
    c.b.box(lx, ly, lz, 1.7, 1.7, 1.7, soot);
  }
  if (hurt >= 3) {
    // A hole in the port reaction tank, with frost round it where the mass boils off.
    const [cx, cy, cz] = [at(169.4), 9.6, 0.4];
    const patch = (r: number, wide: number, tone: number, glow = 0) =>
      c.b.patch(
        [-1, -0.5, 0, 0.5, 1].map((u) =>
          [-1, -0.5, 0, 0.5, 1].map((v): Vec3 => {
            const a = 0.7 + v * wide,
              b = u * wide;
            return [cx + r * Math.sin(b), cy + r * Math.cos(b) * Math.cos(a), cz + r * Math.cos(b) * Math.sin(a)];
          }),
        ),
        tone,
        glow,
      );
    patch(5.27, 0.52, ice, 0.6);
    patch(5.36, 0.27, pit);
  }
  return c.b.geometry();
}
