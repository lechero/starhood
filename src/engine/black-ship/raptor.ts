import type { Vec3 } from '../../lib/astro/kepler';
import { fillet, mirror, sides, type P2 } from '../hull-kit';
import { lid, moved, panel, upon, upright, yard } from '../new-species/craft-kit';
import { engines, hull, lamp, lay, navy, paint, plate, plating, rounded, sail, type Coat } from './navy-kit';

// The Raptor Mark I, 20 m, and the ruler of the whole fleet: every hangar is
// measured with her. A long nose, a low body and broad wings that start
// behind the middle, all of it flat faces that lap like scales. The pilot
// sits behind a closed hood, because she has no window. Everything is in metres.

// Station, half width of the keel, keel, half beam, height of the widest line,
// half width of the back, and the back. Four flat faces on each side.
const body = [
  [0, 0.06, -0.34, 0.14, -0.22, 0.06, -0.12],
  [0.5, 0.14, -0.46, 0.3, -0.24, 0.13, 0],
  [3, 0.32, -0.68, 0.74, -0.2, 0.32, 0.36],
  [6, 0.5, -0.86, 1.16, -0.14, 0.52, 0.7],
  [9.2, 0.8, -0.96, 1.9, -0.06, 0.8, 0.94],
  [12, 1.3, -0.96, 2.72, 0, 1.2, 1.02],
  [15.6, 1.5, -0.86, 2.84, 0.02, 1.3, 0.96],
  [18.3, 1.3, -0.6, 2.5, 0.04, 1.1, 0.8],
];
const section = ([, foot, keel, half, waist, deck, top]: number[]): P2[] => [
  [0, keel],
  [foot, keel],
  [half, waist],
  [deck, top],
  [0, top],
];
// The spine between and above the engines, with a flat bed for the mine, and
// the hood in front of it. Both stand on the back: station, half width at the
// foot, half width on top, and top.
const ridge = [
  [9.2, 0.62, 0.34, 1.22],
  [11.6, 1, 0.62, 1.72],
  [12.6, 1.06, 0.84, 1.84],
  [16.4, 1.06, 0.84, 1.84],
  [19.2, 0.62, 0.3, 1.3],
];
const hood = [
  [4.7, 0.3, 0.12, 0.6],
  [5.7, 0.58, 0.32, 1.12],
  [7.4, 0.74, 0.46, 1.52],
  [9, 0.74, 0.44, 1.56],
  [10.6, 0.6, 0.3, 1.4],
];
const lump = ([, half, deck, top]: number[]): P2[] => [
  [0, 0.3],
  [half * 1.04, 0.3],
  [half, top * 0.55 + 0.2],
  [deck, top],
  [0, top],
];
// The wing: metres out, leading and trailing station, thickness and height.
// The leading edge runs back and then turns ahead again to the tip.
const wing: [number, number, number, number, number][] = [
  [1.7, 9.5, 18, 0.62, 0],
  [3.3, 11, 18, 0.5, -0.03],
  [6.3, 13.4, 17.5, 0.28, -0.12],
  [7.5, 13, 16.9, 0.2, -0.17],
  [8.9, 11.3, 13.7, 0.05, -0.22],
];
const ENGINE = 1.86;

