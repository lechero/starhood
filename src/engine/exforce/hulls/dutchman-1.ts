import type { Vec3 } from '../../../lib/astro/kepler';
import type { Halo, ShipModel } from '../model';
import { HullBuilder, U, at, ball, both, finish, hoop, spot, tube } from '../parts';
import {
  block,
  bottle,
  cylinder,
  dockAt,
  dockingBay,
  hangarBays,
  drums,
  enginePod,
  garland,
  head,
  mark,
  paints,
  panel,
  seat,
  spine,
  spun,
  strut,
  thuraninClamp,
  turnTo,
} from '../kit-thuranin';

// The Flying Dutchman as the pirates took her: a Thuranin star carrier of
// 3,000 m. A sealed head and three drums, an open spine with fifteen docking
// bays in five rings of three, and six drives round a small stern block.
const { pale, bone, slate, steel, frame, under, pit, sage, rust, red, hot, lamp, cold } = paints;
const tau = 2 * Math.PI,
  up = Math.PI / 2;

// All sizes are those of the Thuranin parts, at 2.4 m to the unit, so that the
// later Dutchmen wear the same head. On a hull of 3,000 m that makes k 0.8.
const metres = 3000,
  k = 2400 / metres;
const fore = 192 * k,
  // The stern is drawn about its own stations, of which 1000 is the end.
  back = 1000 - 1000 * k,
  aft = back + 852 * k;
// Five rings of three bays. The rings stand a sixth of a turn apart by turns, so
// that the ships of one ring lie in the gaps of the next. A bay and the one two
// rings on share a line, and between them is room for a battleship and a bit.
const rings = [272, 398, 524, 650, 776];
const berths = rings.flatMap((s, i) =>
  [0, 1, 2].map((j) => ({ s, angle: up + (i % 2 ? Math.PI : 0) + (j * tau) / 3, n: i * 3 + j + 1 })),
);
const bays = berths.map(({ s, angle, n }) =>
  dockAt(`bay-${n}`, `Bay ${n}`, metres, s, angle, { fore: 350, aft: 350, lean: tau / 12 }),
);
// A Kristang war fleet on her way to a fight, the big ones amidships.
const guests = [
  'frigate', 'transport', 'light-cruiser',
  'battlecruiser', 'destroyer', 'heavy-cruiser',
  'battleship', 'light-cruiser', 'glory',
  'heavy-cruiser', 'battlecruiser', 'transport',
  'destroyer', 'frigate', 'glory',
];

