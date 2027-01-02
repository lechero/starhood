import type { Vec3 } from '../../../lib/astro/kepler';
import { coat, type Ctx } from '../kit';
import { array, drawn, facing, laid, lane, skin, spot, stood } from './barracuda-ii-form';
import { black } from './barracuda-ii-paint';
import { mouth } from './barracuda-ii-stern';

// Her bow: a nose that listens, six tubes behind it, and the thrusters that turn her.

/** Where her nose begins. Nothing but absorber ahead of it. */
export const NECK = 219;

/** The six tubes: the station of the door, and the turn on her port side. */
const tubes = [
  [189.5, 0.338],
  [193.5, 0.25],
  [189.5, 0.162],
];
const LONG = 18,
  HIGH = 4.7,
  DEEP = 3.7;
const everyTube = tubes.flatMap(([s, t]) => [t, 1 - t].map((turn) => ({ s, turn })));

/** The holes for them. Cut these before anything else is laid on her. */
export function cutTubes(c: Ctx) {
  if (c.fine) for (const { s, turn } of everyTube) lane(s, turn).cut(c, LONG, HIGH, 7);
}

/** A trough that runs out level to the bow, and at its end a door that looks ahead. */
function tube(c: Ctx, s: number, turn: number) {
  const { on, out } = lane(s, turn),
    side = turn < 0.5 ? -1 : 1;
  // Round at the bottom and upright at the rim, with its points evenly apart.
  const m = c.fine ? 16 : 4,
    power = 2 / 3.2;
  const across = Array.from({ length: m + 1 }, (_, i) => {
    const a = (i / m - 0.5) * Math.PI;
    return [Math.sign(a) * Math.abs(Math.sin(a)) ** power, Math.max(0, Math.cos(a)) ** power] as const;
  });
  const fall = (t: number) => DEEP * (1 - t) ** 1.25;
  const ahead = c.fine ? Array.from({ length: 13 }, (_, i) => i / 12) : [0, 0.4, 1];
  // Without the hole it is paint, and the door a plate that stands in it.
  const floor = ahead.map((t) => across.map(([x, k]) => on(t * LONG, (x * HIGH) / 2, c.fine ? -fall(t) * k : 0.1)));
  if (!c.fine) {
    c.b.patch(facing(floor, out), black.pit, coat(2));
    const disc = (r: number, l: number): Vec3[] => Array.from({ length: 9 }, (_, i) => on(1.6 + r * Math.cos((i * Math.PI) / 4), r * Math.sin((i * Math.PI) / 4), l));
    c.b.patch(facing([disc(1.5, 0.2), disc(0, 0.2)], out), black.panel, coat(3));
    return;
  }
  c.b.patch(facing(floor, out), black.dark);
  // The wall at its end, with the door in it.
  c.b.patch(facing([across.map(([x]) => on(0, (x * HIGH) / 2, 0)), floor[0]], [1, 0, 0]), black.pit);
  const n = 24,
    mid = -DEEP * 0.5;
  const ring = (r: number, f: number): Vec3[] => Array.from({ length: n + 1 }, (_, i) => on(f, r * Math.cos((i * 2 * Math.PI) / n), mid + side * r * Math.sin((i * 2 * Math.PI) / n)));
  c.b.patch([ring(1.72, 0), ring(1.72, 1.1), ring(1.62, 1.25), ring(1.42, 1.25)], black.edge);
  c.b.patch([ring(1.42, 1.25), ring(1.4, 0.95)], black.pit);
  c.b.patch([ring(1.4, 0.95), ring(1.2, 1.2), ring(0.7, 1.42), ring(0, 1.5)], black.steel);
  // Its frame, flush in the skin.
  const line = (a: [number, number], b: [number, number]) => drawn(c, on, [a, b], 0.34, black.edge, 2, 2.4);
  const h = HIGH / 2 + 0.1;
  line([-0.1, h], [LONG, h]);
  line([-0.1, -h], [LONG, -h]);
  line([-0.1, -h], [-0.1, h]);
  line([LONG, -h], [LONG, h]);
}

/** Her nose ends aft in a row of teeth. */
function teeth(c: Ctx) {
  const skinned = ([, y, z]: Vec3): Vec3 => [0, y, z];
  const n = 22,
    deep = 5;
  for (let i = 0; i < n; i++) {
    const t0 = i / n,
      t1 = (i + 1) / n,
      mid = (t0 + t1) / 2;
    const rows = Array.from({ length: 4 }, (_, j) => {
      const k = j / 3;
      return [t0, mid, t1].map((t) => spot(NECK - deep * k, mid + (t - mid) * (1 - k), 0.05));
    });
    c.b.patch(facing(rows, skinned), black.dark, coat(1));
    // The joint itself.
    for (const from of [t0, t1])
      c.b.patch(
        facing(
          [0, 0.5, 1].map((k) => [-0.13, 0.13].map((w) => spot(NECK - deep * k + w, from + (mid - from) * k, 0.1))),
          skinned,
        ),
        black.edge,
        coat(2),
      );
  }
}

export function bow(c: Ctx) {
  for (const { s, turn } of everyTube) tube(c, s, turn);
  // The light model is too coarse to carry them, and its tiles change tone there anyway.
  if (c.fine) teeth(c);
  for (const side of [1, -1]) {
    const at = (t: number) => (side > 0 ? t : 1 - t);
    // Arrays on her cheeks, above and below.
    for (const t of [0.416, 0.084]) array(c, skin(206.5, at(t)), 3.7, black.panel, black.edge);
    // Thrusters in fours, flush with her.
    for (const t of [0.338, 0.162]) {
      const place = skin(182, at(t));
      stood(c, place, 5.4, 5.4, 0.16, black.panel, { bevel: 0.3, rim: black.edge });
      for (const [a, u] of c.fine ? [[-1, -1], [1, -1], [1, 1], [-1, 1]] : [])
        mouth(c, (x, y, l) => place(a * 1.25 + x, u * 1.25 + y, l + 0.16), 0.82);
      if (!c.fine) laid(c, place, 3.6, 3.6, black.pit, 1, { lift: 0.24 });
    }
  }
}
