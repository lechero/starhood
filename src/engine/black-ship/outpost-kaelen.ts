import type { Vec3 } from '../../lib/astro/kepler';
import { pick } from '../../lib/world/random';
import { rod, spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { yard, type Yard } from '../new-species/craft-kit';
import { container, digits, paint as civil, worn } from './civil-kit';
import { foot, navy, paint, type Coat } from './navy-kit';
import {
  arm,
  begin,
  claws,
  drum,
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
} from './station-kit';

// Outpost Kaelen, 700 m, our own design: the plain station of the
// Principality, at a red dwarf where nobody comes. Traffic control is at the
// upper end, then the quarters, the ring, the hangar of the Seagulls, four
// arms and the freight block with the garbage under it. Half of her windows
// are dark, and the arm to port was never finished.
export const RING = 335,
  RIM = 208;
/** The wall with the hangar doors, and the two walls with the freight beds. */
export const HANGAR = { s: 468, z: 40 },
  FREIGHT = { s: 607, z: 42 };
/** The roof of traffic control, where the sensors stand. */
export const ROOF = 76;

const station = look('Outpost Kaelen', {
  plates: [paint.gray, paint.gray, 0x6a7076, 0x4f5862, civil.work],
  trim: paint.shade,
  frame: civil.steel,
  window: paint.window,
  lit: 0.5,
});
const gray: Coat = { ...navy, plates: [paint.shade, paint.gray], trim: civil.work };

/** Eight small doors in a row, one for three Seagulls each. One is stuck half open. */
function doors(y: Yard) {
  const wall = spot([y.x(HANGAR.s), 0, HANGAR.z], [0, 0, 1]);
  spread(8, -91, 91).forEach((along, i) => {
    const p = shift(wall, -4, along),
      stuck = i === 5;
    slab(y, p, [-15, 15], [-11, 11], [-1, 1.2], station.frame);
    slab(y, p, [-12.5, 11], [-9, 9], [1, 1.5], stuck ? 0x2f5f86 : paint.recess, { glow: stuck ? 0.6 : 0 });
    for (let k = stuck ? 2 : 0; k < 4; k++)
      slab(y, p, [-12 + k * 5.8, -6.8 + k * 5.8], [-8.6, 8.6], [1.2, 2.2 + (k % 2) * 0.3], civil.work);
    slab(y, p, [12, 13.6], [-6, 6], [1, 2], i % 3 === 1 ? paint.recess : civil.lamp, { glow: i % 3 === 1 ? 0 : 1.5 });
    digits(y, String(i + 1), 9, (a, b) => on(shift(p, 17.5, 0), b, a, 0.3), paint.pale);
  });
}

/** The rack: posts under the freight block with containers of waste between them, and one place for the hauler that takes them. */
function rack(y: Yard) {
  const places = spread(6, -52.5, 52.5).flatMap((v) => [-24, 0, 24].map((z) => [v, z]));
  places.forEach(([v, z], i) => {
    if ([1, 5, 6, 10, 12, 15, 16].includes(i)) return;
    container(y, [654, 694], [v, z], [12, 12], { tint: i % 4 === 2 ? 0x7a7258 : 0x6f7568, ribs: 7 });
  });
  for (const v of spread(7, -63, 63))
    for (const z of [-31, -7, 17, 34]) rod(y.pen, [y.x(645), v, z], [y.x(698), v, z], 1.1, civil.steel, { n: 4 });
  for (const s of [656, 675, 698])
    for (const z of [-31, -7, 17, 34]) slab(y, spot([y.x(s), 0, z], [0, 0, 1]), [-1.2, 1.2], [-64, 64], [-1.2, 1.2], civil.steel); // prettier-ignore
  for (const v of spread(7, -63, 63))
    slab(y, spot([y.x(698.8), v, 0], [0, 0, 1]), [-1.2, 1.2], [-1.2, 1.2], [-35, 35], civil.yellow);

  const berth = spot([y.x(FREIGHT.s + 12), 68, 0], [0, 1, 0]);
  arm(y, berth, 34, [14, 14], station, 2);
  claws(y, shift(berth, 0, 0, 34), 26, 26, 4, station);
}

export function geometry() {
  begin(station);
  const y = yard(700),
    { x } = y;
  mast(y, spot([x(70), 0, 0], [1, 0, 0], [0, 0, 1]), 70, 4.4, station);
  drum(y, [66, 84], 16, station);
  drum(y, [ROOF, 128], 36, station, { windows: { cols: 5, rows: 3, pane: [2.4, 2], rise: 9 } });
  drum(y, [120, 178], 19, station, { n: 8 });
  drum(y, [168, 292], 50, station, {
    windows: { cols: 6, rows: 11, pane: [2.2, 1.7], rise: 9, lit: (wall) => (wall % 5 === 2 ? 0 : 0.6) },
  });
  drum(y, [284, 388], 63, station, { windows: { cols: 5, rows: 3, pane: [2.4, 2], rise: 10 } });
  wheel(y, { s: RING, r: RIM, wide: 58, tall: 72, hub: 63, spokes: [45, 135, 225, 315] }, station, {
    // Nobody lives in the lower half of the ring any more.
    windows: { cols: 6, rows: 4, pane: [2.6, 2], rise: 12, lit: (wall) => (wall < 17 ? 0.74 : 0.05) },
  });
  // Skylights on the upper face of the ring.
  for (let i = 0; i < 32; i++) {
    const p = out(y, RING - 36, 178, i * 11.25);
    panes(y, spot(p.o, [1, 0, 0], p.u), [4, 7], [2, 13], [2.6, 2], station);
  }
  drum(y, [380, 440], 38, station);
  slab(y, spot([x(HANGAR.s), 0, 0], [0, 0, 1]), [-38, 38], [-106, 106], [-HANGAR.z, HANGAR.z], paint.gray, { cut: 7, cap: civil.work }); // prettier-ignore
  doors(y);
  for (const side of sides)
    panes(y, spot([x(HANGAR.s), side * 106, 0], [0, side, 0]), [7, 9], [5, 10], [2.4, 2], station);
  drum(y, [500, 586], 34, station, { windows: { cols: 3, rows: 2, pane: [2.4, 2], rise: 9 } });
  slab(y, spot([x(FREIGHT.s), 0, 0], [0, 0, 1]), [-41, 41], [-70, 70], [-FREIGHT.z, FREIGHT.z], 0x4f5862, { cut: 6 });

  // Three arms with claws for a visitor, and the girders of the fourth.
  const root = 30;
  for (const angle of [90, 180, 270]) {
    const p = out(y, 545, root, angle);
    arm(y, p, 142, [17, 17], station, 4);
    slab(y, shift(p, 0, 0, 142), [-13, 13], [-15, 15], [-8, 9], civil.work, { cut: 4 });
    claws(y, shift(p, 0, 0, 150), 26, 24, 4.5, station);
    for (const side of sides) panes(y, spot(on(p, 0, side * 8.5, 71), p.l.map((v) => v * side) as Vec3), [9, 9], [1, 0], [2.4, 2], station); // prettier-ignore
  }
  const bare = out(y, 545, root, 0);
  arm(y, bare, 40, [17, 17], station, 1);
  truss(y, shift(bare, 0, 0, 40), 134, [15, 15], 9, 1.3, civil.rust, [1, 0.62, 0.45, 0.86]);
  rack(y);

  // Plates that rust, on the walls that nobody paints.
  worn(y, 'kaelen rust', 46, (roll) => {
    const [s, r] = pick(roll, [[230, 50], [262, 50], [196, 50], [330, 63], [365, 63]]); // prettier-ignore
    return place(y, shift(out(y, s, r, 30 * Math.floor(roll() * 12)), 0, (roll() - 0.5) * 16));
  }, [6, 15], [civil.rust, 0x4f5862, 0x6d6c66, 0x4d4f50]); // prettier-ignore

  for (const angle of [45, 135, 225, 315]) foot(y, place(y, out(y, RING, RIM + 5, angle)), 'M', gray, 5);
  for (const angle of [22.5, 157.5, 202.5, 337.5, 90, 270])
    foot(y, place(y, out(y, RING, RIM + 1.4, angle)), 'S', gray, 2.6);
  // Lamps for ships that come in, red to port.
  for (const [angle, tint] of [
    [0, paint.warn],
    [180, 0x7dffb0],
  ])
    // prettier-ignore
    slab(y, out(y, RING, RIM, angle), [-1.6, 1.6], [-1.6, 1.6], [-1, 1.8], tint, { glow: 1.8 });
  return y.done();
}
