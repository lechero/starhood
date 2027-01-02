import type { Vec3 } from '../../../lib/astro/kepler';
import { sternName } from '../../../lib/world/space-navy';
import { coat, lettering, paint, type Ctx, type Place } from '../kit';
import { array, drawn, facing, from, hoop, onRidge, skin, spot, stood, type Ridge } from './barracuda-ii-form';
import { black } from './barracuda-ii-paint';

// What stands on her back, along her flanks and under her keel.

/** A round thing on a flat place: rings from the foot up, each a radius and a height. */
function turnedOn(c: Ctx, place: Place, profile: number[][], hex: number, n = c.fine ? 28 : 10) {
  c.b.patch(
    profile.map(([r, l]) => Array.from({ length: n + 1 }, (_, i): Vec3 => place(r * Math.cos((i * 2 * Math.PI) / n), r * Math.sin((i * 2 * Math.PI) / n), l))),
    hex,
  );
}

/** How many hatches in a row, where the first is, and how far apart. There are two rows. */
const HATCHES = 8,
  FIRST = 66,
  PITCH = 9.2;
function hatch(c: Ctx, place: Place, side: number) {
  if (!c.fine) {
    turnedOn(c, place, [[3.3, 0], [3, 0.5]], black.edge);
    turnedOn(c, place, [[3, 0.5], [0, 0.55]], black.panel);
    return;
  }
  turnedOn(c, place, [[3.72, -0.02], [3.5, 0.26], [3.22, 0.26]], black.edge, 32);
  turnedOn(c, place, [[3.22, 0.26], [3.2, 0.04], [3, 0.04]], black.pit, 32);
  turnedOn(c, place, [[3, 0.04], [2.98, 0.42], [2.78, 0.6]], black.edge, 32);
  turnedOn(c, place, [[2.78, 0.6], [1.5, 0.72], [0, 0.76]], black.panel, 32);
  hoop(c, (a, u, l) => place(a, u, l + 0.69), 1.72, 0.14, black.skin);
  // The hinge outboard, and the mark that shows that it is shut.
  const out: Place = (a, u, l) => place(-side * 3.4 + a, u, l);
  stood(c, out, 0.9, 2.3, 0.74, black.skin, { bevel: 0.2, rim: black.edge });
  drawn(c, (a, u, l) => place(a, u, l + 0.64), [[side * 1.95, 0], [side * 2.7, 0]], 0.3, black.mark, 2);
}

export function back(c: Ctx, spine: Ridge) {
  for (let i = 0; i < HATCHES; i++) for (const side of [1, -1]) hatch(c, onRidge(spine, FIRST + i * PITCH, side * 4.02), side);
  const deck = (s: number, y: number) => onRidge(spine, s, y);
  // Lines that say how far it is safe to walk.
  for (const side of [1, -1]) {
    drawn(c, deck(0, side * 8.3), [[0, 60], [0, 141]], 0.26, black.mark);
    drawn(c, deck(0, side * 8.3), [[0, 142.5], [0, 144]], 0.26, black.mark);
  }
  // The hatch that a rescue boat can sit down on, in its ring.
  const rescue = deck(138.2, 0);
  turnedOn(c, rescue, [[1.7, 0], [1.6, 0.3], [1.35, 0.3]], black.edge);
  turnedOn(c, rescue, [[1.35, 0.3], [0, 0.42]], black.panel);
  hoop(c, rescue, 2.7, 0.3, paint.white);
  // A small one for people, ahead of the sail.
  const fore = deck(197.5, 0);
  turnedOn(c, fore, [[1.25, 0], [1.15, 0.26], [0.95, 0.26]], black.edge);
  turnedOn(c, fore, [[0.95, 0.26], [0, 0.34]], black.panel);
}

/** The Navy's star, in two grays. */
function badge(c: Ctx, place: Place, r: number) {
  const fan = (points: number, out: number, inner: number, hex: number, n: number) => {
    const edge = Array.from({ length: points + 1 }, (_, i) => {
      const a = Math.PI / 2 + (i * 2 * Math.PI) / points,
        q = i % 2 ? inner : out;
      return [q * Math.cos(a), q * Math.sin(a)];
    });
    c.b.patch((c.fine ? [1, 0.5, 0] : [1, 0]).map((k) => edge.map(([a, u]) => place(a * k, u * k, 0.06 * n))), hex, coat(n));
  };
  fan(c.fine ? 28 : 12, r, r, black.edge, 1);
  fan(10, r * 0.92, r * 0.36, black.mark, 2);
}

/** A seam round her, from one turn to another. */
const round = (c: Ctx, s: number, a: number, b: number, hex: number, wide = 0.2) => {
  const n = c.fine ? Math.ceil(Math.abs(b - a) * 96) : 6;
  const rows = Array.from({ length: n + 1 }, (_, i) => [s - wide / 2, s + wide / 2].map((v) => spot(v, a + ((b - a) * i) / n, 0.06)));
  c.b.patch(
    facing(rows, ([, y, z]) => [0, y, z]),
    hex,
    coat(1),
  );
};
/** And one along her. */
const along = (c: Ctx, turn: number, from: number, to: number, hex: number, wide = 0.2) => drawn(c, (a, u, l) => spot(a, turn + u / 90, l), [[from, 0], [to, 0]], wide, hex, 1, 3);