/** In Navy charcoal, or in the coat of a House. */
export function geometry(coat: Coat = navy) {
  const y = yard(20),
    { m, x } = y,
    [under, over, , , , second] = coat.plates;
  const at = (s: number, side: number, v: number, z: number, out: Vec3 = [0, 0, 1]) => upright(y, s, side * v, z, out);

  // The body and its scales. The after edge of each stands over the next.
  const skin = hull(y, body, section, true);
  lay(skin, (_, face) => (face < 2 ? paint.recess : under), { bow: over, tail: paint.recess });
  const scales = { gap: 0.05, lift: [0.012, 0.06] as [number, number], corner: 0.16 };
  plating(skin, coat, { ...scales, seed: 'raptor back', courses: [[2.02, 2.98]], from: 0.5, long: [2.1, 3.9, 5.7, 7.4, 9.2, 11.4, 13.6, 15.6, 17.2] }); // prettier-ignore
  plating(skin, coat, { ...scales, seed: 'raptor flank', courses: [[1.02, 1.98]], from: 0.5, long: [3, 4.8, 6.6, 8.6, 10.4, 12.6, 15] }); // prettier-ignore
  plating(skin, { ...coat, plates: [under, under, second] }, { ...scales, seed: 'raptor keel', courses: [[-0.98, 0.98]], from: 0.5, long: [2.6, 6.9, 9.2, 11.8, 14.6, 16.8] }); // prettier-ignore
  plating(skin, coat, {
    ...scales,
    seed: 'raptor crown',
    courses: [[3.02, 4.98]],
    from: 0.5,
    to: 4.9,
    long: [1.6, 2.9],
  });

  // The armored hood, where another fighter has her canopy: four shells, one
  // out from under the other, and a joint round the pod that is thrown clear.
  const cover = hull(y, hood, lump, true);
  lay(cover, paint.recess);
  for (const [a0, a1, tint] of [
    [4.75, 5.9, second],
    [5.8, 7.5, over],
    [7.4, 9.1, over],
    [9, 10.55, under],
  ]) {
    plate(cover, { a: [a0, a1], t: [3.03, 4.97], lift: [0.015, 0.07], tint, corner: 0.1 });
    plate(cover, {
      a: [a0, a1],
      t: [2.03, 2.97],
      lift: [0.015, 0.07],
      tint: tint === over ? under : tint,
      corner: 0.1,
    });
  }
  // Six small cameras do the work of the window.
  for (const side of sides)
    for (const [s, t] of [
      [5.3, 2.5],
      [6.6, 2.72],
      [8.3, 2.72],
    ])
      lamp(y, cover.spot(s, t, 0.05, side), 0.13, paint.engine, coat);

  // The spine and the bed for the mine, in a low frame.
  const spine = hull(y, ridge, lump, true);
  lay(spine, paint.recess, { tail: under });
  for (const [a0, a1] of [
    [9.3, 11.1],
    [11, 12.7],
    [16.3, 17.8],
    [17.7, 19.1],
  ])
    plate(spine, { a: [a0, a1], t: [3.04, 4.96], lift: [0.015, 0.07], tint: a1 > 18 ? second : over, corner: 0.12 });
  plating(spine, coat, {
    ...scales,
    seed: 'raptor spine',
    courses: [[2.04, 2.96]],
    long: [11, 12.9, 14.8, 16.4, 17.8],
  });
  panel(y, at(14.5, 1, 0, 1.84), 3.5, 1.66, [-0.05, 0.02], under, { round: 0.12 });
  for (const side of sides) {
    panel(y, at(14.5, side, 0.8, 1.84), 3.3, 0.06, [-0.05, 0.07], coat.trim);
    lamp(y, at(12.86, side, 0.62, 1.84), 0.12, paint.engine, coat);
  }
  // Behind it a short raked blade, the highest point of her.
  const blade = (s: number, z: number, half: number): Vec3 => [x(s), half, z];
  for (const [ring, tint] of [
    [[[16.7, 1.7, 0.11], [18.3, 2.42, 0.05], [19.5, 2.46, 0.03], [19.2, 1.2, 0.09]], over], // prettier-ignore
    [[[18.15, 2.3, 0.075], [18.3, 2.44, 0.07], [19.52, 2.48, 0.05], [19.48, 2.26, 0.06]], coat.band], // prettier-ignore
  ] as [number[][], number][]) {
    const [port, starboard] = sides.map((side) => ring.map(([s, z, half]) => blade(s, z, side * half)));
    for (const [a, b, c, d] of [port, starboard]) m.quad(a, b, c, d, tint);
    for (let i = 0; i < 4; i++) {
      const n = (i + 1) % 4;
      m.quad(port[i], port[n], starboard[n], starboard[i], tint);
    }
  }

  // The wings: a dark core, broad scales that lap outward, a pale edge.
  const sheet = sail(y, wing);
  lay(sheet, (_, face) => (face > 2 ? paint.recess : under));
  const lap = { ...scales, from: 2.75, lift: [0.012, 0.045] as [number, number] };
  plating(sheet, coat, { ...lap, seed: 'raptor wing', courses: [[1.02, 1.5], [1.52, 1.98]], to: 7.7, long: [3.7, 5, 6.3] }); // prettier-ignore
  plating(sheet, { ...coat, plates: [under, second] }, { ...lap, seed: 'raptor under wing', courses: [[5.03, 5.97]], to: 7.7, long: [3.4, 6.3] }); // prettier-ignore
  // Leading edge and flaps, above and below.
  for (const [a0, a1] of [
    [2.8, 4.5],
    [4.44, 6.3],
    [6.24, 7.5],
  ]) {
    plate(sheet, { a: [a0, a1], t: [0.1, 0.98], lift: [0.012, 0.04], tint: second, corner: 0.06 });
    plate(sheet, { a: [a0, a1], t: [6.02, 6.9], lift: [0.012, 0.04], tint: under, corner: 0.06 });
    plate(sheet, { a: [a0, a1], t: [2.06, 2.94], lift: [0.012, 0.035], tint: a0 > 4 && a0 < 5 ? over : under, corner: 0.1 }); // prettier-ignore
    plate(sheet, { a: [a0, a1], t: [4.06, 4.94], lift: [0.012, 0.035], tint: under, corner: 0.1 });
  }
  // The horn of the tip carries the band of the fleet.
  for (const t of [0, 1, 2, 4, 5, 6])
    plate(sheet, { a: [7.74, 8.82], t: [t + 0.04, t + 0.96], lift: [0.012, 0.02], tint: t > 3 ? under : coat.band });
  for (const side of sides) {
    // Light points: on the wing, at the root of it and at the tip.
    for (const [i, [a, t]] of [
      [3.1, 1.28],
      [4.4, 1.28],
      [5.7, 1.28],
      [6.9, 1.28],
      [8.3, 1.5],
    ].entries())
      // prettier-ignore
      lamp(y, sheet.spot(a, t, 0.045, side), 0.13, paint.engine, coat, i);
    panel(y, at(13.55, side, 8.72, -0.2), 0.5, 0.1, [-0.05, 0.07], paint.engine, { glow: 1.5 });
    // A shoe for each Hawk, so that it hangs clear of the scales.
    for (const [s, v, z] of [
      [14.6, 3.7, -0.33],
      [15.3, 5.5, -0.29],
    ])
      m.box(x(s), side * v, z + 0.03, 1.5, 0.2, 0.2, paint.recess);

    // The cheek: a trough beside the nose with the coil gun in it.
    const trough = (s0: number, s1: number, v0: number, v1: number, z0: number, z1: number, tint: number, nip = 0) => {
      const ring = (s: number, k: number): Vec3[] =>
        [[v0, z0 + k], [v1 - k, z0 + k], [v1, z0 + (z1 - z0) * 0.5], [v1 - k * 0.6, z1 - k * 0.4], [v0, z1 - k * 0.4]].map(([v, z]) => [x(s), side * v, z]); // prettier-ignore
      const rings = [ring(s0, nip), ring(s0 + nip * 2.4, 0.03), ring(s1 - 0.8, 0.03), ring(s1, nip)];
      m.loft(rings, tint, paint.recess);
    };
    trough(4.3, 9.4, 0.5, 1.5, -0.86, -0.6, over, 0.12);
    trough(6.95, 9.8, 0.7, 1.62, -0.62, 0.02, under, 0.14);
    trough(4.9, 7.2, 1.36, 1.52, -0.64, -0.36, second, 0.04);

    // Two engines, half covered. The housing grows out of the back and ends in
    // a lid that lies over the upper half of the nozzle.
    const pod = [
      [10.6, 0.5, 0.5, 0.9],
      [12.6, 0.82, 0.62, 1.34],
      [17.4, 0.92, 0.66, 1.3],
      [18.2, 0.92, 0.66, 1.24],
    ];
    const cowl = ([, half, deck, top]: number[]): P2[] => fillet(mirror([[half, -0.15], [half, top * 0.55], [deck, top]]), 0.05, 1); // prettier-ignore
    const shell = (rows: number[][], tint: number, grow = 0) =>
      m.loft(
        rows.map((row) =>
          cowl([row[0], row[1] + grow, row[2] + grow, row[3] + grow]).map(([v, z]): Vec3 => [
            x(row[0]),
            side * ENGINE + v,
            z,
          ]),
        ),
        tint,
        paint.recess,
      );
    shell(pod, under);
    shell([[12.2, 0.8, 0.6, 1.28], [13.4, 0.87, 0.64, 1.33], [14.4, 0.9, 0.64, 1.34]], over, 0.05); // prettier-ignore
    shell([[15.4, 0.89, 0.64, 1.32], [16.2, 0.9, 0.64, 1.32], [17, 0.92, 0.65, 1.31]], second, 0.05); // prettier-ignore
    // The dark mouth in front, with its lip.
    panel(y, upon(y, 11.1, side * ENGINE, 0.98, [0.5, 0, 0.86]), 1.1, 0.34, [-0.1, 0.03], paint.recess);
    const lidRow = (s: number, reach: number, rise: number): Vec3[] =>
      [-1, -0.74, -0.3, 0.3, 0.74, 1].map((e) => [
        x(s),
        side * ENGINE + e * reach,
        rise * (1 - Math.max(0, Math.abs(e) - 0.3) ** 1.6 * 1.6) + 0.02,
      ]);
    const [outer, inner] = [0, 0.07].map((d) => [lidRow(17.6, 1 - d, 1.32 - d), lidRow(18.8, 1 - d, 1.22 - d), lidRow(20, 0.8 - d, 1 - d)]); // prettier-ignore
    m.patch(outer, over);
    m.patch(inner, paint.recess);
    const edge = (rows: Vec3[][]) => [...rows.map((row) => row[0]), ...rows[2].slice(1, -1), ...rows.map((row) => row.at(-1)!).reverse()]; // prettier-ignore
    m.patch([edge(outer), edge(inner)], coat.trim);

    // Reverse thrusters, in the shoulders behind the nose.
    const jet = skin.spot(3.5, 2.5, 0.05, side);
    panel(y, jet, 0.72, 0.26, [-0.05, 0.03], paint.recess, { round: 0.05 });
    for (const f of [-0.2, 0, 0.2]) panel(y, moved(y, jet, f, 0, 0.03), 0.09, 0.2, [-0.02, 0.012], paint.engine, { glow: 1.1 }); // prettier-ignore
    // A row of points along the nose.
    for (const [i, s] of [1.5, 2.4, 5.3, 6.4].entries())
      lamp(y, skin.spot(s, 1.86, 0.05, side), 0.1, paint.engine, coat, i);

    // A main leg: a short strut and a narrow skid. She never lands on a planet.
    m.box(x(14.6), side * 1.15, -1.18, 0.5, 0.16, 0.66, under);
    m.box(x(13.7), side * 1.15, -1.1, 0.22, 0.12, 0.5, paint.recess);
    skid(13, 15.8, side * 1.15);
  }
  m.box(x(4.6), 0, -1.1, 0.4, 0.16, 0.76, under);
  skid(3.8, 5.6, 0);
  function skid(s0: number, s1: number, v: number) {
    const ring = (s: number, low: number, high: number): Vec3[] => [[x(s), v - 0.13, low], [x(s), v + 0.13, low], [x(s), v + 0.1, high], [x(s), v - 0.1, high]]; // prettier-ignore
    m.loft([ring(s0, -1.42, -1.34), ring(s0 + 0.4, -1.64, -1.48), ring(s1 - 0.3, -1.64, -1.48), ring(s1, -1.5, -1.4)], over); // prettier-ignore
  }

  // Five steps up to the hood on the port side, one of them well known.
  for (let i = 0; i < 5; i++) panel(y, skin.spot(8, 2.1 + i * 0.2, 0.06), 0.4, 0.09, [-0.05, 0.02], i % 2 ? paint.recess : coat.trim); // prettier-ignore

  engines(y, sides.map((side) => ({ s: 19.5, y: side * ENGINE, z: 0.28, r: 0.7, long: 1.9 })), coat); // prettier-ignore
  return y.done();
}

