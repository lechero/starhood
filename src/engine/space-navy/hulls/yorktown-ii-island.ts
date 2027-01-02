import * as kit from '../../classes/kit';
import {
  AFT,
  AFT_PORT,
  AFT_STARBOARD,
  at,
  bridge,
  figures,
  flat,
  FORE_PORT,
  FORE_STARBOARD,
  FRONT,
  house,
  lettering,
  paint,
  PORT,
  ports,
  raised,
  STARBOARD,
  type Ctx,
  type Place,
} from '../kit';
import { array, beam, block, lens, onWall } from './yorktown-ii-parts';
import { TOP } from './yorktown-ii-plan';

// The island, to starboard of a flight deck. The one above is hers and the admiral's,
// and the one below is smaller and has only the people who talk to pilots.

type House = ReturnType<typeof house>;
/** A spot on a face of a house, in units of the hull. */
const on = (h: House, storey: number, side: number, t = 0.5, u = 0.5): Place =>
  onWall(h.on(storey, side, 0, 0, 0), h.on(storey, side, 1, 0, 0), h.on(storey, side, 0, 1, 0), h.on(storey, side, 1, 1, 0), t, u);

export function island(c: Ctx, number: string, tall: number) {
  const y = -24,
    k = tall / 20,
    z = (v: number) => TOP + v * k;
  const isle = house(
    c,
    [
      { z: TOP, s0: 79, s1: 108.4, w: 10, cut: 3.4, y },
      { z: z(7), s0: 80.4, s1: 107, w: 9, cut: 3.2, y },
      { z: z(7.5), s0: 79, s1: 109.4, w: 11, cut: 3.8, y },
      { z: z(10.6), s0: 79.6, s1: 108.4, w: 10.6, cut: 3.7, y },
      { z: z(11), s0: 81.4, s1: 106, w: 9.8, cut: 4.3, y },
      { z: z(20), s0: 84, s1: 99.4, w: 7, cut: 3.1, y },
      { z: z(20.6), s0: 84.4, s1: 98.6, w: 6.4, cut: 2.9, y },
    ],
    (j, side) => (j === 1 || j === 3 ? paint.shaded : j === 4 && side % 2 ? paint.pale : j === 5 ? paint.shaded : paint.haze),
  );
  bridge(c, isle, 2, 0.28, 0.8);
  for (const side of [FORE_PORT, FORE_STARBOARD, AFT_PORT, AFT_STARBOARD]) array(c, on(isle, 4, side, 0.5, 0.48), 4, 6 * k);
  // Mullions, or the glass is one long lamp.
  if (c.fine)
    for (const [side, n] of [
      [FRONT, 4],
      [FORE_PORT, 5],
      [FORE_STARBOARD, 5],
      [PORT, 14],
      [STARBOARD, 14],
    ])
      for (let i = 1; i < n; i++) if (n < 14 || (side === PORT ? i < 6 : i > 8)) raised(c, on(isle, 2, side, i / n, 0.54), 0.22, 1.9 * k, 0.25, paint.haze, { bevel: 0.04 });
  for (const side of [PORT, STARBOARD]) {
    figures(c, number, 4.6 * k + 0.4, on(isle, 0, side, side === PORT ? 0.3 : 0.7, 0.54));
    ports(c, on(isle, 0, side, side === PORT ? 0.71 : 0.29, 0.72), 8.6, 8, 0.45);
    ports(c, on(isle, 0, side, side === PORT ? 0.71 : 0.29, 0.4), 8.6, 8, 0.45);
    ports(c, on(isle, 4, side, 0.5, 0.16), 9, 8, 0.4);
    ports(c, on(isle, 4, side, side === PORT ? 0.6 : 0.4, 0.74), 5, 5, 0.4);
  }
  // The box from which the deck is run: glass on three sides, out over the deck where nobody can be in the way.
  const box = house(
    c,
    [
      { z: z(11.6), s0: 84.6, s1: 95, w: 4, cut: 1.1, y: y + 5.4 },
      { z: z(12.4), s0: 83.8, s1: 96, w: 5.4, cut: 1.5, y: y + 5.6 },
      { z: z(14.6), s0: 83.6, s1: 96.2, w: 5.8, cut: 1.6, y: y + 5.8 },
      { z: z(15.1), s0: 84.2, s1: 95.6, w: 4.8, cut: 1.4, y: y + 5.5 },
    ],
    (j) => (j === 1 ? paint.haze : paint.shaded),
  );
  for (const side of [FRONT, FORE_PORT, PORT, AFT_PORT, AFT]) {
    const p = (t: number, u: number) => box.on(1, side, t, u, 0.1);
    c.b.quad(p(0.04, 0.2), p(0.96, 0.2), p(0.96, 0.84), p(0.04, 0.84), paint.glass, 0.6);
    if (c.fine && side === PORT) for (let i = 1; i < 6; i++) raised(c, on(box, 1, side, i / 6, 0.5), 0.2, 1.7 * k, 0.22, paint.haze, { bevel: 0.04 });
  }

  // The mast: a closed tower with small radars, then a pole with a lamp.
  const mast = house(
    c,
    [
      { z: z(20.4), s0: 85.6, s1: 94.6, w: 4.8, cut: 1.6, y },
      { z: z(26), s0: 86.2, s1: 91.8, w: 3, cut: 1, y },
      { z: z(26.3), s0: 85.4, s1: 92.4, w: 4.4, cut: 1.5, y },
      { z: z(27.1), s0: 85.4, s1: 92.4, w: 4.4, cut: 1.5, y },
      { z: z(27.5), s0: 86.6, s1: 90.8, w: 2.2, cut: 0.7, y },
      { z: z(31), s0: 87, s1: 89.4, w: 1.2, cut: 0.4, y },
    ],
    (j) => [paint.haze, paint.shaded, paint.pale, paint.shaded, paint.haze][j],
  );
  if (c.fine) for (const side of [PORT, STARBOARD, FRONT, AFT]) array(c, on(mast, 0, side, 0.5, 0.46), side % 4 ? 2.6 : 1.5, 2.6 * k);
  for (const side of [FORE_PORT, FORE_STARBOARD, AFT_PORT, AFT_STARBOARD]) if (c.fine) lens(c, on(mast, 2, side), 0.28, paint.white, 1.6);
  const pole = z(36);
  kit.tube(c, [at(88.2), y, z(30.6)], [at(87.4), y, pole], 0.42, paint.shaded, { r2: 0.16, seg: c.fine ? 10 : 6 });
  for (const [h, w] of [
    [29, 4.4],
    [32.6, 2.6],
  ]) {
    beam(c, [at(88), y - w, z(h)], [at(88), y + w, z(h)], 0.36, 0.3, paint.shaded);
    for (const side of [-1, 1]) {
      if (c.fine) kit.tube(c, [at(88), y + side * w, z(h)], [at(88), y + side * w, z(h) + 1.8], 0.14, paint.pale, { seg: 6 });
      if (c.fine) c.b.box(at(88), y + side * w * 0.55, z(h) + 0.45, 0.6, 0.6, 0.7, paint.pale);
    }
  }
  c.b.box(at(87.4), y, pole + 0.3, 0.7, 0.7, 0.7, paint.alarm, 2.4);
  // White domes on the roof aft of the bridge, and a few whips.
  const dome = (s: number, v: number, h: number, r: number) =>
    kit.spin(
      c,
      s,
      v,
      h,
      [
        [r * 0.7, 0],
        [r * 0.75, r * 0.4],
        ...(c.fine ? [-20, 0, 20, 40, 60, 78] : [0, 50]).map((a) => [r * Math.cos((a * Math.PI) / 180), r * (1 + Math.sin((a * Math.PI) / 180))]),
        [0, 2 * r],
      ],
      paint.white,
      { seg: c.fine ? 28 : 7 },
    );
  dome(97, y, z(20.5), 1.35);
  if (!c.fine) return;
  for (const side of [-1, 1]) {
    dome(82.4, y + side * 3, z(10.7), 0.8);
    beam(c, [at(106.6), y + side * 2.6, z(10.6)], [at(105.8), y + side * 2.9, z(16)], 0.13, 0.13, paint.pale);
    lens(c, on(isle, 4, side > 0 ? PORT : STARBOARD, side > 0 ? 0.86 : 0.14, 0.3), 0.3, side > 0 ? paint.port : paint.starboard, 2.4);
  }
  // Ears: flat boxes that listen, on her flanks and on the roof of the bridge.
  for (const side of [PORT, STARBOARD]) {
    for (const t of [0.32, 0.5, 0.68]) raised(c, on(isle, 4, side, t, 0.44), 1.5, 1.7 * k, 0.3, t === 0.5 ? paint.pale : paint.shaded, { bevel: 0.15 });
    raised(c, on(isle, 2, side, side === PORT ? 0.72 : 0.28, 0.5), 9, 1.4 * k, 0.22, paint.shaded, { bevel: 0.12 });
  }
  for (const side of [FRONT, AFT]) raised(c, on(isle, 4, side, 0.5, side === FRONT ? 0.5 : 0.44), 1.1, 5 * k, 0.25, paint.shaded, { bevel: 0.15 });
  kit.tube(c, [at(93.6), y, z(20.5)], [at(93.6), y, z(20.5) + 1.2], 0.9, paint.shaded, { r2: 0.6, seg: 14 });
  c.b.box(at(93.6), y, z(20.5) + 1.7, 0.5, 3.4, 1.1, paint.pale);
  // A door to the deck, a stair of lamps beside it, and what lies ready at her foot.
  const foot = on(isle, 0, PORT, 0.9, 0.24);
  raised(c, foot, 1.5, 2.2, 0.16, paint.belt, { bevel: 0.1 });
  lens(c, (a, u, l) => foot(a, u + 1.6, l), 0.2, paint.warm, 2);
  lettering(c, 'E', 1.9, on(isle, 4, PORT, 0.26, 0.74));
  lettering(c, 'E', 1.9, on(isle, 4, STARBOARD, 0.74, 0.74));
  for (let i = 0; i < 5; i++) block(c, flat(112.6 + (i % 2) * 1.5, y + 4.2 - i * 1.5, TOP, 'up'), 1, 1.2, 0.8, i % 2 ? paint.belt : paint.pale, { lean: 0.1 });
}
