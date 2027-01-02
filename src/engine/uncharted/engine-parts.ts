import { Matrix4 } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import type { System, Work } from '../../lib/uncharted/engine-room';
import { engines } from '../../lib/uncharted/engines';
import type { EngineId, SystemId, WorkId } from '../../lib/uncharted/types';
import { HullBuilder } from '../aurora/mesh';
import { amber, at, bell, drum, green, lamp, pearl, point, quality, shade, sides, silver, slab, slate, steel, tube, turn, white, type Ctx } from '../classes/kit';
import { drawPassage, drawRadiator, drawTank, magpieBells, magpiePassage, onRadiator } from '../classes/magpie';
import { drawEngine } from './engine-bells';
import { armRail, drawArmPart, drawParkedArm, drawRail } from '../classes/magpie-arm';

// What the engineer looks after, drawn where it stands in a Magpie, for the
// desk that looks through her hull. What lies outside is the part of her own
// model that is there. What lies inside is drawn here and nowhere else. Hull
// units: stations from 0 at the stern to 240 at the bow, +Y to port, +Z up.

export const partsPaint = 0xd88642;
const open = (): Ctx => ({ ...quality('display'), b: new HullBuilder(), paint: partsPaint, racks: 0, live: true });
const made = (draw: (c: Ctx) => void) => {
  const c = open();
  draw(c);
  return c.b.geometry();
};
/** The ring that holds each drive to her frame: its station, and how far off the keel line. */
export const coupling = { s: 42, y: 15, r: 5.2 };
const feed = { y: 5.6, z: -2.4 };
const brass = shade(amber, -0.3);

/** The chamber behind a bell, its jacket of pipes, and the thrust cone to the coupling. */
function chamber(c: Ctx, y: number) {
  turn(c, y, 0, [[20.5, 3.6], [23, 5.4], [26, 6], [31, 6], [34, 4.8], [36, 3]], silver, { seg: 20, coat: (_s, i) => (i % 4 === 1 ? steel : silver) });
  for (const s of [24.5, 28.5, 32]) turn(c, y, 0, [[s - 0.5, 5.9], [s - 0.5, 6.7], [s + 0.5, 6.7], [s + 0.5, 5.9]], c.paint, { seg: 20 });
  turn(c, y, 0, [[36, 2.6], [41, 4.6]], slate, { seg: 12 });
}
/** The ring a drive is bolted to. It stays when the engine goes. */
function mount(c: Ctx, y: number) {
  turn(c, y, 0, [[41, 3.4], [41, 5.2], [43, 5.2], [43, 3.4]], steel, { seg: 20 });
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    c.b.box(at(43.2), y + 4.4 * Math.cos(a), 4.4 * Math.sin(a), 0.5, 0.8, 0.8, amber);
  }
}