/** Wyatt's own, after Wood Shaft: the port wing bent up, the other one hanging. */
export function wreck() {
  const shape = geometry(),
    { position, normal } = shape.attributes,
    k = 400 / 20;
  for (let i = 0; i < position.count; i++) {
    const side = Math.sign(position.getY(i)),
      root = (side > 0 ? 3.4 : 2.9) * k,
      out = Math.abs(position.getY(i)) - root;
    if (out <= 0) continue;
    // The bend grows over the first metre and a half, and the outer part stays flat.
    const most = side > 0 ? 0.62 : -0.86,
      bent = Math.min(out, 1.5 * k),
      turn = (most * bent) / (1.5 * k),
      radius = (1.5 * k) / most,
      z = position.getZ(i);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    position.setY(i, side * (root + radius * s + (out - bent) * c - z * s));
    position.setZ(i, radius * (1 - c) + (out - bent) * s + z * c);
    const [ny, nz] = [side * normal.getY(i), normal.getZ(i)];
    normal.setY(i, side * (ny * c - nz * s));
    normal.setZ(i, ny * s + nz * c);
  }
  return shape;
}

/** The cockpit pod that is thrown clear: an oval of 3 m that keeps a pilot
 * alive for some hours. She is 400 units long too, so one metre is 133. */
