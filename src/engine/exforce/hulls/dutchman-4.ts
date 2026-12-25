import type { Vec3 } from '../../../lib/astro/kepler';
import type { Halo, ShipModel } from '../model';
import type { Bay } from '../docking';
import { landingPad } from '../pads';
import { HullBuilder, U, at, ball, both, finish, tube, type P3 } from '../parts';
import {
  block,
  bottle,
  cylinder,
  drum,
  drums,
  garland,
  guard,
  hangarBays,
  head,
  mark,
  mast,
  paints,
  panel,
  spine,
  spun,
  strut,
  turnTo,
} from '../kit-thuranin';
import * as cat from '../kit-maxolhx';

// The Flying Dutchman 4.0. The old pale bow with a collar of Maxolhx guns, one
// bay of her old spine for the dropships, and the dark waist of a Maxolhx heavy
// cruiser with three long engines. Pale fingers grip the dark hull at the join.
const { pale, bone, slate, steel, frame, pit, sage, rust, red, lamp } = paints;
const tau = 2 * Math.PI,
  up = Math.PI / 2,
  k = 2400 / 900;
// What is left of the old spine is a neck between the drums and the dark hull.
// Six landing pads stand round it, for the dropships.
const metres = 900,
  neck = 476,
  padOut = 44;
const turnOf = (i: number) => up + (i * tau) / 6;
const pads = ['Top pad', 'Upper starboard pad', 'Lower starboard pad', 'Bottom pad', 'Lower port pad', 'Upper port pad'].map((name, i): Bay => {
  const out: Vec3 = [0, Math.cos(turnOf(i)), Math.sin(turnOf(i))],
    r = (padOut * 400) / metres;
  return {
    id: `pad-${i + 1}`,
    name,
    kind: 'pad',
    at: [at(neck), r * out[1], r * out[2]],
    out,
    ahead: [1, 0, 0],
    room: { fore: 39, aft: 38, half: padOut * Math.tan(tau / 12), flare: Math.tan(tau / 12), clear: 0 },
  };
});
// Six craft in all. Two Panthers live in the hangars, so two pads stay free.
const craft: Record<string, string> = { 'pad-1': 'condor', 'pad-2': 'panther', 'pad-3': 'thuranin-falcon', 'pad-5': 'dragon' };
const scorched = 0x5f605a,
  fresh = 0xeef3ef;
const scars: Record<string, number> = { '0-5': scorched, '1-3': scorched, '1-6': fresh, '2-2': fresh, '2-4': scorched, '2-9': cat.coat, '3-3': fresh, '3-4': cat.mane, '4-7': cat.coat, '4-9': scorched };

const rims: Record<string, number> = { '0-4': scorched, '1-7': fresh, '1-20': cat.coat, '1-28': scorched };

// The dark body from the heavy cruiser.
const waist: cat.Body = {
  knots: [
    [578, 58, 56, -56, 0, 2.2, 2.2],
    [606, 74, 72, -70, 0, 2.3, 2.1],
    [660, 88, 80, -78, 2, 2.4, 2],
    [740, 84, 72, -72, 2, 2.4, 2],
    [820, 60, 52, -52, 0, 2.3, 2],
    [880, 42, 36, -36, 0, 2.2, 2],
  ],
};

// Four railguns, two masers and the two cannon of the cheeks.
function guns(b: HullBuilder): Vec3[] {
  const bores: Vec3[] = [];
  spun(b, [[228, 82], [232, 102], [238, 108], [262, 108], [268, 102], [270, 70]], cat.under, { n: 44 });
  const skin = cylinder(108);
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8;
    // Long plates under the guns, short ones between them.
    panel(b, skin, 229, 271, a - 0.27, a + 0.27, i % 2 ? cat.mane : cat.coat, { lift: 5, ns: 2, na: 4, bevel: 3, rim: cat.steel });
    for (const t of [-0.2, 0.2]) mark(b, cylinder(113), 266, a + t, 1.6, 7, cat.red, 1.7, 0.4);
    turnTo(b, a + tau / 16, (b) => block(b, 226, 274, 0, 9, 104, 116, cat.steel, { bevel: 2.4 }));
  }
  for (const a of [up / 2, up * 1.5, up * 2.5, up * 3.5]) {
    const [y, z] = [132 * Math.cos(a), 132 * Math.sin(a)];
    turnTo(b, a, (b) => {
      block(b, 232, 292, 0, 30, 106, 122, cat.mane, { bevel: 4 });
      block(b, 238, 284, 0, 19, 140, 148, cat.coat, { bevel: 3 });
      // A second foot holds the rails off the drum of the head.
      strut(b, [176, 0, 100], [170, 0, 126], 3.6, cat.steel, 7);
      strut(b, [196, 0, 98], [174, 0, 126], 2.4, cat.steel, 6);
    });
    bores.push(cat.railgun(b, 240, y, z, 11, 196, { breech: 52, braces: 6 }));
  }
  both((side) => {
    const y = side * 126;
    block(b, 236, 268, side * 118, 20, -11, 13, cat.coat, { bevel: 4 });
    block(b, 236, 268, side * 118, 20, 11, -13, cat.coat, { bevel: 4 });
    ball(b, 246, y, 0, 11, cat.steel, { n: 10 });
    bores.push(cat.cannon(b, 240, y, 0, 5.6, 88, cat.steel, { lit: cat.frost }));
    guard(b, 122, side > 0 ? -0.42 : Math.PI + 0.42, 100, 11, cat.coat);
  });
  return bores;
}