const draw: Record<SystemId, (c: Ctx) => void> = {
  drive(c) {
    for (const y of magpieBells.y) {
      bell(c, y, magpieBells.r, { root: magpieBells.root });
      chamber(c, y);
      mount(c, y);
    }
  },
  reactor(c) {
    // The vessel, its hoops, the shield ahead of it and the two mains out to the drives.
    drum(c, 45, 57, 0, 1, 5, white, { seg: 20, head: 2.6 });
    for (const s of [47.5, 51, 54.5]) turn(c, 0, 1, [[s - 0.6, 4.9], [s - 0.6, 5.7], [s + 0.6, 5.7], [s + 0.6, 4.9]], s === 51 ? c.paint : slate, { seg: 20 });
    c.b.box(at(51), 0, 6.5, 5, 2.4, 1.6, slate);
    for (const side of sides) {
      c.b.box(at(51), side * 5, 2, 7, 0.7, 1, green, 1.4);
      tube(c, point(46.5, side * 3, 3.4), point(42, side * 8.4, 4.6), 0.75, brass, { seg: 6 });
      tube(c, point(42, side * 8.4, 4.6), point(33.5, side * 10.4, 4.6), 0.75, brass, { seg: 6 });
    }
    turn(c, 0, 0.6, [[59.6, 0.4], [59.6, 6.4], [61.4, 6.4], [61.4, 0.4]], slate, { seg: 20 });
  },
  radiators(c) {
    for (const side of sides) {
      drawRadiator(c, side);
      for (const s of [30.5, 33.5]) {
        tube(c, point(s, side * 9.4, 9.3), point(s, side * 18.4, 9.3), 0.5, silver, { seg: 5 });
        tube(c, point(s, side * 18.2, 9.35), point(s, side * 21.6, 8.1), 0.5, silver, { seg: 5 });
      }
    }
  },
  pumps(c) {
    for (const side of sides) {
      drawTank(c, side);
      // The line from the tank down beside the beam, with a hanger to it in every bay, to the pump in the stern.
      tube(c, point(164.6, side * 9, -3.4), point(160, side * feed.y, feed.z), 0.95, silver, { seg: 7 });
      tube(c, point(160, side * feed.y, feed.z), point(70, side * feed.y, feed.z), 0.95, silver, { seg: 7 });
      for (let s = 78; s < 160; s += 11) c.b.box(at(s), side * feed.y, feed.z, 0.9, 2.4, 2.4, slate);
      turn(c, side * feed.y, feed.z, [[62.5, 1], [62.5, 3], [64, 3.3], [68, 3.3], [69.5, 2.6], [70.5, 1]], c.paint, { seg: 14 });
      c.b.box(at(66), side * feed.y, feed.z + 3.4, 3, 1.5, 1.2, slate);
      c.b.box(at(66), side * feed.y, feed.z + 4.1, 1.8, 0.7, 0.4, green, 1.5);
      tube(c, point(62.6, side * feed.y, feed.z), point(56, side * 12.6, -3.6), 0.95, silver, { seg: 7 });
      tube(c, point(56, side * 12.6, -3.6), point(37, side * 15, -3.4), 0.95, silver, { seg: 7 });
    }
  },
  arm(c) {
    drawRail(c);
    drawParkedArm(c);
  },
  air(c) {
    // Three scrubbers under the cabin floor, the ducts that join them, and the water tank ahead.
    for (const y of [-6, 0, 6]) {
      drum(c, 183, 199, y, -5.6, 2.3, white, { seg: 14, head: 1.4 });
      turn(c, y, -5.6, [[190, 2.25], [190, 2.7], [192, 2.7], [192, 2.25]], y ? slate : c.paint, { seg: 14 });
      tube(c, point(186, y, -3.6), point(186, y, 0.6), 0.7, pearl, { seg: 7 });
    }
    tube(c, point(186, -11, 0.6), point(186, 11, 0.6), 1, pearl, { seg: 8 });
    for (const side of sides) tube(c, point(186, side * 11, 0.6), point(206, side * 9.6, 0.6), 1, pearl, { seg: 8 });
    tube(c, point(204.5, -7.4, -5.2), point(204.5, 7.4, -5.2), 2.6, silver, { seg: 14, ends: steel });
    for (const y of [-3, 3]) c.b.box(at(204.5), y, -2.5, 2, 1.2, 0.4, green, 1.4);
  },
};
export const systemMesh = (id: SystemId) => made(draw[id]);
/** The drives as they are today: the pair she was built with, or what a yard has hung in its place, at a tier of the drive line. */
export const driveMesh = (engine: EngineId, tier: number, mark = 0) => (engine === 'twins' && !mark ? systemMesh('drive') : made((c) => {
  if (engine === 'twins') draw.drive(c);
  drawEngine(c, engine, tier, mark);
  if (engine === 'twins') return;
  for (const y of magpieBells.y) mount(c, y);
  if (!engines[engine].one) return magpieBells.y.forEach((y) => chamber(c, y));
  // One chamber for the one bell, with an arm to each coupling, and the flask it is fed from: a pair of them for the bonfire.
  turn(c, 0, 0, [[20.5, 6], [23, 8.4], [27, 9], [32, 9], [36, 6.4], [38.5, 3]], silver, { seg: 24, coat: (_s, i) => (i % 4 === 1 ? steel : silver) });
  for (const s of [24.5, 28.5, 32]) turn(c, 0, 0, [[s - 0.6, 8.8], [s - 0.6, 9.8], [s + 0.6, 9.8], [s + 0.6, 8.8]], c.paint, { seg: 24 });
  for (const side of sides) {
    tube(c, point(30, side * 8.6, 0), point(40.5, side * 13.4, 0), 1.5, white, { seg: 8 });
    tube(c, point(23, side * 7.6, 0), point(40.5, side * 12.6, 2.6), 0.9, white, { seg: 6 });
  }
  for (const y of engine === 'bonfire' ? [-3.4, 3.4] : [0]) {
    drum(c, 23, 33, y, 12.4, 2.5, white, { seg: 16, head: 1.5 });
    tube(c, point(25, y, 10.4), point(25, y * 0.8, 8), 0.8, engine === 'bonfire' ? 0xc79bff : amber, { glow: 0.8, seg: 6 });
  }
}));
/** The way fore and aft, which the engineer walks. */
export const passageMesh = () => made((c) => drawPassage(c));

