import { sides, type P2 } from '../hull-kit';
import { spec } from './republic-destroyer.data';
import {
  band,
  bead,
  blister,
  body,
  cap,
  collar,
  cream,
  crews,
  fresh,
  glaze,
  lamps,
  limb,
  lump,
  numeral,
  old,
  patch,
  pen,
  pod,
  seam,
  seats,
  shade,
  spouts,
  vents,
} from './republic-kit';

// The Republic destroyer, 200 m, from a production line that has run for 30
// years of war. Where Lowelana is one long curve, this hull is a barrel: a
// straight middle in six equal sections with a hoop over every joint. Two
// gun shoulders are hung on its sides and three equal engines stand in a row
// across the stern, so from above she has shoulders, a waist and hips.
// Everything is in metres.
const SECTION = 16,
  FIRST = 48;
const hull = body(
  [
    [0, 8, 6.6, -7.6, -0.8],
    [22, 10.2, 8.6, -10.2, -0.8],
    [44, 10.8, 9, -10.8, -0.8],
    [150, 10.8, 9, -10.8, -0.8],
    [172, 9, 7.4, -8, -0.4],
    [193, 6, 5.4, -5, 0],
  ],
  { nose: 19, tail: 16, square: 2.7 },
);
const shoulder = (side: number) =>
  body(
    [
      [31, 6.7, 6.6, -6.4, 0],
      [52, 7.5, 7.3, -7, 0],
      [97, 7.5, 7.3, -7, 0],
      [118, 5.8, 5, -5, 0],
    ],
    { nose: 11, tail: 17, square: 2.5, y: side * 15.4 },
  );

// What the four crews change: the brow and the windows of the bridge, and
// the mark on the bow. Each mark is drawn on the port half and mirrored.
export type Crew = keyof typeof crews;
const trims: Record<Crew, { brow: number; panes: number; mark: P2[][] }> = {
  // Three rows of scales.
  urakari: {
    brow: 0.4,
    panes: 15,
    mark: [8, 12, 16].map((s): P2[] => [
      [s, 1],
      [s + 2.6, 0.86],
      [s + 7, 0.78],
    ]),
  },
  // Two bars, like the double gun mounts they ask for.
  iselin: { brow: 0.4, panes: 9, mark: [0.95, 0.86].map((t): P2[] => [[9, t], [27, t]]) }, // prettier-ignore
  // The brow ridge of their own faces.
  duii: {
    brow: 1.2,
    panes: 11,
    mark: [
      [
        [10, 1],
        [11, 0.86],
        [15, 0.74],
        [22, 0.68],
      ],
    ],
  },
  // A beak that runs down to the stem.
  oan: {
    brow: 0.4,
    panes: 13,
    mark: [
      [
        [27, 0.9],
        [14, 0.92],
        [3, 0.99],
      ],
      [
        [27, 0.8],
        [12, 0.82],
        [2, 0.9],
      ],
    ],
  },
};

export function geometry(crew: Crew = 'iselin') {
  const p = pen(200, 1.4),
    trim = trims[crew],
    color = crews[crew];
  // Panels straight from the kiln, still without glaze: side, from, to, low, high.
  const bare = [
    [1, 64, 80, 0.62, 1],
    [-1, 112, 128, 0.4, 0.72],
    [1, 136, 144, 0.3, 0.6],
    [-1, 48, 56, 0.7, 1],
  ];
  glaze(p, hull, {
    seed: 'destroyer',
    strakes: 15,
    pitch: 193 / 48,
    run: [2, 1],
    wear: 0.05,
    paint: (s, t, side) =>
      bare.some(([k, a, z, low, high]) => k === side && s > a && s < z && t > low && t < high) ? old : undefined,
  });
  const guns = sides.map((side) => ({ side, form: shoulder(side) }));
  for (const { side, form } of guns)
    glaze(p, form, { seed: `shoulder ${side}`, strakes: 10, pitch: 3.6, run: [2, 2], wear: side > 0 ? 0.04 : 0.14 });
  spouts(
    p,
    guns.map(({ form }) => ({ form, end: 71, half: 2.9, floor: 3.4 })),
  );

  // A hoop over every joint of the middle, and the crew's band in place of one.
  for (let i = 0; i <= 6; i++) {
    const s = FIRST + i * SECTION;
    band(p, hull, s - 0.55, s + 0.55, shade);
  }
  band(p, hull, 139, 142.5, color);
  cap(p, hull, 1.4, fresh, 'tail');
  for (const side of sides) {
    for (const path of trim.mark) bead(p, hull, side, path, { paint: color, width: 1.3, height: 0.12, lift: 0.08 });
    for (const [s, t] of [
      [118, 0.62],
      [118, 0.49],
      [146.5, 0.62],
    ])
      lamps(p, hull, side, [s, s + 9], t, 6);
    collar(p, hull, side, 133.4, 0.5);
    vents(p, hull, side, 152.5, 6, [0.72, 0.84]);
  }
  for (const { side, form } of guns) {
    lamps(p, form, side, [48, 58.5], 0.64, 7);
    lamps(p, form, side, [48, 58.5], 0.45, 7);
    band(p, form, 105, 107.4, color);
    // Her number, on a plate of its own.
    patch(p, form, side, [73, 91], [0.32, 0.7], cream, { lift: 0.16 });
    numeral(p, form, side, [82, 0.51], 6, '47', seam);
  }

  // The bridge is a tall house with sloping sides, raised to see over the
  // guns, with a lookout on its roof and a mast behind.
  lump(p, [108, 135.5], [0, 16.4], [5, 13], shade, { nose: 9, tail: 12, square: 3 });
  blister(p, {
    s: [110.5, 131],
    z: [12, 18.4],
    wide: 14.6,
    seed: 'bridge',
    panes: trim.panes,
    arc: 1.5,
    fore: 0.4,
    brow: trim.brow,
  });
  blister(p, { s: [117, 125], z: [17.7, 20.2], wide: 5.6, seed: 'lookout', fore: 0.45 });
  limb(p, [[-128, 0, 14], [-129, 0, 18], [-130.5, 0, 20.4]], [0.55, 0.42, 0.25], old); // prettier-ignore

  // Both launchers share one deep tray under the keel.
  const belly = body([[54, 11.3, -6, -14.9, -10], [130, 11.3, -6, -14.9, -10]], { nose: 11, tail: 14, square: 4.2 }); // prettier-ignore
  glaze(p, belly, { seed: 'belly', strakes: 9, pitch: 4, run: [2, 1], dip: 1, wear: 0.1 });

  // Three engines from one mold, on a beam that crosses the stern.
  lump(p, [163, 184], [0, 33], [-3.6, 2.4], shade, { nose: 9, tail: 8, square: 3.4 });
  for (const y of [-12.3, 0, 12.3]) {
    const form = pod(p, {
      s: [y ? 146 : 166, 200],
      y,
      z: -0.6,
      r: 5.7,
      seed: 'engine',
      glaze: { pitch: 3.4, run: [2, 1] },
    });
    band(p, form, 188.5, 190.4, color);
    if (y) vents(p, form, Math.sign(y), 158, 6, [0.42, 0.68]);
  }
  seats(p, spec.mounts, { 'missile-bay-1': [30.6, 19.6, 1.2], 'missile-bay-2': [30.6, 19.6, 1.2] });
  return p.b.geometry();
}
