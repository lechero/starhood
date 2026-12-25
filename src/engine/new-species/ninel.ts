import type { Vec3 } from '../../lib/astro/kepler';
import { sides } from '../hull-kit';
import { spec } from './ninel.data';
import {
  band,
  bead,
  blister,
  body,
  collar,
  cream,
  crews,
  dock,
  fin,
  fracture,
  fresh,
  glaze,
  guests,
  limb,
  lump,
  old,
  patch,
  pen,
  pod,
  ports,
  scales,
  scoop,
  seam,
  seats,
  shade,
  spouts,
  vents,
} from './republic-kit';

// RSV Ninel, 1,200 m: an Oan battleship that eight peoples have rebuilt for
// 45 years. The Oan hull comes first. It is a bird with its wings folded: a
// beak, a ringed neck, a ridge down the spine, a deep keel and a tail of five
// engines. Each of the others then left one piece of work on her, and each
// piece wears the band of its people. The glaze and the lamps are the same
// everywhere, so she stays one ship. Everything is in metres.
const hull = body(
  [
    [0, 12, -6, -38, -24],
    [60, 26, 18, -32, -12],
    [110, 34, 34, -36, -2],
    [210, 41, 47, -43, 0],
    [320, 45, 53, -50, 0],
    [450, 58, 58, -58, 0],
    [600, 72, 60, -62, 0],
    [980, 72, 60, -62, 0],
    [1130, 42, 40, -30, 4],
  ],
  { nose: 70, tail: 60, square: 2.4 },
);
/** A folded wing. Its fore end is open for a bow cannon, and it leans outward
 * from there to its widest at the shoulder. */
const wing = (side: number) =>
  body(
    [
      [318, 19, 17, -24, -4, 0],
      [452, 19, 18, -26, -4, 0],
      [625, 21, 19, -27, -4, side * 24],
      [970, 21, 19, -27, -4, side * 24],
      [1090, 12, 10, -16, -4, side * 12],
    ],
    { nose: 55, tail: 80, square: 2.8, y: side * 70 },
  );
const peoples = { ...crews, ...guests };