const add: Record<WorkId, (c: Ctx) => void> = {
  collar(c) {
    const { s, y, r } = coupling;
    turn(c, y, 0, [[s - 2.2, r - 0.3], [s - 2.2, r + 1.5], [s + 2.2, r + 1.5], [s + 2.2, r - 0.3]], amber, { seg: 24 });
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + 0.3;
      c.b.box(at(s), y + (r + 1.7) * Math.cos(a), (r + 1.7) * Math.sin(a), 2.6, 1.2, 1.2, slate);
    }
  },
  jigs(c) {
    // The bench stands against the starboard wall of the stern, and these beside it.
    slab(c, 58, 65, -21.5, 5, -0.4, 1, white, { round: 0.3, bevel: 0.2 });
    for (const s of [59, 64]) c.b.box(at(s), -21.5, -2, 0.8, 4, 3, steel);
    for (const s of [59.5, 61.5, 63.5]) {
      c.b.box(at(s), -21.5, 2, 1.2, 3, 1.8, amber);
      c.b.box(at(s), -23, 4, 0.5, 0.5, 4, silver);
    }
  },
  crawler(c) {
    drawCrawler(c);
  },
  trolley(c) {
    const own = { ...c, b: new HullBuilder() };
    drawArmPart(own, 'carriage');
    c.b.graft(own.b, shift(at(118), -9.2, 15.4));
    c.b.box(at(118), -9.2, armRail.z + 3.4, 5, 5, 0.6, amber);
  },
  loop(c) {
    for (const side of sides) {
      tube(c, point(182, side * 9.4, -7.4), point(207, side * 9.4, -7.4), 0.7, amber, { seg: 7 });
      tube(c, point(207, side * 9.4, -7.4), point(207, side * 9.4, -2.4), 0.7, amber, { seg: 7 });
    }
    tube(c, point(182, -9.4, -7.4), point(182, 9.4, -7.4), 0.7, amber, { seg: 7 });
    tube(c, point(207, -9.4, -2.4), point(207, 9.4, -2.4), 0.7, amber, { seg: 7 });
  },
  store(c) {
    for (const side of sides) for (const s of [25, 29, 33]) slab(c, s, s + 3.4, side * 24, 3, 1, 6, shade(slate, -0.3), { round: 0.4, bevel: 0.3 });
    for (const side of sides) c.b.box(at(30.7), side * 24, 6.2, 11, 1, 0.5, amber, 0.6);
  },
  mounts(c) {
    for (const y of [-4.6, 0, 4.6]) drum(c, 169.7, 173.3, y, 24, 1.6, white, { seg: 12, head: 0.5 });
    c.b.box(at(171.5), 0, 22.3, 2, 12, 0.5, amber);
  },
};
export const workMesh = (id: WorkId) => made(add[id]);

