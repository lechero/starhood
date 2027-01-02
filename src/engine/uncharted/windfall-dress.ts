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
  navy,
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
  wallStencil,
  white,
  type Ctx,
} from '../classes/kit';
import { magpieBodies, magpieCradleRig, magpieRacks, onRadiator } from '../classes/magpie';
import { armRail } from '../classes/magpie-arm';
import { drawRacks } from '../classes/magpie-cargo';
import type { EngineId } from '../../lib/uncharted/types';
import { forwardCradle } from './cradles';
import { drawEngine, mouthsOf, shutterIn } from './engine-bells';
import type { Dress, Hurt } from './windfall-look';

// What the yards add to Windfall, drawn on her class hull in the same units:
// stations from 0 at the stern to 240 at the bow, +Y to port and +Z up. Each
// line of the upgrade table has one place on her, so every tier of every line
// can be worn together and none stands in a rack, a cradle or a window:
//
//   drive       sleeves on the bells, then a second radiator pair under the first (another engine: engine-bells.ts)
//   tanks       saddle tanks on the top chord, forward of the gun tub and then aft, last a long pair under the spine
//   provisions  store modules under the keel behind the cabin, then a garden under them, last a glass house down each side
//   frame       ribs along the spine, doubled plates on the brow, a belt round the stern, last a prow of belt metal
//   gun mounts  a ring on the foredeck, one under the cabin, one at the fore end of the after deck
//   reactor     a housing under the stern between the cradles, then its radiators
//   hold        the upper racks on to the cabin, then racks outboard at both ends, then a second row on those
//   cabins      two more windows, then a band of cabins round the cabin, then a second, last a saloon on the roof
//   cradles     a third and a fourth frame ahead of the first two, then one long one
//   lines       a workshop blister on the starboard wall, longer, then one to port
//   bunker      bins on the after deck to starboard, a second row, then to port
//   computer    a star tracker on the brow to port, one to starboard, a dish on the roof behind the mast
//   cooling     coolers along the roots of the radiators, a header along each tip, pipes over both faces, last a rail beyond the tips and hot rain between
//   sick bay    a white module on the port cheek, a longer one, one to starboard, last a round shelter under the keel
//   cargo arm   lamps along its outer rail, a parts crane on the after deck, a second one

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

