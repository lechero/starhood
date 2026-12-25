import type { Vec3 } from '../../lib/astro/kepler';
import { spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { yard, type Yard } from '../new-species/craft-kit';
import { paint as civil, stripes } from './civil-kit';
import { foot, navy, paint, type Coat } from './navy-kit';
import {
  arm,
  begin,
  cutHalls,
  drum,
  hall,
  look,
  mast,
  on,
  out,
  panes,
  place,
  shift,
  slab,
  spot,
  truss,
  wheel,
  type Hall,
} from './station-kit';

// The orbital dock of Volantis, 3,000 m, our own design: the plan of Outpost
// Kaelen four times as large, clean and bright. A freighter of 320 m lies on
// the end of each of the eight arms, and at the lower end the shuttles land in
// a hall 300 m wide.
export const RING = 1080,
  RIM = 690,
  ROOF = 270;
/** The arms: how far down the spindle, and how many degrees from level. Each is there on both sides. */
export const ARMS = [
  [1610, 20],
  [1860, -20],
  [2110, 20],
  [2360, -20],
];
/** Where the middle of a dock lies on its arm, and how high its floor stands over the middle of the arm. */
export const DOCK = { out: 975, up: 44 };
/** The block across the lower end, and the hall in it. */
export const BASE = { s: 2790, tall: 300, port: 470, starboard: -470, deep: 210 };
const HALL = { w: 300, h: 110, deep: 640 };
/** The floor of the hall. */
export const FLOOR = BASE.s + HALL.h / 2 - 20;

const station = look('Volantis', {
  plates: [paint.pale, paint.pale, 0xb9bebc, 0xa7afb3, 0xd6d7d1],
  trim: 0x8d9499,
  frame: 0x4a5158,
  window: civil.lamp,
  lit: 0.86,
});
const bright: Coat = { ...navy, plates: [0x8d9499, paint.pale], trim: 0x4a5158 };

/** A way of an arm that looks up, so the docks lie open to the sky. */
const upper = (y: Yard, s: number, r: number, angle: number, side: number) => {
  const p = out(y, s, r, side > 0 ? angle : 180 - angle),
    up = p.l.map((v) => v * -side) as Vec3;
  return { p, bed: spot(p.o, up, p.u) };
};

function docks(y: Yard) {
  for (const [s, angle] of ARMS) {
    drum(y, [s - 62, s + 62], 158, station, { n: 8 });
    for (const side of sides) {
      const root = upper(y, s, 140, angle, side),
        { bed } = upper(y, s, DOCK.out, angle, side);
      arm(y, root.p, 1026, [54, 54], station, 9);
      // Girders under the arm, and lit windows along the way that people walk.
      truss(y, shift(root.p, 0, side * 52, 0), 640, [50, 44], 9, 4, 0x4a5158);
      for (const face of sides)
        panes(y, spot(on(root.p, face * 27, 0, 330), [face, 0, 0], root.p.u), [1, 0], [26, 22], [9, 11], station);
      // The bed of the dock, with the lamps along its edges.
      slab(y, bed, [-186, 186], [-68, 68], [DOCK.up - 24, DOCK.up], station.trim, { cut: 14 });
      for (const f of [-120, 0, 120]) slab(y, bed, [f - 13, f + 13], [-60, 60], [16, DOCK.up - 22], station.frame);
      for (const edge of sides)
        for (const f of spread(7, -168, 168))
          slab(y, bed, [f - 3.4, f + 3.4], [edge * 65 - 2, edge * 65 + 2], [DOCK.up - 1, DOCK.up + 3], civil.lamp, { glow: 1.5 }); // prettier-ignore
      slab(y, bed, [186, 191], [-7, 7], [-8, 6], side > 0 ? paint.warn : 0x7dffb0, { glow: 1.8 });
    }
  }
}

/** The hall and the shuttles in it: twenty on each side of a lane that stays free. */
function landing(y: Yard, bay: Hall) {
  const { p } = bay,
    floor = spot(on(p, -HALL.h / 2, 0, 0), [1, 0, 0], p.u);
  hall(y, bay, station, { rim: 11 });
  stripes(y, 300, 7, (a, b) => on(shift(p, -HALL.h / 2 - 10, -150, 6.4), b, a, 0));
  for (const side of sides) {
    slab(y, floor, [-HALL.deep + 8, -8], [side * 74 - 1.6, side * 74 + 1.6], [0, 0.8], civil.yellow, { glow: 0.5 });
    for (let i = 0; i < 20; i++) {
      const at = shift(floor, -40 - 34 * Math.floor(i / 2), side * (94 + 34 * (i % 2))),
        tint = [0xd9dcd8, 0x5b7fa6, 0xb9bebc][(i * 5 + (side > 0 ? 1 : 0)) % 3];
      slab(y, at, [-12, 9], [-5, 5], [-0.5, 7], tint, { cut: 2.4 });
      slab(y, at, [-11, -2], [-11, 11], [2, 3.6], 0x8d9499);
      slab(y, at, [5, 9.8], [-3.4, 3.4], [3.6, 6], civil.glass, { glow: 0.3 });
    }
  }
}

export function geometry() {
  begin(station);
  const y = yard(3000),
    { x } = y;
  const base = spot([x(BASE.s), 0, 0], [0, 1, 0]);
  const bay: Hall = { p: shift(base, -20 + 40, 0, BASE.port), ...HALL };
  slab(y, base, [-BASE.tall / 2, BASE.tall / 2], [-BASE.deep, BASE.deep], [BASE.starboard, BASE.port], paint.pale, { cut: 34, cap: 0xa7afb3 }); // prettier-ignore
  cutHalls(y, [bay]);
  landing(y, bay);
  // The long halls with tall windows toward the planet, on both broad walls.
  for (const side of sides) {
    const wall = spot([x(BASE.s), 0, side * BASE.deep], [0, 0, side]);
    slab(y, wall, [28, 92], [-430, 430], [-1, 5], station.frame);
    panes(y, shift(wall, 60, 0, 5), [46, 18.4], [1, 0], [13, 50], station);
    panes(y, shift(wall, -48, 0), [52, 17], [5, 19], [6, 4], station);
    slab(y, wall, [8, 16], [-440, 440], [-1, 4], 0x4f7ba8);
    for (const end of sides) slab(y, wall, [-118, 118], [end * 452 - 9, end * 452 + 9], [-6, 9], station.trim);
  }
  panes(y, spot([x(BASE.s), BASE.starboard, 0], [0, -1, 0]), [18, 19], [9, 24], [7, 5], station);
  drum(y, [2930, 3000], 100, station);
  for (const angle of [45, 135, 225, 315])
    slab(y, out(y, 2990, 72, angle), [-9, 9], [-9, 9], [0, 32], civil.lamp, { glow: 1.2 });

  mast(y, spot([x(ROOF), 0, 0], [1, 0, 0], [0, 0, 1]), 270, 16, station);
  drum(y, [ROOF - 34, ROOF + 20], 62, station);
  drum(y, [ROOF, 470], 146, station, { windows: { cols: 7, rows: 3, pane: [8, 26], rise: 40 } });
  drum(y, [450, 660], 84, station, { windows: { cols: 2, rows: 8, pane: [6, 5], rise: 20 } });
  drum(y, [620, 900], 196, station, { windows: { cols: 6, rows: 13, pane: [7, 5], rise: 18 } });
  drum(y, [870, 1300], 256, station, { windows: { cols: 7, rows: 6, pane: [7, 5], rise: 18 } });
  drum(y, [860, 884], 262, station, { bevel: 2 });
  wheel(y, { s: RING, r: RIM, wide: 190, tall: 240, hub: 256, spokes: [0, 60, 120, 180, 240, 300] }, station, {
    n: 40,
    band: 46,
    windows: { cols: 7, rows: 2, pane: [7, 5], rise: 18 },
  });
  for (let i = 0; i < 40; i++)
    for (const face of sides) {
      const p = out(y, RING - face * 120, RIM - 95, i * 9);
      panes(y, spot(p.o, [face, 0, 0], p.u), [5, 16], [3, 34], [7, 5], station);
    }
  // A blue line round the ring, over the band of windows.
  for (let i = 0; i < 40; i++) slab(y, out(y, RING, RIM, i * 9), [84, 92], [-54.2, 54.2], [-1, 3.5], 0x4f7ba8);

  drum(y, [1290, 2660], 118, station, { n: 8, bevel: 10, windows: { cols: 3, rows: 58, pane: [6, 5], rise: 22 } });
  drum(y, [1390, 1470], 176, station, { windows: { cols: 5, rows: 2, pane: [7, 5], rise: 22 } });
  docks(y);
  drum(y, [2490, 2660], 176, station, { windows: { cols: 5, rows: 5, pane: [7, 5], rise: 22 } });

  for (const angle of [45, 135, 225, 315, 90, 270]) foot(y, place(y, out(y, RING, RIM + 4, angle)), 'M', bright, 6);
  for (const angle of [27, 72, 108, 153, 207, 252, 288, 333])
    foot(y, place(y, out(y, RING - 100, RIM - 6, angle)), 'S', bright, 14);
  for (const v of sides)
    for (const side of sides)
      foot(y, place(y, spot([x(BASE.s - 134), v * 380, side * (BASE.deep - 12)], [0, 0, side])), 'S', bright, 16);
  return y.done();
}