// The dark waist, its shells, and the pale fingers that hold it.
function middle(b: HullBuilder) {
  drum(b, 538, 584, 88, { core: 42, plates: 12, n: 36, lamps: 36, repaint: (i, paint) => ({ 3: fresh, 8: scorched, 15: cat.coat, 19: fresh })[i] ?? paint });
  cat.core(b, waist, cat.under, { n: 22, step: 40 });
  const shells: [number, number, number, number][] = [
    [652, 716, 4.6, 0],
    [706, 772, 4.4, 1],
    [764, 826, 4, 0],
    [818, 872, 3.4, 1],
  ];
  for (const [s0, s1, lift, odd] of shells) {
    const s: [number, number] = [s0, s1],
      tone = { paint: odd ? cat.mane : cat.coat, trim: odd ? undefined : cat.steel };
    cat.hide(b, waist, { s, v: [0.77, 1.23], rake: [-16, 10], lift: [lift * 0.3, lift], ...tone });
    cat.hide(b, waist, { s, v: [0.55, 0.74], rake: [-14, 8], lift: [lift * 0.3, lift * 0.9], ...tone });
    cat.hide(b, waist, { s, v: [0.28, 0.46], rake: [10, -8], lift: [lift * 0.3, lift * 0.9], ...tone });
    cat.hide(b, waist, { s, v: [-0.23, 0.23], rake: [-12, 8], lift: [lift * 0.3, lift], ...tone });
  }
  cat.guts(b, waist, [660, 850], [0.47, 0.54], 16, { size: 9, high: 2.4 });
  cat.slit(b, waist, [688, 748], [0.48, 0.53], { lid: 4 });

  // The join. Twelve pale fingers reach aft over the dark shells, and a red
  // line of fresh welds shows between them.
  const under_ = cylinder(1);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * tau) / 12,
      long = i % 2 ? 678 : 654;
    const r = (s: number) => {
      const y = waist.knots.findIndex(([q]) => q >= s),
        [p, q] = [waist.knots[Math.max(0, y - 1)], waist.knots[Math.max(1, y)]],
        t = (s - p[0]) / (q[0] - p[0]),
        m = (j: number) => p[j] + (q[j] - p[j]) * t;
      return Math.min(m(1), m(2)) * (1 + 0.075 * Math.abs(Math.sin(2 * a)));
    };
    const skin = (s: number, c: number, h: number) => under_(s, c, r(Math.min(660, s)) + h - 1);
    const half = (s: number) => 0.2 - Math.max(0, s - long + 34) * 0.0036;
    const tone = [pale, bone, fresh, slate, pale, bone][(i * 5) % 6];
    panel(b, skin, 582, long, (s) => a - half(s), (s) => a + half(s), tone, { lift: 9, tilt: -2, bevel: 2, ns: 5, na: 3, rim: steel });
    for (const s of [592, 612, long - 16]) mark(b, skin, s, a, 4, 4, frame, 0, 9.6 - (s - 582) / 45);
    mark(b, skin, 616, a + tau / 24, 60, 1.6, red, 1.2, 3);
  }
}

