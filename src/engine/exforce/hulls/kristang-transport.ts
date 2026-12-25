import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { type Bay, gauge } from '../docking';
import { at, both, finish, type HullBuilder, spot, tube, U, type P2 } from '../parts';
import {
  airlock,
  all,
  bare,
  beast,
  brand,
  bulkhead,
  cabins,
  clad,
  claw,
  cover,
  dock,
  eye,
  faceOf,
  fire,
  furnace,
  gate,
  ground,
  guts,
  hide,
  hold,
  housing,
  hull,
  iron,
  lid,
  moss,
  olive,
  pipe,
  round,
  rust,
  scale,
  scute,
  skull,
  slits,
  soot,
  spitter,
  steel,
  stinger,
  thorn,
  vent,
  worn,
  yard,
} from '../kit-kristang';

// The Kristang troop transport, the class of the Yu Qishan and the Dagger. A
// long armored barn. Thick ribs arch over the roof, and between them stand four
// dropship doors a side, each wide enough for a Dragon to leave nose first. A
// carrier takes her by the roof, so nothing there stands above the collar.
const metres = 320;

// Marks: 1 roof edge, 2 eave, 3 foot of the wall, 4 keel edge, 5 keel.
const body = beast([
  [8, 30, 42, 26, 82, -2, 82, -46, 56, -61, -63],
  [30, 50, 56, 44, 108, 18, 108, -56, 76, -76, -78],
  [120, 76, 62, 70, 130, 42, 130, -62, 92, -86, -88],
  [240, 86, 62, 80, 136, 50, 136, -64, 96, -90, -92],
  [750, 86, 62, 80, 136, 50, 136, -64, 96, -90, -92],
  [850, 78, 60, 72, 126, 44, 126, -56, 88, -80, -82],
  [930, 62, 50, 56, 104, 32, 104, -42, 72, -60, -62],
]);
const wall = 136,
  doors = [314, 436, 558, 680],
  span = 40, // half the width of a door
  sill = -58,
  head = -2,
  ribs = [253, 375, 497, 619, 741];
const box = (b: HullBuilder, s: number, y: number, z: number, l: number, w: number, h: number, paint: number, glow = 0) =>
  b.box(at(s), y * U, z * U, l * U, w * U, h * U, paint, glow);

// One dropship berth, open to the side: a hall with a launch rail in its floor.
const back = 7;
function berth(b: HullBuilder, side: number, s: number, n: number) {
  hold(b, [back, wall], s, span, [sill, head], { side, seed: 11 + n, deep: 1, mark: 0.51 });
  for (const d of [-9, 9]) box(b, s + d, side * 74, sill + 1.2, 1.6, 118, 1.6, worn);
  for (let i = 0; i < 6; i++) box(b, s, side * (24 + i * 20), sill + 1.2, 3, 10, 0.8, i % 3 ? 0xffd9a0 : fire, 1.5);
}
// A part of the flat wall, with u running aft and v down.
const flank = (b: HullBuilder, side: number, s0: number, s1: number, z0: number, z1: number) =>
  faceOf(b, [s0, s1].map((s) => [spot([s, side * wall, z1]), spot([s, side * wall, z0])]), [0, side, 0]);

