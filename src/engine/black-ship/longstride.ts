import { block, spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { body, yard, type Cut } from '../new-species/craft-kit';
import { bed, decks, feather, glazed, jet, line, other, paint, pinion, pod } from './ykanti-kit';

// Longstride into Perfection, 7,000 m, in metres: the Needle, three hundred
// times longer. Two blades reach ahead with an open slot between them, and the
// great beam looks out of the slot. Then come the round shoulders, three
// violet pods on each side, the tail of six feathers and the crest of three.
const neck: Cut[] = [
  [0, 4, -56, -64, -60, 2, 0],
  [160, 34, 10, -130, -60, 2, 0],
  [500, 62, 74, -190, -56, 2.2, 0],
  [1100, 86, 140, -236, -48, 2.4, 0],
  [2000, 108, 206, -282, -36, 2.5, 0],
  [2900, 130, 272, -330, -24, 2.5, 0],
  [3500, 150, 330, -380, -16, 2.4, 0],
  [4300, 90, 300, -360, -10, 2, 0],
];
/** How far each blade stands from the middle line. The slot is 200 m wide at its end. */
const APART = 232;
const trunk: Cut[] = [
  [2860, 20, 20, -80, -30, 2, 0],
  [2960, 150, 130, -200, -30, 2.1, 0],
  [3240, 420, 270, -350, -26, 2.2, 0],
  [3700, 800, 430, -480, -20, 2.3, 0],
  [4300, 1060, 530, -570, -10, 2.4, 0],
  [4900, 1090, 560, -600, 0, 2.4, 0],
  [5600, 960, 540, -580, 0, 2.3, 0],
  [6200, 760, 500, -540, 0, 2.2, 0],
  [6620, 600, 470, -500, 0, 2.1, 0],
  [6700, 570, 450, -480, 0, 2.1, 0],
];
/** The deck on her back, dead flat, where the missile cells lie, and the one under her keel for the small lasers. */
const saddle: Cut[] = [
  [3820, 60, 500, 380, 440, 3, 0],
  [3920, 190, 570, 380, 450, 5, 0],
  [4020, 220, 584, 380, 450, 6, 0],
  [5060, 220, 584, 380, 450, 6, 0],
  [5160, 190, 574, 380, 450, 5, 0],
  [5260, 60, 520, 380, 440, 3, 0],
];
const sole: Cut[] = [
  [3700, 60, -420, -500, -450, 3, 0],
  [3860, 190, -420, -636, -470, 5, 0],
  [3960, 220, -420, -650, -470, 6, 0],
  [5240, 220, -420, -650, -470, 6, 0],
  [5360, 190, -420, -636, -470, 5, 0],
  [5520, 60, -420, -540, -450, 3, 0],
];
/** The pods, largest first: station, distance from the middle, height and radius. */
const pods = [
  [4420, 1330, -20, 350],
  [5190, 1290, -20, 270],
  [5790, 1130, -20, 205],
];

/** The outline of a feather that begins round and ends in a point, between two turns. */
const leaf =
  (t0: number, t1: number, lean = 0) =>
  (u: number): [number, number] => {
    const slim = Math.min(1, Math.sin(Math.PI * (0.05 + 0.95 * u)) ** 0.7 * 1.1),
      middle = (t0 + t1) / 2 + lean * u;
    return [middle - ((t1 - t0) / 2) * slim, middle + ((t1 - t0) / 2) * slim];
  };

export function geometry() {
  const y = yard(7000),
    hull = body(y, trunk),
    blades = sides.map((side) => ({ side, form: body(y, neck, side * APART) }));
  // The same feather on both sides of a body on the middle line.
  const pair = (
    span: [number, number],
    shape: (u: number) => [number, number],
    o: Parameters<typeof feather>[4] = {},
  ) => {
    // prettier-ignore
    feather(y, hull, span, shape, o);
    feather(y, hull, span, (u) => other(shape(u)), o);
  };
  glazed(y, hull, { step: 110, n: 48, ends: true });

  // ── The neck ──
  for (const { side, form } of blades) {
    glazed(y, form, { step: 130, n: 28, tip: [300, paint.red] });
    // On each blade the outer side is the shown one: port for port, starboard for starboard.
    const own = (t: [number, number]) => (side > 0 ? t : other(t));
    line(y, form, [320, 3600], 0.25, 16, { rows: 30 });
    for (const s of spread(6, 420, 2760))
      feather(y, form, [s, s + 420], (u) => own(leaf(0.05, 0.16)(u)), { rows: 6, across: 2, width: 11 });
    // The inner walls of the slot are bare metal with lamps, because the beam passes there.
    feather(y, form, [700, 2900], own([0.42, 0.5]), { tint: paint.metal, rows: 14, across: 2, width: 12, high: 3 });
    decks(y, form, [360, 3150], [-22, 2, 26, 50], { pitch: 23, size: [12, 6], seed: 'longstride neck ' + side, sides: [side] }); // prettier-ignore
    decks(y, form, [900, 2850], [-92, -116, -140], { pitch: 23, size: [12, 6], seed: 'longstride keel ' + side, sides: [side] }); // prettier-ignore
  }
  // Six ties hold the blades together, low in the slot and out of the way of the beam.
  for (const s of spread(6, 760, 2560)) {
    const z = -150 - s * 0.02;
    block(y.pen, [y.x(s) - 26, y.x(s) + 26], [-APART, APART], [z - 26, z + 22], paint.metal, { cut: 10 });
    block(y.pen, [y.x(s) - 14, y.x(s) + 14], [-APART, APART], [z + 22, z + 28], paint.gold, { cut: 0 });
  }
  // The cradle of the beam, at the end of the slot.
  block(y.pen, [y.x(3010), y.x(2560)], [-150, 150], [-120, -62], paint.metal, { cut: 14 });
  for (const s of [2620, 2790, 2960]) block(y.pen, [y.x(s) - 16, y.x(s) + 16], [-160, 160], [-140, -54], paint.gold, { cut: 8 }); // prettier-ignore

  // ── The shoulders and the back ──
  // Feathers in six rows. Each lies over the root of the next, so the first row is the highest.
  const rows = 6;
  for (let r = 0; r < rows; r++)
    for (const [c, tint] of [paint.blue, paint.blue, paint.deep, paint.dove].entries()) {
      const s = 3400 + 470 * r + 110 * c,
        t = 0.046 + 0.047 * c;
      pair([s, Math.min(6640, s + 740)], leaf(t, t + 0.05, 0.006), { rows: 6, across: 3, width: 13, tint, high: 4 + 3 * (rows - r) }); // prettier-ignore
    }
  line(y, hull, [3300, 6600], 0.25, 22, { rows: 30 });
  const deck = body(y, saddle);
  glazed(y, deck, { step: 90, n: 36, coats: [[0, paint.white]] });
  for (const turn of [0.09, 0.41]) line(y, deck, [3900, 5180], turn, 12, { rows: 12 });
  // Below, long plates of bare metal lie between lines of gold.
  for (const [t0, t1] of [
    [0.56, 0.61],
    [0.64, 0.69],
  ])
    pair([3700, 6300], leaf(t0, t1), { tint: paint.metal, rows: 12, across: 3, width: 14, high: 3.5 });
  const keel = body(y, sole);
  glazed(y, keel, { step: 90, n: 36, coats: [[0, paint.metal]] });
  for (const turn of [0.59, 0.91]) line(y, keel, [3840, 5400], turn, 12, { rows: 12 });
  // Rows of halls. A human ship of this size has a third of them.
  decks(y, hull, [3340, 6560], [-132, -106, -80, -54, 28, 54, 80, 106, 132], { pitch: 25, size: [13, 6.5], seed: 'longstride' }); // prettier-ignore

  for (const side of sides) {
    // ── The pods ──
    for (const [i, [s, v, z, r]] of pods.entries()) {
      pod(y, [s, side * v, z], r, { long: 1.3, n: 24 });
      // A saddle of white grows out of the hull and holds each pod in the middle.
      const arm = body(
        y,
        [
          [s - r * 1.05, 0.02 * r, z + 0.01 * r, z - 0.01 * r, z, 2, 0],
          [s - r * 0.5, 0.62 * r, z + 0.42 * r, z - 0.42 * r, z, 2.2, 0],
          [s + r * 0.6, 0.66 * r, z + 0.44 * r, z - 0.44 * r, z, 2.2, 0],
          [s + r * 1.5, 0.02 * r, z + 0.01 * r, z - 0.01 * r, z, 2, 0],
        ],
        side * (v - r * 0.86),
      );
      glazed(y, arm, { step: r * 0.3, n: 20 });
      if (!i) line(y, arm, [s - r * 0.8, s + r * 1.3], 0.25, 18, { rows: 8 });
    }

    // ── The tail: three feathers on each side ──
    for (const [i, [s, v, z]] of [
      [6960, 760, 20],
      [6780, 1190, 0],
      [6480, 1540, -30],
    ].entries())
      pinion(y, [5900 - 170 * i, side * (430 + 190 * i), 30 - 10 * i], [s, side * v, z], 430 - 20 * i, [0, side * 0.08 * i, 1], { under: paint.keel, thick: 62, step: 110, tip: [0.95, paint.gold] }); // prettier-ignore

    // Below hang two short ones of three, and the middle one is on the keel.
    pinion(y, [5300, side * 380, -430], [6250, side * 540, -590], 260, [0, 0.94, side * 0.3], { thick: 40, face: paint.keel, vane: paint.metal, step: 160 }); // prettier-ignore
  }
  pinion(y, [5420, 0, -500], [6500, 0, -600], 260, [0, 1, 0], { thick: 44, face: paint.keel, vane: paint.metal, step: 160 }); // prettier-ignore

  // ── The crest ──
  for (const lean of [-0.5, 0, 0.5])
    pinion(
      y,
      [5150 + Math.abs(lean) * 300, lean * 260, 440],
      [lean ? 6500 : 6760, lean * 860, lean ? 800 : 920],
      lean ? 380 : 470,
      [0, Math.cos(lean), -Math.sin(lean)],
      { thick: 56, bow: [90, 0, -40], step: 120, tip: lean ? undefined : [0.94, paint.red] },
    );

  // ── The engines: six in a ring, and one in the middle ──
  const fire = 0x4f9dff;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    jet(y, [6930, 312 * Math.cos(a), 312 * Math.sin(a) - 10], 142, 290, { fire, n: 24 });
  }
  jet(y, [7000, 0, -10], 158, 360, { fire, n: 30 });

  // ── Beds for the great turrets ──
  for (const { form } of blades) for (const s of spread(6, 1150, 2900)) bed(y, form.spot(s, 0.25), 24, 6);
  for (const [s, turn] of beds)
    for (const at of [turn, turn < 0.5 ? 0.5 - turn : 1.5 - turn]) bed(y, hull.spot(s, at), 27, 14);
  return y.done();
}
/** Where the heavy lasers stand on the trunk: station and turn. */
const beds = [
  [3480, 0.232],
  [3700, 0.226],
  [6320, 0.215],
  [6520, 0.21],
  [3760, 0.7],
  [4360, 0.695],
  [5960, 0.69],
  [6480, 0.69],
];