export function geometry() {
  const p = pen(1200, 8);
  // Plating of other ages: long runs from old refits, side by side.
  const refits = [
    [1, 300, 360, 0.55, 0.8],
    [-1, 660, 760, 0.62, 0.85],
    [1, 880, 960, 0.2, 0.5],
    [-1, 180, 250, 0.3, 0.52],
  ];
  glaze(p, hull, {
    seed: 'ninel',
    strakes: 10,
    pitch: 18,
    paint: (s, t, side) => {
      if (s < 92) return t > 0.42 ? fresh : shade;
      return refits.some(([k, a, z, low, high]) => k === side && s > a && s < z && t > low && t < high)
        ? old
        : undefined;
    },
  });
  const wings = sides.map((side) => ({ side, form: wing(side) }));
  for (const { side, form } of wings) glaze(p, form, { seed: `wing ${side}`, strakes: 6, pitch: 18, dip: 0.36 });
  spouts(
    p,
    wings.map(({ form }) => ({ form, end: 446, half: 9.5, floor: 3 })),
  );

  // Oan: the beak and its gape, the ridge of plates, the keel.
  for (const side of sides) {
    bead(p, hull, side, [[6, 0.46], [60, 0.42], [128, 0.47]], { paint: seam, width: 2.6, height: 0.6, taper: true }); // prettier-ignore
    vents(p, hull, side, 62, 3, [0.76, 0.84], { pitch: 6, width: 2.6 });
  }
  // The ring of the neck: one band for each of the eight.
  Object.values(peoples).forEach((paint, i) => band(p, hull, 98 + i * 6.6, 102.4 + i * 6.6, paint, 1));
  const ridge = (from: number, n: number, tall: (k: number) => number) => {
    for (let i = 0; i < n; i++) {
      const s = from + i * 27,
        foot = hull.half(s).point(1)[1];
      fin(p, { s, long: 31, wide: 8, z: [foot - 5, foot + tall((i + 0.5) / n)], sweep: 13, paint: i % 4 ? cream : shade }); // prettier-ignore
    }
  };
  ridge(272, 6, (k) => 9 + 8 * Math.sin(Math.PI * k));
  ridge(872, 9, (k) => 8 + 15 * Math.sin(Math.PI * k ** 0.8));
  const keel = body([[472, 8, -48, -88, -66], [905, 8, -48, -88, -66]], { nose: 110, tail: 170, square: 2.6 }); // prettier-ignore
  glaze(p, keel, { seed: 'keel', strakes: 4, pitch: 36, dip: 1 });

  // Duii: the bridge, in the head, under a heavy brow.
  blister(p, {
    s: [158, 246],
    z: [33, 66],
    wide: 50,
    seed: 'bridge',
    panes: 15,
    arc: 1.7,
    fore: 0.4,
    brow: 4.6,
  });
  // Iselin: a gun deck like an anvil, with two double mounts.
  const deck = body([[446, 63, 78, 28, 60], [662, 63, 78, 28, 60]], { nose: 30, tail: 30, square: 5 }); // prettier-ignore
  glaze(p, deck, { seed: 'gun deck', strakes: 6, pitch: 36, run: [2, 1], dip: 0.2 });
  // Kinran: the control tower amidships, for hands that are never idle. Every
  // part of its wall can be climbed.
  const house = lump(p, [690, 862], [0, 78], [44, 86], shade, { nose: 50, tail: 60, square: 3.2 });
  blister(p, { s: [704, 836], z: [84, 112], wide: 60, seed: 'control', panes: 19, arc: 2.2, fore: 0.42 });
  for (const side of sides) {
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 9; i++) {
        const [s, t] = [718 + i * 14 + (row % 2) * 7, 0.56 + row * 0.1];
        if (i % 3 === 2) patch(p, house, side, [s - 2.6, s + 2.6], [t - 0.03, t + 0.03], fresh, { round: 2.4, lift: 0.8 });
        else bead(p, house, side, [[s - 3.4, t], [s + 3.4, t]], { paint: fresh, width: 1.3, height: 1, lift: 1.2 }); // prettier-ignore
      }
  }
  band(p, house, 852, 856, guests.kinran, 1);

  for (const { side, form } of wings) {
    // Urakari: scales on the shoulder of each wing.
    scales(p, form, side, [486, 612], [0.73, 0.99], [6, 4], cream);
    band(p, form, 466, 472, crews.urakari, 1.2);
    // A dock for a scout ship of 50 m, and the lit decks fore and aft of it.
    dock(p, form, side, [560, 0.45], [58, 18], { deep: 5, rim: 3 });
    ports(p, form, side, [[626, 0.52], [1000, 0.52]], 70, { size: 2, lit: (i) => i % 7 !== 3 }); // prettier-ignore
    ports(p, form, side, [[626, 0.46], [1000, 0.46]], 70, { size: 2, lit: (i) => i % 5 !== 1 }); // prettier-ignore
    // The long feathers, which reach back past the wing.
    for (const [y, half, end] of [
      [98, 9, 1128],
      [82, 10, 1166],
    ])
      // prettier-ignore
      glaze(
        p,
        body([[900, half, 9, -17, -4], [end, half * 0.7, 1, -9, -4]], { nose: 60, tail: 60, square: 2.6, y: side * y }), // prettier-ignore
        { seed: `feather ${y} ${side}`, strakes: 4, pitch: 26 },
      );
    // Two lit decks amidships, over the wing, one of them half asleep.
    ports(p, hull, side, [[700, 0.68], [980, 0.68]], 56, { size: 2, lit: (i) => i % 9 !== 4 }); // prettier-ignore
    ports(p, hull, side, [[700, 0.645], [980, 0.645]], 56, { size: 2, lit: (i) => (i * 7) % 13 < 7 }); // prettier-ignore
    // Three decks of the neck, and the edge of the gun deck.
    for (const [i, t] of [0.6, 0.55, 0.5].entries())
      ports(p, hull, side, [[166, t], [324 - 14 * i, t]], 34 - 3 * i, { size: 2, lit: (k) => (k * 5 + i) % 11 > 2 }); // prettier-ignore
    ports(p, deck, side, [[458, 0.48], [640, 0.48]], 40, { size: 2 }); // prettier-ignore
    bead(p, deck, side, [[452, 0.56], [656, 0.56]], { paint: crews.iselin, width: 5, height: 1.2 }); // prettier-ignore
    collar(p, hull, side, 322, 0.62, 5);
  }

  // Junor: a workshop on the port side of the neck, with arms that mend the
  // ship from outside. Malto Varaka: to starboard, a house with no window.
  const shop = lump(p, [214, 306], [42, 38], [-26, 18], cream, { nose: 26, tail: 26, square: 3.4 });
  band(p, shop, 288, 293, guests.junor, 1.2);
  dock(p, shop, 1, [262, 0.52], [34, 14], { deep: 4, rim: 2.4 });
  const arm = (path: Vec3[]) => limb(p, path, [3.4, 2.4, 3.2, 2, 2.8, 1.5, 0.8], old);
  arm([[-232, 60, 12], [-222, 74, 24], [-212, 84, 34], [-196, 86, 28], [-182, 84, 20], [-172, 78, 14], [-165, 72, 9]]); // prettier-ignore
  arm([[-296, 60, 12], [-300, 74, 26], [-302, 84, 38], [-288, 88, 40], [-272, 88, 38], [-262, 86, 32], [-256, 84, 25]]); // prettier-ignore
  arm([[-240, 62, -18], [-228, 76, -26], [-218, 84, -32], [-202, 82, -36], [-188, 74, -36], [-178, 66, -34], [-170, 58, -31]]); // prettier-ignore
  arm([[-290, 62, -18], [-290, 76, -28], [-288, 84, -36], [-274, 86, -34], [-260, 86, -28], [-252, 86, -22], [-247, 85, -16]]); // prettier-ignore
  const blind = lump(p, [214, 306], [-42, 38], [-26, 18], shade, { nose: 48, tail: 48, square: 2.2 });
  band(p, blind, 280, 285, guests.malto, 1.2);
  // Her one wound in 45 years, still bright.
  fracture(p, hull, 1, [[846, 1], [858, 0.84], [838, 0.7]], { seed: 'the wound', mended: true, width: 3.4 }); // prettier-ignore

  // Mdkpnz: the engines, fed by intakes in pairs. The tail is a wedge, with
  // the middle engine farthest aft.
  for (const [y, z, r, from, to] of [
    [0, 4, 18, 1020, 1200],
    [38, 0, 16, 985, 1186],
    [70, -4, 13, 1010, 1168],
  ])
    for (const side of y ? sides : [1]) {
      const form = pod(p, { s: [from, to], y: side * y, z, r, seed: `engine ${y}`, glaze: { pitch: 48 } });
      band(p, form, to - 34, to - 28, guests.mdkpnz, 1.2);
    }
  for (const side of sides)
    for (const y of [22, 39])
      scoop(p, { s: 1012 + 0.6 * (y - 22), y: side * y, z: 57 - y / 5, wide: 15, tall: 14, long: 62 });
  const bays = [1, 2, 3].flatMap((i) => [`port-${i}`, `starboard-${i}`]);
  seats(p, spec.mounts, Object.fromEntries(bays.map((bay) => [`missile-bay-${bay}`, [31, 20.4, 6]])));
  return p.b.geometry();
}