function build(open: number[]) {
  const b = yard(metres);
  const muzzles: Vec3[] = [];
  // The wall is left open along the berths and made good between the doors.
  hull(b, body, hide, { band: [0, 2], step: 60 });
  hull(b, body, hide, { band: [3, 5], step: 60 });
  hull(b, body, hide, { band: [2, 3], to: 240, step: 40 });
  hull(b, body, hide, { band: [2, 3], from: 750, step: 40 });
  both((side) => {
    const flat = (s0: number, s1: number, z0: number, z1: number) =>
      b.quad([at(s0), side * wall * U, z0 * U], [at(s1), side * wall * U, z0 * U], [at(s1), side * wall * U, z1 * U], [at(s0), side * wall * U, z1 * U], hide);
    flat(240, 750, head, 50);
    flat(240, 750, -64, sill);
    let from = 240;
    for (const s of [...doors, 750 + span]) {
      flat(from, s - span, sill, head);
      from = s + span;
    }
  });
  lid(b, body, 8, soot);
  lid(b, body, 930, soot);

  both((side) => {
    const q = (a: number, c: number): P2 => [side * a, side * c];
    doors.forEach((s, i) => {
      if (open.includes(i)) berth(b, side, s, i);
      else {
        const f = flank(b, side, s - span, s + span, sill, head);
        gate(b, f, all(f, 0.6), i % 3 ? moss : olive, 6);
      }
      // The frame, the rolled shutter above it and three decks of barracks.
      housing(b, [[s - span - 5, 9, 8, side * (wall + 2), head + 4], [s + span + 5, 9, 8, side * (wall + 2), head + 4]], open.includes(i) ? olive : iron, { cut: 2 });
      housing(b, [[s - span - 5, 9, 6, side * (wall + 2), sill - 3], [s + span + 5, 9, 6, side * (wall + 2), sill - 3]], iron, { cut: 2 });
      for (const e of [-1, 1]) {
        box(b, s + e * (span + 3), side * (wall + 2), (sill + head) / 2, 6, 9, head - sill, iron);
        box(b, s + e * (span + 3), side * (wall + 6.8), head - 8, 3, 1.2, 9, open.includes(i) ? eye : rust, open.includes(i) ? 1.5 : 0.4);
      }
      const decks = flank(b, side, s - 44, s + 44, 8, 49);
      clad(b, decks, hide, { grain: 0.7, busy: 0.6, seed: 31 + i });
      cabins(b, decks, all(decks, 1), 3, { seed: i, lit: 0.8 });
      scute(b, body, s - 44, s + 46, q(1.06, 1.94), [scale, moss, scale, side > 0 ? rust : moss][i], { rise: [3, 10], spike: 8, thick: 4 });
      scute(b, body, s - 44, s + 46, q(0.12, 0.94), [moss, scale, side > 0 ? bare : scale, scale][i], { rise: [3, 10], spike: 8, thick: 4 });
      scute(b, body, s - 44, s + 46, q(3.1, 3.92), scale, { rise: [2, 5], thick: 3, rows: 1 });
    });
    // Every rib ends in a claw at the foot of the wall.
    for (const s of ribs) {
      claw(b, [[s, side * 146, -34], [s - 2, side * 152, -72], [s - 8, side * 136, -104], [s - 20, side * 112, -122]], [[30, 26], [28, 28], [18, 20], [3, 4]], iron, { up: [1, 0, 0], bands: 3, trim: hide });
      thorn(b, [s - 12, side * 142, 60], [s + 14, side * 142, 60], [s + 52, side * 178, 88], 12, iron, { bend: 6 });
    }

    // ---- The nose: shut, blunt and thick. Two slabs meet on the centreline.
    scute(b, body, 118, 12, q(0.04, 1.96), moss, { rise: [4, 9], spike: -4, thick: 6, band: 5, lead: 0 });
    scute(b, body, 126, 14, q(2.05, 2.95), scale, { rise: [4, 9], spike: -4, thick: 6, band: 5, lead: 0 });
    scute(b, body, 118, 14, q(3.05, 4.95), scale, { rise: [3, 7], spike: -4, thick: 5, band: 5, lead: 0 });
    scute(b, body, 128, 238, q(1.05, 1.96), scale, { rise: [3, 12], spike: 10, thick: 4 });
    scute(b, body, 128, 238, q(2.05, 2.95), side > 0 ? scale : bare, { rise: [3, 8], spike: 10, thick: 4 });
    slits(b, body, 146, 226, side * 2.4, 3);
    brand(b, body, 74, side * 2.5, 9);
    airlock(b, 100, side * 138, -30, [side, 0]);
    // The face, with teeth over a barred gate.
    for (let i = 0; i < 3; i++) housing(b, [[9, 12, 66, side * (15 + i * 23), -19], [0, 7, 52, side * (15 + i * 23), -21]], i % 2 ? steel : scale);
    box(b, 6, side * 48, 14, 5, 44, 4, eye, 1.4);
    claw(b, [[96, side * 104, -66], [56, side * 96, -84], [22, side * 82, -92], [4, side * 66, -92]], [[26, 26], [26, 28], [18, 20], [5, 6]], iron, { bands: 3, trim: hide });

    // ---- The stern: two round furnaces under a stub wing.
    furnace(b, 1000, side * 72, -8, round(62), 82, { bars: 3 });
    scute(b, body, 762, 862, q(1.04, 1.96), scale, { rise: [3, 14], spike: 24, thick: 4 });
    scute(b, body, 842, 928, q(1.04, 1.96), moss, { rise: [3, 14], spike: 24, thick: 4 });
    scute(b, body, 762, 862, q(0.1, 0.94), moss, { rise: [3, 12], spike: 16, thick: 4 });
    scute(b, body, 842, 928, q(0.1, 0.94), scale, { rise: [3, 12], spike: 24, thick: 4 });
    vent(b, body, 768, 838, side * 2.2, side * 2.55, 6);
    guts(b, body, 848, 926, side * 2.1, side * 2.9, 9 + side);
    pipe(b, body, 762, 928, side * 2.72, 4, rust);
    pipe(b, body, 762, 928, side * 2.84, 3, steel);
    const rib = (y: number, lead: number, trail: number, z: number, thick: number): Vec3[] =>
      [
        [lead, 0],
        [lead + (trail - lead) * 0.4, thick],
        [trail, 0],
        [lead + (trail - lead) * 0.4, -thick],
      ].map(([s, u]) => [at(s), side * y * U, (z + u) * U]);
    b.loft([rib(100, 780, 920, 20, 13), rib(170, 838, 936, 8, 9), rib(200, 880, 950, 0, 4)], scale);
    b.loft([rib(128, 800, 860, 17, 14), rib(188, 860, 900, 5, 9)], moss);
    // Small plates on the wing, fore and aft of its spar, above and below.
    const wing = [rib(104, 784, 920, 20, 13), rib(168, 838, 936, 8, 9)];
    for (const [a, c, up] of [[0, 1, 1], [1, 2, 1], [0, 3, -1], [3, 2, -1]]) {
      const f = faceOf(b, [wing.map((r) => r[a]), wing.map((r) => r[c])], [0, 0, up]);
      clad(b, f, scale, { grain: 0.7, busy: 0.5, seed: 40 + a + c }, all(f, 0.3));
    }
    claw(b, [[968, side * 200, 0], [900, side * 202, 0], [838, side * 200, -2]], [[6, 8], [16, 18], [5, 6]], iron);
    // The belly: plates, two great doors for stores on each side, and a trench
    // along the keel with the pipes of the whole ship in it.
    for (const [s0, s1] of [[262, 420], [430, 588], [598, 742]]) scute(b, body, s0, s1, q(4.06, 4.78), scale, { rise: [2, 4], thick: 2.4, rows: 1 });
    cover(b, body, 122, 256, side * 4.06, side * 4.78, hide, { seed: 2 });
    cover(b, body, 748, 926, side * 3.06, side * 4.94, hide, { seed: 3 });
    guts(b, body, 130, 744, side * 4.82, side * 4.99, 61, { tall: 1.8, grain: 6 });
    for (const [s0, s1] of [[296, 392], [612, 708]]) {
      const f = ground(b, body, s0, s1, side * 4.14, side * 4.7, { over: true });
      gate(b, f, all(f, 1.2), moss, 5);
    }
    stinger(b, body, 772, side * 1);
    stinger(b, body, 100, side * 3.5);
    stinger(b, body, 510, side * 4.4);
    stinger(b, body, 240, side * 4.4);
    muzzles.push(...skull(b, 196, side * 44, 88, 23, { reach: 2.4 }));
    spitter(b, 948, side * 24, 34, 11, 26);
  });
  for (const s of ribs) {
    scute(b, body, s - 17, s + 17, [-3.3, 3.3], scale, { rise: [15, 15], thick: 15, edge: iron, rows: 1, band: 3 });
    scute(b, body, s - 9, s + 9, [-2.3, 2.3], moss, { rise: [20, 20], thick: 5, rows: 1, band: 2 });
  }
  // The roof ridge with its mast, the collar amidships and the tail lamps.
  for (const [s0, s1] of [[272, 356], [394, 440], [554, 600], [638, 722]]) housing(b, [[s0, 14, 16, 0, 92], [s1, 14, 16, 0, 92]], iron, { cut: 3 });
  dock(b, 497, 108, gauge(metres));
  thorn(b, [764, 0, 96], [812, 0, 94], [876, 0, 122], 11, iron, { bend: 6 });
  both((side) => tube(b, [[700, side * 10, 98], [716, side * 14, 116], [752, side * 18, 128]], [1.5, 0.4], steel, { n: 5 }));
  bulkhead(b, 930.5, [-64, 64, -54, 46], -1, { seed: 7 });
  box(b, 931, 0, 6, 2, 26, 60, iron);
  for (const z of [-14, 6, 26]) box(b, 932.4, 0, z, 1.4, 14, 4, 0xff4a2a, 1.4);
  return finish(b, muzzles);
}