function stern(b: HullBuilder) {
  // The lattice ends in a cone of struts.
  spun(b, [[852, 6], [866, 21], [880, 27.4], [884, 28.6, frame], [886, 27]], under, { n: 40 });
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    strut(b, [846, 14 * Math.cos(a), 14 * Math.sin(a)], [881, 28.4 * Math.cos(a), 28.4 * Math.sin(a)], 1.5, i % 2 ? slate : bone, 6);
  }
  // The block: a dark barrel under two rows of plates.
  spun(b, [[886, 27], [889, 28], [934, 28], [938, 26, frame], [941, 22], [957, 19.6], [960, 15, slate], [972, 12.6], [974, 9, pit], [968, 8]], under, { n: 36 });
  spun(b, [[968.5, 8], [968, 5.4]], red, { n: 24, glow: 1.2 });
  spun(b, [[968.2, 5.4], [971, 4.4], [972, 0]], frame, { n: 16 });
  const skin = cylinder(28);
  for (const [s0, s1, shift] of [[887, 909, 0], [913, 934, 0.5]])
    for (let i = 0; i < 12; i++) {
      const a = ((i + shift) * tau) / 12;
      panel(b, skin, s0, s1, a + 0.025, a + tau / 12 - 0.025, [pale, bone, slate][Math.round(Math.abs(Math.sin(a + tau / 24)) * 5 + shift * 2) % 3], { lift: 1.2, ns: 1, na: 4 });
    }
  garland(b, skin, 911, 60, 1, 1.1, lamp, { skip: 5, h: 0.4 });
  for (let i = 0; i < 16; i++) turnTo(b, (i * tau) / 16, (b) => block(b, 943, 955, 0, 3, 18, 23.6, i % 2 ? steel : slate, { bevel: 0 }));
  garland(b, cylinder(14.2), 966, 18, 6, 1.6, red, { glow: 1.1, h: 0.3 });

  // Six reactors in open slots round the block. She can throw them clear.
  for (let i = 0; i < 6; i++)
    turnTo(b, ((i + 0.5) * tau) / 6, (b) => {
      bottle(b, 882, 938, 0, 35, 6, bone, { n: 14, bands: 2, band: steel });
      for (const s of [890, 928]) both((side) => strut(b, [s, side * 7.4, 26], [s, side * 6, 37], 1.2, slate, 5));
      spun(b, [[936, 4.6], [941, 4.6], [941, 3.4], [939, 3.2]], frame, { n: 16, z: 35 });
      spun(b, [[939.4, 3.2], [939.6, 0]], red, { n: 12, z: 35, glow: 1.2 });
      for (const s of [896, 922]) mark(b, cylinder(6.6, 0, 35), s, up, 2.4, 1.2, red, 1.4, 0.3);
      tube(b, [[880, 3, 29], [872, 3.4, 26], [862, 3, 17]], 0.9, sage, { n: 5 });
    });

  // Six pods on blades, tied together by the ring of the jump drive.
  const halos: Halo[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6,
      y = 48 * Math.cos(a),
      z = 48 * Math.sin(a);
    const halo = enginePod(b, 868, 1000, y, z, 14.4);
    if (halo[0] >= -0.01) halos.push([Math.max(0, halo[0]), halo[1], halo[2], halo[3]]);
    turnTo(b, a, (b) => {
      // The pylon is a box with a raked front edge.
      const loop = (z0: number, s0: number, s1: number, w: number): Vec3[] => (
        [[s0, 0], [s0 + 6, w], [s1 - 3, w], [s1, 0], [s1 - 3, -w], [s0 + 6, -w]] as const
      ).map(([s, v]) => spot([s, v, z0]));
      b.skin([loop(26, 889, 941, 4.4), loop(30, 893, 938, 3.6), loop(36, 896, 936, 3.4)], slate, slate);
      both((side) => {
        strut(b, [900, side * 4.1, 27], [900, side * 4.1, 35.6], 0.7, sage, 5);
        strut(b, [906, side * 4.1, 27], [906, side * 4.1, 35.6], 0.7, rust, 5);
      });
    });
  }
  hoop(b, 918, 0, 0, 47, 2.6, frame, { steps: 36, n: 5 });
  for (let i = 0; i < 48; i++) {
    if (i % 8 === 0 || i % 8 === 7 || i % 8 === 1) continue;
    const a = (i * tau) / 48;
    turnTo(b, a, (b) => block(b, 914.6, 921.4, 0, 3.6, 43.6, 50.6, i % 2 ? bone : slate, { bevel: 0 }));
    mark(b, cylinder(50.7), 918, a, 1.6, 0.9, cold, 1.6);
  }

  // Two masers on the stern block look back over the wake.
  both((side) => {
    const y = side * 9;
    ball(b, 962, y, 21, 4, bone, { n: 16 });
    spun(b, [[962, 2], [974, 2], [974.5, 2.8], [977, 2.8], [977.5, 1.8], [986, 1.6], [986.2, 1.1, pit], [984, 0]], steel, { n: 12, y, z: 21 });
    spun(b, [[985.6, 1], [985.4, 0]], hot, { n: 10, y, z: 21, glow: 2 });
  });
  return halos;
}

// Cargo pods hang round the root of the spine and can be thrown off.
function pods(b: HullBuilder) {
  for (let i = 0; i < 12; i++)
    turnTo(b, ((i + 0.5) * tau) / 12, (b) => {
      bottle(b, 3, 27, 0, 21.4, 4.4, [bone, slate, sage][i % 3 === 1 ? 1 : i % 2 ? 0 : 2], { n: 10, bands: 1 });
      strut(b, [15, 0, 14], [15, 0, 19], 1.4, steel, 5);
    });
}

function geometry() {
  const b = new HullBuilder();
  const muzzles = head(b, { k, figures: '7051936' });
  drums(b, { k });
  seat(b, pods, { s: fore, k });
  spine(b, fore - 1, aft + 3, { k, nodes: rings });
  for (const { s, angle, n } of berths) dockingBay(b, s, angle, { k, figure: String(n) });
  seat(b, (b) => void stern(b), { s: back, k });
  return finish(b, muzzles);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.9, plates: [2.8, 1.3], gloss: 0.9, sheen: 0x5f8f98 },
  glow: red,
  drives: [
    [48 * k * U, 0, 14.4 * 1.5 * k * U, -200],
    [24 * k * U, 41.57 * k * U, 14.4 * 1.5 * k * U, -200],
    [24 * k * U, -41.57 * k * U, 14.4 * 1.5 * k * U, -200],
  ],
  close: [
    { label: 'Hangar', pose: [153, 11, 0, 2.55, 1.2, 74] },
    { label: 'Docking bay', pose: [at(524), 0, 12, 0.7, 0.95, 90] },
  ],
  guns: { name: 'Forward masers', bolt: 'pulse', color: 0xff5a3c },
  bays: [...bays, ...hangarBays(metres)],
  docked: { 'hangar-port': 'dragon', 'hangar-starboard': 'thuranin-falcon' },
  clamp: thuraninClamp(metres),
  states: [
    {
      id: 'docked',
      label: 'Ships docked',
      docked: Object.fromEntries(guests.map((guest, i) => [bays[i].id, `kristang-${guest}`])),
      shot: { label: 'Docked ships', pose: [16, 0, 0, 2.5, 1.1, 330] },
    },
  ],
};