export function pod() {
  const y = yard(3);
  const egg = hull(y, [
    [0, 0.05, 0.03, -0.05, 0, 2],
    [0.12, 0.26, 0.24, -0.25, 0, 2.1],
    [0.5, 0.52, 0.5, -0.48, 0, 2.3],
    [1.4, 0.68, 0.7, -0.6, 0, 2.5],
    [2.3, 0.62, 0.62, -0.54, 0, 2.5],
    [2.8, 0.4, 0.4, -0.36, 0, 2.3],
    [3, 0.26, 0.26, -0.24, 0, 2.2],
  ], rounded(10)); // prettier-ignore
  const seams = [0.5, 1.5, 2.4];
  lay(egg, (a) => (a > 2.8 ? paint.recess : paint.shade), { step: 0.12, tail: paint.recess });
  plate(egg, { a: [0.52, 1.48], t: [7, 13], lift: [0.012, 0.025], tint: paint.gray, corner: 0.12, step: 0.12 });
  plate(egg, { a: [1.52, 2.4], t: [7, 13], lift: [0.012, 0.025], tint: paint.blue, corner: 0.1, step: 0.12 });
  for (const s of seams)
    plate(egg, { a: [s - 0.015, s + 0.015], t: [0, 6.9], lift: [0.006, 0.006], tint: paint.recess });
  for (const side of sides) {
    plate(egg, { a: [0.6, 1.45], t: [3, 6.6], lift: [0.01, 0.02], tint: paint.gray, corner: 0.1, step: 0.12 });
    panel(y, egg.spot(1.95, 5, 0.005, side), 0.5, 0.3, [-0.02, 0.03], paint.pale, { round: 0.06, bevel: 0.01 });
    lamp(y, egg.spot(0.42, 7.5, 0.01, side), 0.07, paint.warn);
    for (const t of [2.4, 7.6]) {
      const jet = egg.spot(2.6, t, 0, side);
      panel(y, jet, 0.16, 0.16, [-0.05, 0.04], paint.recess, { round: 0.06 });
      panel(y, jet, 0.08, 0.08, [0, 0.045], paint.engine, { round: 0.03, glow: 1.3 });
    }
  }
  lamp(y, egg.spot(1.5, 10, 0.02), 0.12, paint.window);
  lid(y.m, [0, 1, 2, 3, 4, 5, 6, 7].map((i): Vec3 => [y.x(3) - 0.0005, 0.13 * Math.cos((i * Math.PI) / 4), 0.13 * Math.sin((i * Math.PI) / 4)]), paint.engine, 0.8); // prettier-ignore
  return y.done();
}