// A Dragon stands in each open berth with her nose to the door.
const pads = (open: number[]): Bay[] =>
  open.flatMap((i) =>
    [1, -1].map((side): Bay => {
      const [x, z] = [at(doors[i]), (sill + 1.1) * U],
        name = `berth ${i + 1}`;
      return {
        kind: 'pad',
        id: `${side > 0 ? 'port' : 'starboard'}-${i + 1}`,
        name: side > 0 ? `Port ${name}` : `Starboard ${name}`,
        at: [x, side * 73 * U, z],
        out: [0, 0, 1],
        ahead: [0, side, 0],
        room: { fore: 24, aft: 20.5, half: 11.2, clear: 0, height: 15.5 },
        lane: [
          [x + 60, side * 330, z + 24],
          [x, side * 190, z + 2],
          [x, side * 210 * U, z + 1.2],
        ],
      };
    }),
  );
const dragon = -39 * U;
export const model: ShipModel = {
  geometry: () => build([1, 2]),
  skin: { seams: 1, plates: [8, 4], gloss: 0.6, sheen: 0x6f8f5a },
  glow: 0xff3018,
  drives: [[72 * U, -8 * U, 42, -193]],
  close: [
    { label: 'Dropship doors', pose: [2, 50, -8, 3.6, 1.22, 175] },
    { label: 'Nose', pose: [166, 0, 0, 0.95, 1.15, 170] },
  ],
  guns: { name: 'Two maser turrets', bolt: 'pulse', color: 0xd4ff4e },
  bays: pads([1, 2]),
  states: [
    {
      id: 'landing',
      label: 'Dropships away',
      geometry: () => build([0, 1, 2, 3]),
      bays: pads([0, 1, 2, 3]),
      docked: { 'port-2': 'dragon', 'port-3': 'dragon', 'starboard-2': 'dragon', 'starboard-4': 'dragon' },
      cargo: [
        { ship: 'dragon', at: [at(doors[0]), 112, dragon], yaw: Math.PI / 2 },
        { ship: 'dragon', at: [at(doors[3]), 86, dragon], yaw: Math.PI / 2 },
        { ship: 'dragon', at: [at(doors[2]), -98, dragon], yaw: -Math.PI / 2 },
      ],
      people: [
        [at(doors[1] - 33), 124 * U, (sill + 1.1) * U],
        [at(doors[2] + 33), 116 * U, (sill + 1.1) * U],
      ],
      shot: { label: 'Berths', pose: [2, 56, -8, 3.65, 1.2, 230] },
    },
  ],
};