function drive(c: Ctx, tier: number, engine: EngineId) {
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
  for (const y of engine === 'twins' ? [-15, 15] : []) {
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

const saddle = { y: 3.1, z: 12.2, r: 2.4 };
function tanks(c: Ctx, tier: number) {
  // Saddle tanks ride the top chord in pairs: forward of the gun tub first, and aft of it last.
  // They are slim and stand high, so the carriage of the cargo arm passes beside them on its rail.
  const pairs = [
    [],
    [[146, 166]],
    [
      [146, 166],
      [126, 144],
    ],
    [
      [126, 166],
      [73, 90.5],
      [92.5, 111],
    ],
  ][Math.min(3, tier)];
  const { y, z, r } = saddle;
  for (const [s0, s1] of pairs) {
    for (const side of sides) {
      drum(c, s0, s1, side * y, z, r, white, { seg: 12, head: 2.2 });
      for (const [i, s] of [s0 + 3.2, (s0 + s1) / 2, s1 - 3.2].entries())
        turn(
          c,
          side * y,
          z,
          [
            [s - 0.7, r - 0.04],
            [s - 0.7, r + 0.16],
            [s + 0.7, r + 0.16],
            [s + 0.7, r - 0.04],
          ],
          i === 1 ? c.paint : slate,
          { seg: 12 },
        );
    }
    // The saddles they lie in, and the feed down to the chord.
    for (const s of [s0 + 3.2, s1 - 3.2]) c.b.box(at(s), 0, 9.3, 1.3, 8, 1.7, steel);
    tube(c, point(s1 - 1.4, 0, z), point(s1 - 1.4, 0, 8.3), 0.36, silver, { seg: 5 });
  }
  if (tier < 4) return;
  // The long pair off our own slip, slung under the spine behind the stores.
  const low = { y: 2.75, z: -8.1, r: 2.5 };
  for (const side of sides) {
    drum(c, 107, 154, side * low.y, low.z, low.r, pearl, { seg: 14, head: 2.4 });
    for (const [i, s] of [111, 120.5, 130.5, 140.5, 150].entries())
      turn(
        c,
        side * low.y,
        low.z,
        [
          [s - 0.8, low.r - 0.04],
          [s - 0.8, low.r + 0.2],
          [s + 0.8, low.r + 0.2],
          [s + 0.8, low.r - 0.04],
        ],
        i % 2 ? c.paint : slate,
        { seg: 14 },
      );
  }
  for (const s of [111, 130.5, 150]) c.b.box(at(s), 0, -5.5, 1.4, 7, 1.3, steel);
  tube(c, point(152, 0, -7.6), point(152, 0, -4.8), 0.5, silver, { seg: 6 });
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
  if (tier < 4) return;
  // The long garden: a glass house down each side of the stores, on under the racks behind them.
  const house = { y: 8.9, z: -9.4, r: 2.6, from: 137, to: 175 };
  for (const side of sides) {
    const y = side * house.y;
    drum(c, house.from, house.to, y, house.z, house.r, glass, { seg: 12, head: 2.4, glow: 0.4 });
    for (let s = house.from + 3; s < house.to - 2; s += 4)
      turn(c, y, house.z, [[s - 0.2, house.r - 0.04], [s - 0.2, house.r + 0.2], [s + 0.2, house.r + 0.2], [s + 0.2, house.r - 0.04]], white, { seg: 12 });
    // The beds: a green one in every bay, low on the outer side where the lamps shine through.
    for (let s = house.from + 5; s < house.to - 3; s += 4)
      for (const a of [-0.35, -1.05, -1.75])
        c.b.box(at(s), y + side * Math.cos(a) * (house.r + 0.02), house.z + Math.sin(a) * (house.r + 0.02), 2.3, 0.3, 0.3, green, 1.3);
    // The walk along the top, and the ways in from the stores.
    slab(c, house.from + 1, house.to - 1, y, 1.5, house.z + house.r - 0.1, house.z + house.r + 0.5, white, { round: 0.2, bevel: 0.2 });
    for (const s of [159, 171]) tube(c, point(s, side * 5.6, -8.4), point(s, side * 7.2, -8.8), 1, white, { seg: 8 });
  }
  // What carries the part behind the stores: two beams across, hung from the spine.
  for (const s of [140, 152.4]) {
    slab(c, s - 0.6, s + 0.6, 0, 2 * house.y, house.z + house.r, house.z + house.r + 1, steel, { round: 0.2, bevel: 0 });
    for (const side of sides) tube(c, point(s, side * 6.4, house.z + house.r + 0.8), point(s, side * 4.4, -4.2), 0.4, steel, { seg: 5 });
  }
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
  if (tier >= 4) {
    // A prow of belt metal: dark cheeks each side of the bow light, and a keel plate ahead of the chin gun.
    const metal = shade(slate, -0.42);
    const cast = (from: number, to: number, span: [number, number], lift: number) =>
      plate(c, cabin, shape, from, to, span, metal, { lift, rim: amber, step: 2 });
    cast(232, 237.6, [round.keel, round.chamfer], 0.9);
    cast(232, 237.6, [starboard(round.chamfer), starboard(round.keel)], 0.9);
    cast(223, 237.6, [starboard(round.keel), round.keel], 1);
    // The stem itself, a blade down the middle of the keel plate.
    for (const [s0, s1] of [[223.4, 228], [228, 233], [233, 237.4]])
      slab(c, s0, s1 + 0.3, 0, 1.6, keel(s1) - 2.4, keel(s0) - 0.6, metal, { round: 0.3, bevel: 0.2 });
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
  if (tier >= 4) {
    // The saloon: a glazed room on the roof behind the bridge, with a light on for company.
    const [s0, s1, wide, foot, top] = [185.6, 194.4, 10.4, 12.7, 17.2];
    slab(c, s0, s1, 0, wide, foot, top, white, { round: 1.1, bevel: 0.9, ends: pearl });
    for (const side of sides) c.b.box(at((s0 + s1) / 2), side * (wide / 2 + 0.02), 15.1, s1 - s0 - 2.2, 0.3, 1.9, lamp, 0.9);
    for (const s of [s0 - 0.02, s1 + 0.02]) c.b.box(at(s), 0, 15.1, 0.3, wide - 3, 1.9, glass, 0.6);
    for (const side of sides) for (const s of [188.5, 191.5]) c.b.box(at(s), side * (wide / 2 + 0.12), 15.1, 0.35, 0.3, 2.1, white);
    c.b.box(at((s0 + s1) / 2), 0, top + 0.05, s1 - s0 - 2.4, wide - 3.4, 0.24, c.paint);
    for (const y of [-1.8, 1.8]) spin(c, 190, y, top, [[1.1, 0.05], [0.9, 0.55], [0, 0.85]], glass, { seg: 10, glow: 0.5 });
  }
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
    // The winch that works the clamps, on the beam that carries it from end to end of the frame.
    c.b.box(at(berth), y, level + 0.75, to - from - 1, 0.9, 0.6, steel);
    slab(c, berth - 2.4, berth + 2.4, y, 3.4, level + 0.5, level + 2.2, steel, { round: 0.6, bevel: 0.5 });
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

function computer(c: Ctx, tier: number) {
  // A star tracker: a short barrel on a shoe, looking up and out to its own side.
  const tracker = (side: number) => {
    const s = 215.6,
      y = side * 3.9,
      z = roof(s) + 0.2;
    slab(c, s - 1.9, s + 1.9, y, 3.4, z - 0.9, z + 0.7, slate, { round: 0.4, bevel: 0.3 });
    const foot = point(s, y, z + 0.5),
      eye = point(s + 0.9, y + side * 1, z + 3.2);
    tube(c, foot, eye, 1.15, white, { r2: 1.3, seg: 12, ends: navy });
    tube(c, point(s + 0.72, y + side * 0.8, z + 2.66), point(s + 0.84, y + side * 0.93, z + 3.02), 1.48, c.paint, { seg: 12 });
    c.b.box(eye[0], eye[1], eye[2] + 0.05, 0.9, 0.9, 0.24, ice, 1.7);
  };
  if (tier >= 1) tracker(1);
  if (tier >= 2) tracker(-1);
  if (tier < 3) return;
  // The tracking dish on the roof, between the booth of the arm and the mast.
  const s = 180.6,
    y = 1.9,
    z = 12.9;
  spin(c, s, y, z, [[1.5, -0.1], [1.5, 0.7], [0.7, 1.1], [0.6, 2.8], [0, 2.9]], slate, { seg: 12 });
  spin(c, s, y, z + 2.5, [[0.4, 0], [1.9, 0.5], [3.1, 1.5], [3.3, 1.9], [3, 1.8], [1.7, 0.95], [0, 0.7]], white, { seg: 18 });
  tube(c, point(s, y, z + 3.1), point(s, y, z + 5.4), 0.2, silver, { seg: 5 });
  c.b.box(at(s), y, z + 5.5, 0.7, 0.7, 0.6, amber, 1.6);
}

function cooling(c: Ctx, tier: number) {
  if (!tier) return;
  for (const side of sides) {
    // A pair of coolers along the root of each radiator, on the header they feed.
    for (const [s0, s1] of [[36, 42.4], [43.6, 50]]) {
      drum(c, s0, s1, side * 20.5, 10.1, 1.35, white, { seg: 10, head: 0.9 });
      for (const s of [s0 + 1.5, s1 - 1.5]) c.b.box(at(s), side * 20.5, 9.1, 0.9, 2, 1, slate);
      c.b.box(at((s0 + s1) / 2), side * 20.5, 11.5, 1.4, 1, 0.3, ice, 1.1);
    }
    tube(c, point(42.2, side * 20.5, 10.1), point(43.8, side * 20.5, 10.1), 0.5, silver, { seg: 6 });
    if (tier >= 2)
      // A header along the tip, in two lengths: the running light stands between them.
      for (const [s0, s1] of [[29.6, 37.4], [42.6, 49.4]]) {
        tube(c, onRadiator(side, 1.005, s0), onRadiator(side, 1.005, s1), 0.85, silver, { seg: 8 });
        for (const s of [s0 + 1, s1 - 1]) tube(c, onRadiator(side, 1.005, s - 0.4), onRadiator(side, 1.005, s + 0.4), 1.1, c.paint, { seg: 8 });
      }
    if (tier >= 3)
      // Pipes over both faces, each between two of the ship's own, held off the panel by a clip at either end.
      for (const face of sides)
        for (const s of [30.4, 34, 38, 42, 46, 49]) {
          tube(c, onRadiator(side, 0.05, s, face * 1.35), onRadiator(side, 0.95, s, face * 1.25), 0.36, ice, { glow: 0.25, seg: 5, open: true });
          for (const reach of [0.07, 0.93]) tube(c, onRadiator(side, reach, s, face * 0.2), onRadiator(side, reach, s, face * 1.4), 0.3, steel, { seg: 4, open: true });
        }
    if (tier < 4) continue;
    // The rain: hot drops thrown from the tip, and a rail farther out that catches them, lit where they land.
    const out = 1.36;
    for (const [s0, s1] of [[29.6, 37.4], [42.6, 49.4]]) {
      tube(c, onRadiator(side, out, s0), onRadiator(side, out, s1), 0.9, white, { seg: 8 });
      tube(c, onRadiator(side, out - 0.036, s0 + 0.4), onRadiator(side, out - 0.036, s1 - 0.4), 0.3, amber, { seg: 4, glow: 1.2 });
      for (const s of [s0 + 0.5, s1 - 0.5]) tube(c, onRadiator(side, 1, s), onRadiator(side, out, s), 0.34, steel, { seg: 5, open: true });
      for (let s = s0 + 1.5, k = 0; s < s1 - 1; s += 1.05, k++) {
        tube(c, onRadiator(side, 1, s), onRadiator(side, out, s), 0.06, amber, { seg: 3, glow: 0.5, open: true });
        for (let drop = 0; drop < 4; drop++) {
          const reach = 1.045 + 0.07 * (drop + ((k * 3) % 5) / 6);
          tube(c, onRadiator(side, reach, s), onRadiator(side, reach + 0.032, s), 0.15, amber, { seg: 3, glow: 1.5 - 0.22 * drop });
        }
      }
    }
    // The pump that sends it round again.
    tube(c, onRadiator(side, out, 37.2), onRadiator(side, out, 42.8), 0.4, silver, { seg: 6 });
    c.b.box(...onRadiator(side, out, 40), 2.6, 1.5, 1.5, slate);
  }
}

function sickbay(c: Ctx, tier: number) {
  // A white module let into the cheek of the cabin, ahead of the bridge and under its glass.
  const module = (side: number, to: number) => {
    const from = 213.6,
      span: [number, number] = side > 0 ? [round.bilge, round.bandLow] : [starboard(round.bandLow), starboard(round.bilge)];
    plate(c, cabin, shape, from, to, span, white, { lift: 2, rim: slate, step: 3 });
    const wall = (s: number) => half(s) + 2.02;
    // A green cross by the door, and a window for every bed.
    const z = -4.1,
      s = from + 2.2;
    c.b.box(at(s), side * wall(s), z, 2, 0.24, 0.66, green, 0.9);
    c.b.box(at(s), side * wall(s), z, 0.66, 0.26, 2, green, 0.9);
    for (let w = from + 5; w < to - 0.6; w += 2.6) c.b.box(at(w), side * (wall(w) + 0.02), z, 1.3, 0.3, 1.1, ice, 1.5);
  };
  if (tier >= 1) module(1, tier >= 2 ? 225 : 220);
  if (tier >= 3) module(-1, 225);
  if (tier < 4) return;
  // The storm shelter: a round room under the keel, between the two bands of cabins, with its water standing in the walls.
  const s = 190, top = keel(s), r = 3.7;
  spin(c, s, 0, top, [[r, 1], [r, -3.5], [r - 0.9, -4.3], [0, -4.3]], white, { seg: 16 });
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * Math.PI) / 6, [x, y] = [at(s) + (r + 0.15) * Math.cos(a), (r + 0.15) * Math.sin(a)];
    tube(c, [x, y, top - 0.5], [x, y, top - 3.1], 0.62, ice, { seg: 6, glow: 0.55 });
  }
  for (const z of [-0.35, -3.3]) spin(c, s, 0, top + z, [[r + 0.5, 0.25], [r + 0.9, 0.2], [r + 0.9, -0.2], [r + 0.5, -0.25]], slate, { seg: 16 });
  c.b.box(at(s), 0, top - 4.4, 2.2, 2.2, 0.3, c.paint);
  c.b.box(at(s), 0, top - 4.6, 1.3, 0.4, 0.2, green, 1.2);
  c.b.box(at(s), 0, top - 4.6, 0.4, 1.3, 0.2, green, 1.2);
}

/** The parts cranes of the arm line: where each stands on the after deck, and where its hook hangs. Hull units. */
export const partsCranes = [
  { s: 52.6, y: 13.1, tip: 42.4 },
  { s: 57.4, y: -9.6, tip: 47.4 },
] as const;
function arm(c: Ctx, tier: number) {
  if (!tier) return;
  // Lamps along the outer rail, clear of the carriage that runs on it. She is no wider for them amidships.
  for (const s of [82, 94, 106.4, 133.6, 146, 158]) {
    c.b.box(at(s), armRail.outer - 0.24, armRail.z - 0.5, 1.8, 0.44, 0.7, slate);
    c.b.box(at(s), armRail.outer - 0.5, armRail.z - 0.5, 1.2, 0.12, 0.44, lamp, 1.9);
  }
  // A crane folded along the deck: a post, a jib aft, and the hook on its line.
  for (const { s, y, tip } of partsCranes.slice(0, tier - 1)) {
    const deck = afterDeck(s),
      high = deck + 6.2;
    spin(c, s, y, deck, [[1.7, -0.6], [1.7, 0.5], [1, 0.9], [0.9, 5.4], [1.15, 5.6], [1.15, 6.9], [0, 7.1]], white, { seg: 10 });
    slab(c, tip, s + 2.6, y, 0.9, high - 0.5, high + 0.5, amber, { round: 0.2, bevel: 0.2 });
    slab(c, s + 1.2, s + 3.4, y, 1.7, high - 0.9, high + 0.7, slate, { round: 0.3, bevel: 0.3 });
    tube(c, point(s, y, high + 2.4), point(s, y, high + 0.3), 0.3, white, { seg: 5 });
    tube(c, point(s, y, high + 2.3), point(tip + 1, y, high + 0.4), 0.16, silver, { seg: 4 });
    tube(c, point(tip + 0.9, y, high - 0.3), point(tip + 0.9, y, high - 2.1), 0.14, silver, { seg: 4 });
    c.b.box(at(tip + 0.9), y, high - 2.3, 0.8, 0.5, 0.7, c.paint);
  }
}

const context = (paint: number): Ctx => ({ ...quality('flight'), b: new HullBuilder(), paint, racks: 0 });

/**
 * A shutter across the throat of each bell, astern of the lit bed: closed
 * while she is not burning, so her bells are dark in the flip. Hull units.
 */
export const bellShutter = (() => {
  // As kit's `bell` draws it: the throat narrows from the lip to the bed, which lies 0.4 to 0.46 of the way in.
  return shutterIn(mouthsOf('twins')[0]);
})();
export function bellShutters(engine: EngineId = 'twins', tier = 0): BufferGeometry {
  const c = context(0);
  for (const mouth of mouthsOf(engine, tier)) {
    const { y, z } = mouth,
      { s, r } = shutterIn(mouth);
    turn(
      c,
      y,
      z,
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
      z,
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

/** Her name on a board on each side, hung amidships from the top rail of the racks. */
export function nameBoards(name: string): BufferGeometry {
  const c = context(0),
    middle = firstBay + 5 * pitch,
    { post } = magpieRacks;
  for (const side of sides) {
    c.b.box(at(middle), side * (post + 0.38), 6.9, 2 * pitch - 0.9, 0.16, 3, navy);
    wallStencil(c, name, middle, side * (post + 0.47), 6.9, 2.1, side);
  }
  return c.b.geometry();
}

/** One line of the dress alone at a tier, for a test or a picture. */
export function dressLine(line: keyof Dress, tier: number, paint: number, engine: EngineId = 'twins', mark = 0): BufferGeometry {
  const c = context(paint);
  draw(c, { ...bare, [line]: tier } as Dress, engine, mark);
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
  computer: 0,
  cooling: 0,
  sickbay: 0,
  arm: 0,
};
function draw(c: Ctx, dress: Dress, engine: EngineId, mark: number) {
  drive(c, dress.drive, engine);
  drawEngine(c, engine, dress.drive, mark);
  tanks(c, dress.tanks);
  provisions(c, dress.provisions);
  frame(c, dress.frame, dress.mounts >= 1);
  mounts(c, dress.mounts);
  reactor(c, dress.reactor);
  // Her racks are the class's own, so the yard's match them. What stands in them is drawn apart: cargo-handling.ts.
  for (let tier = 1; tier <= dress.hold; tier++) drawRacks({ ...c, ...quality('display') }, tier);
  cabins(c, dress.cabins);
  cradles(c, dress.cradles);
  workshop(c, dress.lines);
  bunker(c, dress.bunker);
  computer(c, dress.computer);
  cooling(c, dress.cooling);
  sickbay(c, dress.sickbay);
  arm(c, dress.arm);
}

/** Everything the yards have added, as one mesh in the units of her class hull. Nothing: she is as she was built. */
export function windfallDress(dress: Dress, paint: number, engine: EngineId = 'twins', mark = 0): BufferGeometry | undefined {
  const c = context(paint);
  draw(c, dress, engine, mark);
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
