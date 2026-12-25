import { gauge } from '../docking';
import type { ShipModel } from '../model';
import { at, both, finish, HullBuilder, tube, U } from '../parts';
import * as h from '../kit-maxolhx-heavy';
import * as m from '../kit-maxolhx';

// The Extinction class, old and proud: a deep chest, brass on every edge, a
// carved shield at the stem, five railguns laid like claw marks across each
// flank, and tall ribs over six drives. Valkyrie was made out of ships like
// her, so the three blocks of the hull are in the kit.
const metres = 900;
const size = { wide: 84, high: 60, metres };
const drives = { y: 36, z: 1, r: 14.5 };
const waist: [number, number] = [640, 692],
  dock = 446;

function geometry() {
  const b = new HullBuilder();
  h.oldBow(b, { ...size, s: [0, 290] });
  const { body: chest, rails } = h.oldChest(b, { ...size, s: [290, waist[0]], keep: [404, 512], bare: [dock - 32, dock + 32] });
  h.oldStern(b, { ...size, s: [650, 944], from: waist[1] });

  // A belt of open machinery where the chest meets the haunches: a thin core
  // with tanks all round it, between two hoops of brass.
  const belt = { ...m.extinctionSternBody({ ...size, s: [650, 944] }), metres };
  belt.knots.unshift([waist[0] - 8, ...belt.knots[0].slice(1)]);
  const [ring] = h.skinOf(belt, waist, [0, 2], { rows: 2, cols: 44 }).map((p) => h.raised(p, -10));
  b.patch(ring.points, 0x3a0d08, 0.6);
  h.bottles(b, [ring], 34, { high: 8, ends: [0.14, 0.86], band: m.brass });
  h.pipes(b, [ring], [0.25, 0.75], 1.2, m.steel);
  for (const s of [waist[0] - 6, waist[1] - 3]) h.plate(b, belt, { s: [s, s + 9], v: [0.002, 1.998], only: 1, lift: 5.6, bevel: 1.6, paint: m.steel, edge: m.brass, rows: 1, cols: 40 });
  // Four ties across the belt.
  for (const v of [0.3, 0.7]) h.plate(b, belt, { s: [waist[0] - 2, waist[1] + 2], v: [v - 0.03, v + 0.03], lift: 3.4, paint: m.mane, edge: m.brass, rows: 2, cols: 1 });

  const [, , keel] = m.on(chest, dock, 0);
  m.dock(b, dock, keel - 4.2, gauge(metres), { belly: true, edge: m.brass, drop: 1.2 });
  h.slits(b, h.cut(h.halves(h.skinOf(chest, [dock - 32, dock + 32], [-0.2, 0.2], { lift: 4.2 })), [0, 1], [0.1, 0.2]), { rows: 1, pitch: 6, dark: 0 });

  both((side) => {
    h.greatTrio(b, metres, 1000, side * drives.y, drives.z, drives.r, { long: 74, edge: m.brass });
    // Fuel lines from the haunches into the housings.
    for (const [y, z] of [[62, 26], [66, 14], [68, -8]]) tube(b, [[904, side * y, z], [924, side * (y - 1), z * 0.9], [952, side * (y - 12), z * 0.6]], [2.2, 2.2, 1.8], m.steel, { n: 6 });
  });
  return finish(b, rails);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.7, plates: [5.4, 2.4], gloss: 1.4, sheen: 0x9aa8c8 },
  glow: 0x7db4ff,
  drives: [m.halo(1000, drives.y, drives.z + 19, drives.r), m.halo(1000, drives.y - 19, drives.z - 12, drives.r), m.halo(1000, drives.y + 19, drives.z - 12, drives.r)],
  close: [
    { label: 'Bow shield', pose: [at(118), 10 * U, 0, 0.8, 1.2, 150] },
    { label: 'Railguns', pose: [at(460), 60 * U, 0, 2.55, 1.25, 160] },
  ],
  guns: { name: 'Railguns', bolt: 'rail', color: 0xa8d0ff },
};