function shift(x: number, y: number, z: number) {
  return new Matrix4().makeTranslation(x, y, z);
}
/** The crawler about its own middle: a plated back, a lamp forward and three legs a side. */
export function drawCrawler(c: Ctx) {
  slab(c, 117.4, 122.6, 0, 3.2, 1.1, 2.7, white, { round: 0.6, bevel: 0.6 });
  slab(c, 118.2, 121.2, 0, 3.4, 1.6, 2.1, c.paint, { round: 0.2, bevel: 0 });
  c.b.box(2.7, 0, 1.9, 0.4, 1.6, 0.6, lamp, 2.2);
  tube(c, [-1.4, 0, 2.6], [-1.8, 0, 4.2], 0.14, silver, { seg: 4 });
  for (const side of sides)
    for (const x of [-1.9, 0, 1.9]) {
      const knee: Vec3 = [x * 1.25, side * 3, 2.9], foot: Vec3 = [x * 1.5, side * 3.9, 0.1];
      tube(c, [x, side * 1.4, 1.8], knee, 0.3, silver, { seg: 5 });
      tube(c, knee, foot, 0.24, steel, { seg: 5 });
      c.b.box(foot[0], foot[1], 0.15, 0.9, 0.9, 0.3, slate);
    }
}

/** Where the crawler works on her, a place for each day: hull units, and which way it looks. */
export const crawlerSpots: { at: Vec3; way: number }[] = [
  { at: point(51, 11.6, 9), way: 0.4 },
  { at: point(23, 7.5, 9), way: 1.9 },
  { at: point(188.5, 1.5, 13.1), way: 2.7 },
  { at: point(24, -8.5, 9), way: -0.6 },
  { at: point(50, -10.2, 9), way: 3.5 },
];
/** The crawler out on her hull, for her own model. */
export function crawlerAt(day: number, paint: number) {
  const whole = { ...quality('flight'), b: new HullBuilder(), paint, racks: 0 }, own = { ...whole, b: new HullBuilder() };
  const { at: [x, y, z], way } = crawlerSpots[((Math.floor(day) % crawlerSpots.length) + crawlerSpots.length) % crawlerSpots.length];
  drawCrawler(own);
  whole.b.graft(own.b, shift(x, y, z).multiply(new Matrix4().makeRotationZ(way)));
  return whole.b.geometry();
}

/** Places the desk points at. `side` is the side of her that is looked at: 1 is port. */
export type EnginePlace = System['id'] | Work['at'] | 'coupling';
export function engineSpot(place: EnginePlace, side = -1): Vec3 {
  if (place === 'drive') return point(28, side * 15, 5);
  if (place === 'reactor') return point(51, 0, 7);
  if (place === 'radiators') return onRadiator(side, 0.62, 40, 1);
  if (place === 'pumps') return point(169.4, side * 11, 4.4);
  if (place === 'arm') return point(112, armRail.outer, 17);
  if (place === 'air') return point(193, side * 7, -4);
  if (place === 'bench') return point(50, -21.5, 1);
  if (place === 'mast') return point(171.5, 0, 25);
  if (place === 'hull') return point(40, 0, 11);
  return point(coupling.s, coupling.y, 6);
}

const { z: aisle } = magpiePassage;
/** The engineer's rounds, from the cabin aft and back: where they walk, and how long they stop at each place, in seconds. */
export const walk: { at: Vec3; stop?: number; near?: SystemId }[] = [
  { at: point(196, 0, 1), stop: 3, near: 'air' },
  { at: point(178, 0, aisle) },
  { at: point(169, 0, aisle), stop: 2, near: 'pumps' },
  { at: point(112, 0, aisle), stop: 2, near: 'arm' },
  { at: point(66, 0, aisle), stop: 2, near: 'pumps' },
  { at: point(57, 7, -1) },
  { at: point(51, 8, -1), stop: 3, near: 'reactor' },
  { at: point(42, 8, 1), stop: 3, near: 'drive' },
  { at: point(32, 9, 6), stop: 2, near: 'radiators' },
  { at: point(36, -9, 6), stop: 2, near: 'radiators' },
  { at: point(42, -8, 1), stop: 3, near: 'drive' },
  { at: point(51, -8, -1) },
  { at: point(60, -4, -1) },
  { at: point(66, 0, aisle) },
  { at: point(178, 0, aisle) },
];