// Three engines from the cruiser, the reactors between them and the coils of
// her jump drive.
function stern(b: HullBuilder): Halo[] {
  const halos: Halo[] = [];
  for (const a of [up, up + tau / 3, up - tau / 3]) {
    const [c, d] = [Math.cos(a), Math.sin(a)],
      [y, z] = [128 * c, 128 * d];
    const halo = cat.longEngine(b, 604, 1000, y, z, 33, { n: 14 });
    if (c > -0.1) halos.push([c > 0.1 ? halo[0] : 0, halo[1], halo[2], halo[3]]);
    // A deep blade in front and a thin one aft, on both sides of a duct.
    const root = (s0: number, s1: number, r: number): cat.Chord => [s0, s1, r * c, r * d];
    cat.pylon(b, root(664, 772, 66), root(690, 782, 104), 13);
    cat.pylon(b, root(796, 850, 40), root(822, 872, 104), 8, cat.coat);
    turnTo(b, a, (b) => {
      for (const v of [-9, 9]) strut(b, [780, v, 54], [800, v, 104], 3, v > 0 ? cat.steel : rust, 6);
      block(b, 700, 770, 0, 26, 98, 108, cat.coat, { bevel: 3 });
    });
  }
  // Reactors with the vacuum power modules strapped to them.
  for (const a of [-up, -up + tau / 3, -up - tau / 3])
    turnTo(b, a, (b) => {
      bottle(b, 700, 826, 0, 92, 18, bone, { n: 14, bands: 2, band: cat.mane });
      for (const s of [722, 798]) both((side) => strut(b, [s, side * 13, 60], [s, side * 15, 90], 4, cat.steel, 6));
      block(b, 742, 786, 0, 20, 106, 118, cat.coat, { bevel: 3 });
      for (const s of [750, 764, 778]) mast(b, s, [[117, 4.4], [121, 4], [121.4, 2.6]], cat.steel);
      for (const s of [750, 764, 778]) mast(b, s, [[121, 2.8], [121.2, 0]], cat.star, 1.6);
      spun(b, [[822, 12], [834, 12], [834, 8.4], [830, 8]], frame, { n: 16, z: 92 });
      spun(b, [[830.4, 8], [830.8, 0]], red, { n: 14, z: 92, glow: 1.3 });
      const pipe: P3[] = [[704, 6, 78], [688, 10, 84], [672, 12, 84], [660, 12, 76]];
      tube(b, pipe, 3, sage, { n: 6 });
    });
  // The jump drive: a dark drum with cold coils and an open eye aft.
  spun(b, [[868, 38], [874, 50, cat.coat], [886, 54], [908, 54], [918, 48, cat.mane], [930, 34], [934, 26, pit], [922, 23]], cat.under, { n: 36 });
  spun(b, [[923, 23], [922, 14]], cat.ion, { n: 26, glow: 1.4 });
  spun(b, [[922.4, 14], [932, 10], [934, 0]], cat.mane, { n: 18 });
  for (let i = 0; i < 12; i++) turnTo(b, (i * tau) / 12, (b) => block(b, 880, 914, 0, 8, 50, 60, i % 2 ? cat.steel : cat.mane, { bevel: 2 }));
  garland(b, cylinder(54), 897, 12, 18, 7, cat.frost, { from: tau / 24, to: tau + tau / 24, glow: 1.4, h: 0.5 });
  both((side) => {
    ball(b, 884, side * 58, 34, 9, cat.steel, { n: 10 });
    strut(b, [880, side * 44, 26], [884, side * 58, 34], 5, cat.mane, 7);
    spun(b, [[886, 4.6], [912, 4.6], [913, 6.2], [919, 6.2], [920, 4], [940, 3.6], [940.4, 2.4, pit], [936, 0]], steel, { n: 12, y: side * 58, z: 34 });
    spun(b, [[939.8, 2.2], [939.4, 0]], cat.frost, { n: 10, y: side * 58, z: 34, glow: 1.8 });
  });
  return halos;
}

function build() {
  const b = new HullBuilder();
  const muzzles = head(b, { k, plain: true, repaint: (row, i, paint) => scars[`${row}-${i}`] ?? paint });
  drums(b, { k, count: 2, repaint: (n, i, paint) => rims[`${n}-${i}`] ?? paint });
  muzzles.push(...guns(b));
  // One bay of the old spine is left, with a ring that carries the six pads.
  spine(b, 418, 528, { k, r: 14, bay: 7.4, nodes: [] });
  spun(b, [[neck - 20, 34], [neck - 17, 41], [neck + 17, 41], [neck + 20, 34]], slate, { n: 36 });
  garland(b, cylinder(41), neck, 30, 2.6, 3, lamp, { skip: 5, h: 0.4 });
  for (const [i, pad] of pads.entries())
    landingPad(b, pad, metres, { long: 27, wide: 13.4, paint: i % 3 ? bone : cat.steel, deck: slate, metal: steel, dark: frame, lit: red, lamp, drop: 8, flip: i > 0 && i < 3 });
  middle(b);
  const halos = stern(b);
  return { mesh: finish(b, muzzles), halos };
}

export const model: ShipModel = {
  geometry: () => build().mesh,
  skin: { seams: 1, plates: [5.2, 2.6], gloss: 1, sheen: 0x6f9fd0 },
  glow: cat.ion,
  drives: [
    [0, 128 * U, 33 * 1.9 * U, -200],
    [128 * U * Math.cos(up - tau / 3), 128 * U * Math.sin(up - tau / 3), 33 * 1.9 * U, -200],
  ],
  close: [
    { label: 'Gun collar', pose: [118, 0, 4, 2.4, 1.1, 230] },
    { label: 'The join', pose: [-40, 0, 6, 2.55, 1.0, 200] },
  ],
  guns: { name: 'Four railguns and masers', bolt: 'rail', color: 0x9fc4ff },
  bays: [...pads, ...hangarBays(metres)],
  docked: { 'hangar-port': 'panther', 'hangar-starboard': 'panther' },
  states: [
    {
      id: 'aboard',
      label: 'Craft aboard',
      docked: craft,
      shot: { label: 'Dropships', pose: [at(neck), 0, 6, 2.75, 1.0, 130] },
    },
  ],
};
