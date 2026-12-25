import type { Vec3 } from '../../lib/astro/kepler';
import { pick, random } from '../../lib/world/random';
import { ball, drum, hoop, pipe, rod, spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { moved, panel, upon, upright, yard } from '../new-species/craft-kit';
import { digits, flat, paint, stripes } from './civil-kit';

// A defense satellite, 40 m: a drum that stands upright, a wing of solar
// cells before it and one behind it, and a seat for one turret on top. Nobody
// is aboard. Around Wood Shaft they are put together from scrap. Other
// stations buy them new. In metres.
type Coat = {
  /** The plates of the drum, drawn by lot, and its two rings. */
  plates: number[];
  ring: number;
  cells: number[];
  /** What sits where a cell broke. A new satellite has none of it. */
  patches: number[];
};
export const scrap: Coat = {
  plates: [0x7c7f80, 0x8f8a7c, 0x4a6478, 0x7a4a2c, 0x6a7550, 0x7c7f80, 0x5a5d5e],
  ring: 0xb9592b,
  cells: [0x274a7c, 0x274a7c, 0x20406e, 0x35527a, 0x3a3f6e],
  patches: [0x8f8a7c, 0x7a4a2c, 0x5a5d5e],
};
export const clean: Coat = {
  plates: [0x9aa0a4, 0x9aa0a4, 0x8b9195],
  ring: 0xd8a52a,
  cells: [0x274a7c, 0x20406e],
  patches: [],
};
const { steel, work, recess, yellow, lamp, signal, mark } = paint;
/** The drum, and how the wings lean toward the sun. */
const R = 6.4,
  LEAN = 0.36,
  WING = { chord: 11.8, span: 30, thick: 0.2, z: 1.6 };

export function geometry(coat = scrap) {
  const y = yard(40),
    { pen } = y,
    roll = random('defense satellite');
  /** A place on the wall of the drum, by its bearing from the bow. */
  const wall = (turn: number, z: number, out = 0) => {
    const [a, b] = [Math.cos(turn), Math.sin(turn)];
    return upon(y, 20 - (R + out) * a, (R + out) * b, z, [a, b, 0]);
  };

  // ── The drum ──
  drum(pen, [[-9.4, 3], [-8.6, 4.6], [-7.4, R], [10.6, R], [12, 5], [12.6, 3.6], [15, 3.2]], [steel, steel, recess, work, steel, steel], { n: 24 }); // prettier-ignore
  const around = 12;
  for (const [low, high] of [
    [-7, -1.4],
    [-1.1, 5],
    [5.3, 10.3],
  ])
    for (let i = 0; i < around; i++) {
      // A gap here and there shows the dark works behind the plates.
      const seat = wall(((i + 0.5) / around) * Math.PI * 2, (low + high) / 2, -0.1);
      if (coat.patches.length && roll() < 0.08) {
        for (const z of [-1.8, 0, 1.8]) panel(y, moved(y, seat, 0, z), 3.2, 0.4, [-0.3, 0.16], z ? work : yellow);
        continue;
      }
      panel(y, seat, 3.28, high - low, [-0.3, 0.22 + 0.16 * roll()], pick(roll, coat.plates), { bevel: 0.08 }); // prettier-ignore
    }
  for (const z of [-7.3, 10.7]) hoop(pen, 'z', [0, 0, z], R + 0.1, 0.8, 0.7, coat.ring, { n: 24 });
  for (const side of sides) {
    // The number fits on one plate, and the plate has stripes at its foot.
    const plate = wall(side * (Math.PI / 2 - Math.PI / around), 7.8, 0.3);
    digits(y, '31', 2, flat(y, moved(y, plate, 0, 0.6), 0.02), mark);
    stripes(y, 2.7, 0.7, flat(y, moved(y, plate, -1.3, -1.6), 0.02));
    // A hatch for whoever comes to mend it.
    const hatch = wall((side * Math.PI) / 2, -4, 0.3);
    panel(y, hatch, 2.2, 3, [-0.2, 0.3], yellow, { round: 0.4 });
    panel(y, hatch, 1.7, 2.5, [0, 0.4], steel, { round: 0.3 });
    panel(y, moved(y, hatch, 0, 2.2), 0.7, 0.4, [-0.2, 0.4], lamp, { glow: 1.6 });
    // Gas for the small jets that keep it in its place.
    drum(pen, [[-6.6, 0.5], [-5.8, 1.2], [1.2, 1.2], [2, 0.5]], [steel, side > 0 ? 0x8f8a7c : coat.ring, steel], { x: -4.6, y: side * 6.2, n: 14 }); // prettier-ignore
    pipe(pen, [[-4.6, side * 6.2, 1.6], [-4.6, side * 6.2, 3.4], [-3.6, side * 4.8, 3.4]], 0.24, yellow, { n: 6 }); // prettier-ignore
    for (const z of [-8, 11.4]) {
      rod(pen, [2.6, side * 4.2, z], [4.4, side * 6.9, z], 0.3, steel, { n: 8 });
      rod(pen, [3.9, side * 7, z], [4.9, side * 6.8, z], 0.42, work, { n: 8 });
    }
  }
  for (const turn of spread(8, 0, Math.PI * 1.75))
    panel(y, upright(y, 20 - 4.4 * Math.cos(turn), 4.4 * Math.sin(turn), 12.2, [0, 0, 1]), 0.6, 0.6, [-0.2, 0.22], turn ? lamp : signal, { glow: 1.6 }); // prettier-ignore

  // ── The eye below, that looks for the enemy ──
  drum(
    pen,
    [
      [-11.4, 1.1],
      [-9, 1.5],
    ],
    steel,
    { n: 14 },
  );
  ball(pen, 0, 0, -12.9, 2.1, coat.plates[1], 0, 16);
  const eye = upon(y, 18.05, 0, -12.9, [1, 0, 0]);
  panel(y, eye, 2, 2, [-0.8, 0.3], steel, { round: 0.95 });
  panel(y, eye, 1.4, 1.4, [0, 0.42], signal, { round: 0.65, glow: 1.4 });
  for (const side of sides) rod(pen, [-1.2, side * 0.8, -11.4], [-4.4, side * 3.4, -14.8], 0.14, work, { n: 6 });

  // ── The wings ──
  for (const end of sides) {
    // The rim of the wing, with its thickness, ends at the bow and at the stern.
    const half = (WING.chord / 2) * Math.cos(LEAN) + WING.thick * Math.sin(LEAN),
      seat = (up: number) => upright(y, 20 - end * (20 - half), 0, WING.z, [-Math.sin(LEAN) * up, 0, Math.cos(LEAN) * up]), // prettier-ignore
      p = seat(1);
    for (const face of [p, seat(-1)]) panel(y, face, WING.chord, WING.span, [0, WING.thick], steel);
    // The back shows its ribs.
    for (const v of spread(7, -14.4, 14.4)) panel(y, moved(y, seat(-1), 0, v), 11, 0.4, [0.1, 0.45], work);
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 6; j++) {
        const at = moved(y, p, (i - 0.5) * 5.6, (j - 2.5) * 4.9),
          luck = coat.patches.length ? roll() : 1;
        if (luck < 0.1) continue;
        if (luck < 0.24) {
          panel(y, at, 4.4, 3.9, [0, 0.5], pick(roll, coat.patches), { bevel: 0.1 });
          continue;
        }
        panel(y, at, 5.2, 4.5, [0, 0.36], pick(roll, coat.cells), { bevel: 0.06 });
        for (const e of [-1, 1]) panel(y, moved(y, at, e * 0.9, 0), 0.12, 4.3, [0.2, 0.42], 0x8fa4bb);
      }
    // A beam under it, the arm that turns it, and its two struts.
    const under = (v: number, down: number): Vec3 => [
      end * (20 - half) + Math.sin(LEAN) * down,
      v,
      WING.z - Math.cos(LEAN) * down,
    ];
    rod(pen, under(-13.4, 0.55), under(13.4, 0.55), 0.42, work, { n: 8 });
    // The forward arm comes from lower down, because that wing leans the other way.
    const root = end > 0 ? -3.2 : 1.1;
    rod(pen, [end * 5.6, 0, root], under(0, 1.2), 0.8, steel, { n: 12 });
    hoop(pen, 'x', [end * 6.8, 0, end > 0 ? -2.7 : 1.05], 1, 0.5, 0.7, coat.ring, { n: 14 });
    for (const side of sides) {
      rod(pen, [end * 5.2, side * 3, -3.4], under(side * 7.4, 0.55), 0.26, work, { n: 6 });
      panel(y, moved(y, p, end * 5.3, side * 14.4), 0.7, 0.7, [0, 0.55], side > 0 ? signal : 0x4dff9a, { glow: 1.6 });
    }
  }
  // A dish that hears the station, on a thin mast at the side.
  rod(pen, [-4.4, -3.6, 11], [-6.4, -5.8, 11.8], 0.22, steel, { n: 6 });
  for (const e of sides)
    panel(y, upon(y, 26.4, -5.9, 11.9, [-0.7 * e, -0.7 * e, 0.1 * e]), 3, 3, [0, 0.2], e > 0 ? work : steel, { round: 1.4, bevel: 0.1 }); // prettier-ignore
  return y.done();
}