/** Three long arrays on each side, which hear along the whole of her. */
const ARRAYS = [80, 106.5, 149];
export function flanks(c: Ctx, number: string) {
  for (const side of [1, -1]) {
    const at = (t: number) => (side > 0 ? t : 1 - t);
    for (const s of ARRAYS) {
      const place = skin(s, at(0.168));
      stood(c, place, 21, 6.6, 0.55, black.panel, { bevel: 0.6, rim: black.edge });
      if (!c.fine) continue;
      for (let i = 1; i < 6; i++) drawn(c, (a, u, l) => place(a, u, l + 0.56), [[-10.5 + 3.5 * i, -2.7], [-10.5 + 3.5 * i, 2.7]], 0.16, black.skin, 1, 2);
      drawn(c, (a, u, l) => place(a, u, l + 0.56), [[-9.9, 0], [9.9, 0]], 0.16, black.skin, 1, 2.6);
    }
    if (c.fine) {
      for (const s of [60, 96, 132, 168]) round(c, s, at(0.05), at(0.45), black.edge);
      along(c, at(0.3), 50, 178, black.edge);
    }
    // Where the harbor takes hold of her.
    const ring = skin(128, at(0.25));
    turnedOn(c, ring, [[3.2, -0.3], [2.9, 0.75], [2.35, 0.75]], black.edge, c.fine ? 32 : 12);
    turnedOn(c, ring, [[2.35, 0.75], [2.25, 0.15]], black.pit, c.fine ? 32 : 12);
    turnedOn(c, ring, [[2.25, 0.15], [0, 0.3]], black.panel, c.fine ? 32 : 12);
    hoop(c, (a, u, l) => ring(a, u, l + 0.05), 3.9, 0.24, black.mark);
    lettering(c, sternName(number, 'Moray'), 3.4, skin(72, at(0.348)), black.mark);
    badge(c, skin(150, at(0.35)), 3.3);
  }
}

/** Her belly: the door that nobody talks about, the caps where she takes on ice, and an array that looks down. */
export function belly(c: Ctx, store: Ridge) {
  const keel = (s: number, y = 0) => onRidge(store, s, y);
  const tooth = (i: number) => Math.abs(((i / 4) % 1) - 0.5) * 2;
  // Two leaves with teeth at both ends.
  for (const side of [1, -1]) {
    const ys = Array.from({ length: 9 }, (_, i) => 0.12 + i * 0.62);
    const grid = (l: number, grow: number) => ys.map((y, j) => {
      const end = 16 - 1.9 * tooth(j) + grow;
      const n = c.fine ? 8 : 2;
      return Array.from({ length: n + 1 }, (_, i) => keel(104, 0)(side * y, -end + (2 * end * i) / n, l));
    });
    const top = grid(0.34, -0.25),
      foot = grid(0, 0);
    const middle = from(keel(104)(side * 2.6, 0, -0.5));
    c.b.patch(facing(top, [0, 0, -1]), black.panel);
    for (const k of [0, top[0].length - 1]) c.b.patch(facing([top.map((r) => r[k]), foot.map((r) => r[k])], middle), black.edge);
    for (const i of [0, ys.length - 1]) c.b.patch(facing([top[i], foot[i]], middle), i ? black.edge : black.pit);
    // The line that it opens along.
    if (!c.fine) continue;
    const rim = ys.map((y, j): [number, number] => [side * y, 16.6 - 1.9 * tooth(j)]);
    const wide = side * (ys.at(-1)! + 0.4);
    for (const way of [1, -1]) drawn(c, keel(104), rim.map(([y, s]): [number, number] => [y, way * s]), 0.24, black.edge, 1, 4);
    drawn(c, keel(104), [[wide, -16.5], [wide, 16.5]], 0.24, black.edge);
  }
  // White corners, so that a tug sees where it may not push.
  for (const a of [-1, 1]) for (const u of [-1, 1]) drawn(c, keel(104), [[a * 4.6, u * 17.6], [a * 6.2, u * 17.6], [a * 6.2, u * 15.4]], 0.26, black.mark, 2);
  for (let i = 0; i < 4; i++)
    for (const side of [1, -1]) {
      const cap = keel(134 + i * 9, side * 3.6);
      turnedOn(c, cap, [[1.8, 0], [1.65, 0.35], [1.4, 0.35]], black.edge, c.fine ? 20 : 8);
      turnedOn(c, cap, [[1.4, 0.35], [1.3, 0.1], [0, 0.22]], black.panel, c.fine ? 20 : 8);
      if (c.fine) hoop(c, cap, 2.3, 0.2, black.mark);
    }
  array(c, keel(78), 4.2, black.panel, black.edge);
}
