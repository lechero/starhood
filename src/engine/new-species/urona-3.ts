import type { Vec3 } from '../../lib/astro/kepler';
import { random } from '../../lib/world/random';
import { sides } from '../hull-kit';
import {
  band,
  blister,
  body,
  collar,
  cream,
  crews,
  dock,
  fin,
  fracture,
  fresh,
  glaze,
  guests,
  hollow,
  lamp,
  limb,
  lump,
  numeral,
  old,
  patch,
  pen,
  ports,
  put,
  seam,
  seats,
  shade,
  swing,
  weld,
  type Pen,
} from './republic-kit';
import { spec } from './urona-3.data';

// Station Urona 3, 900 m: a quiet repair stop at the edge of Republic space.
// A great storage jar with everything hung on it: a trade pier ahead, three
// repair bays like open hands to port, to starboard and astern, and a sensor
// mast older than the rest and far too tall for it. Everything is in metres,
// measured from the middle of the jar: ahead, to port and up.
const hubOf = (p: Pen) => swing(p, [-450, 0, 0], 0);
/** A pen for a pot that stands upright, its mouth at height z. Shares of the
 * girth then run from the bow (0) by the side to the stern (1). */
const upright = (p: Pen, z: number, x = 0, y = 0) => swing(hubOf(p), [x, y, z], 0, 90);
const pot = (rows: [s: number, r: number][], nose: number, tail: number) =>
  body(
    rows.map(([s, r]) => [s, r, r, -r, 0]),
    { nose, tail, square: 2 },
  );
const TOP = 104;
const jar = pot([[0, 68], [40, 106], [74, 118], [125, 112], [175, 74], [196, 52]], 14, 10); // prettier-ignore

type Bay = {
  /** Degrees to port of the pier, height, and how far out the mouth lies. */
  turn: number;
  z: number;
  out: number;
  /** The room between the ribs. */
  room: [long: number, wide: number, tall: number];
  ribs: number;
  seed: string;
  /** Out of use: dark, with ribs broken and planks gone. */
  dead?: boolean;
};
// To port a bay for a destroyer. To starboard the one that takes Lowelana,
// 120 m by 30 by 24, and leaves 15 m to walk on every side of her. Astern the
// one that nobody has paid to mend.
const bays: Bay[] = [
  { turn: 76, z: -14, out: 452, room: [238, 78, 66], ribs: 8, seed: 'bay 1' },
  { turn: -102, z: 22, out: 440, room: [162, 62, 54], ribs: 6, seed: 'bay 2' },
  { turn: 180, z: -4, out: 450, room: [204, 72, 60], ribs: 7, seed: 'bay 3', dead: true },
];

/** An open cradle: a half shell of planks, ribs that rise from it like the
 * fingers of a hand, and a wall with an airlock at its inner end. */
function cradle(hub: Pen, { turn, z, out, room: [long, wide, tall], ribs, seed, dead }: Bay) {
  const p = swing(hub, [0, 0, z], turn),
    roll = random(seed),
    inner = out - long;
  // A place on the section, `a` degrees up from level and `off` outside the room.
  const at = (r: number, a: number, off: number): Vec3 => {
    const [c, s] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
    return [
      r,
      (wide / 2 + off) * Math.sign(c) * Math.abs(c) ** 0.75,
      (tall / 2 + off) * Math.sign(s) * Math.abs(s) ** 0.75,
    ];
  };
  // The planks. The mouth is rounded, so the shell ends like a spoon.
  const rows = 12,
    lengths = Math.round(long / 14);
  const loops = Array.from({ length: lengths + 1 }, (_, j) => {
    const open = 72 * Math.min(1, 0.45 + 0.24 * j),
      r = out - (j * long) / lengths;
    const edge = (off: number) =>
      Array.from({ length: rows + 1 }, (_, i) => put(p, at(r, -90 + open * ((2 * i) / rows - 1), off)));
    return [edge(6), edge(1)];
  });
  const planks = loops.map(() =>
    Array.from({ length: rows }, () => {
      const k = roll();
      return dead && k < 0.24 ? hollow : k < 0.4 ? old : k < 0.62 ? shade : cream;
    }),
  );
  p.b.shell(
    loops.map(([below, above]) => [...below, ...above.reverse()]),
    (j, i) => (i < rows ? planks[j][i] : i > rows && i <= 2 * rows ? seam : fresh),
  );
  for (const [below, above] of [loops[0], loops.at(-1)!]) p.b.patch([below, [...above].reverse()], fresh);

  const stations = Array.from({ length: ribs }, (_, i) => out - 14 - (i * (long - 24)) / (ribs - 1));
  stations.forEach((r, i) => {
    for (const side of sides) {
      // Three fingers of the dead bay were cut away for their metal.
      const reach = dead && (i * 3 + (side > 0 ? 1 : 0)) % 7 < 2 ? 12 : 58;
      const angles = Array.from({ length: 9 }, (_, k) => -90 + (k * (90 + reach)) / 8);
      const path = angles.map((a): Vec3 => {
        const [x, y, h] = at(r, a, 8);
        return [x, side * y, h];
      });
      limb(p, path, angles.map((_, k) => 5 - 0.32 * k), i % 3 === 1 ? shade : cream, { n: 7 }); // prettier-ignore
      const [x, y, h] = path.at(-1)!;
      if (!dead) limb(p, [[x, y - side * 1.5, h - 2], [x, y - side * 3.5, h - 3.4]], 1.7, lamp, { n: 6, glow: 1.2 }); // prettier-ignore
    }
  });
  for (const side of sides) {
    const rail = (a: number, off: number, from: number, to: number, r: number, paint: number, glow = 0) => {
      const [, y, h] = at(0, a, off);
      limb(p, [[from, side * y, h], [to, side * y, h]], r, paint, { n: 6, glow }); // prettier-ignore
    };
    rail(4, 8, dead && side > 0 ? out - long * 0.55 : stations[0] + 3, inner + 2, 2.6, dead ? old : fresh);
    if (dead) continue;
    // Floodlights along the edge of the floor, and a crane on the rail.
    for (let i = 0; i + 1 < ribs; i++) rail(-20, 0.4, stations[i] - 7, stations[i + 1] + 7, 0.9, lamp, 1.1);
    const [, y, h] = at(0, 4, 8),
      foot = out - long * (side > 0 ? 0.34 : 0.62);
    // It is taller over the larger bay, so that a destroyer fits under its hook.
    const up = h + 0.6 * (tall - 54);
    const crane = [[foot, y, h], [foot + 4, y - 3, up + 20], [foot + 12, y - 14, up + 30], [foot + 18, y - 24, up + 22], [foot + 19, y - 25, up + 14]]; // prettier-ignore
    limb(p, crane.map(([a, v, w]): Vec3 => [a, side * v, w]), [3.4, 2, 2.6, 1.3, 2], guests.junor, { n: 6 }); // prettier-ignore
  }

  // The wall, its airlock, and the arm that carries the bay.
  lump(p, [-inner - 7, 8 - inner], [0, wide * 0.8], [-tall * 0.47, tall * 0.36], shade, { nose: 6, tail: 7, square: 3.2 }); // prettier-ignore
  limb(p, [[inner + 4, 0, 0], [inner + 9, 0, 0], [inner + 11, 0, 0]], [8.6, 8.2, 7], fresh, { n: 20 }); // prettier-ignore
  limb(p, [[inner + 9, 0, 0], [inner + 11.4, 0, 0]], 5.6, dead ? hollow : lamp, { n: 16, glow: dead ? 0 : 0.7 }); // prettier-ignore
  const arm = body([[2 - inner, 15, 15, -15, 0], [-92, 20, 20, -20, 0]], { square: 2.2 }); // prettier-ignore
  glaze(p, arm, { seed, strakes: 6, pitch: 15, wear: 0.2 });
  for (const side of sides)
    ports(p, arm, side, [[12 - inner, 0.56], [-122, 0.56]], Math.round((inner - 130) / 6), { size: 2.2, lit: (i) => !dead || i % 5 === 0 }); // prettier-ignore
  return p;
}

export function geometry() {
  const p = pen(900, 5),
    hub = hubOf(p),
    roll = random('urona');

  // The jar, with the decks of the station round it.
  const up = upright(p, TOP);
  const tints = [old, shade, fresh, guests.malto, old, guests.kinran];
  glaze(up, jar, {
    seed: 'urona 3',
    strakes: 17,
    pitch: 11,
    dip: 0,
    wear: 0.16,
    paint: (s) => (s > 134 && roll() < 0.8 ? shade : undefined),
  });
  band(up, jar, 17, 21, guests.kinran, 1.2);
  for (const side of sides) {
    // The promenade has the large round viewports. The other decks have ports.
    const ring = (z: number, n: number, o: Parameters<typeof ports>[5]) =>
      ports(up, jar, side, [[TOP - z, 0.01], [TOP - z, 0.99]], n, o); // prettier-ignore
    ring(58, 24, { size: 7.5, belt: 11, lit: (i) => i % 8 !== 5 });
    for (const [i, z] of [44, 39, 6, 1, -30, -35].entries())
      ring(z, 62, { size: 2.4, lit: (k) => (k * (5 + i) + 3 * i) % 17 > 4 });
    // Patches in whatever glaze a trader had to sell.
    for (let i = 0; i < 6; i++) {
      const [s, t] = [64 + 12 * i + 5 * roll(), 0.08 + 0.8 * roll()];
      patch(up, jar, side, [s, s + 7 + 6 * roll()], [t, t + 0.05 + 0.04 * roll()], tints[i % tints.length]);
    }
  }
  fracture(up, jar, -1, [[22, 0.34], [58, 0.3], [92, 0.36], [128, 0.31]], { seed: 'an old knock', mended: true }); // prettier-ignore

  // The root under it holds the reactors, with four vanes to cool them.
  const down = upright(p, -84);
  const root = pot([[0, 46], [60, 37], [108, 24], [136, 13]], 0, 22); // prettier-ignore
  glaze(down, root, { seed: 'root', strakes: 7, pitch: 14, dip: 1, wear: 0.2 });
  band(down, root, 74, 78, guests.kinran, 1.2);
  for (const turn of [45, 135, 225, 315])
    fin(swing(hub, [0, 0, 0], turn), { s: -44, long: 56, wide: 4, z: [-100, -208], sweep: 20, paint: old });
  // Three smaller pots for stores, water and guests, none like the others.
  for (const [turn, r, top, deep] of [
    [128, 25, 44, 92],
    [-140, 21, 60, 78],
    [-46, 28, 26, 74],
  ]) {
    const a = (turn * Math.PI) / 180,
      q = upright(p, top, 118 * Math.cos(a), 118 * Math.sin(a));
    const form = pot([[0, r * 0.72], [deep * 0.4, r], [deep, r * 0.6]], 9, 12); // prettier-ignore
    glaze(q, form, { seed: `pot ${turn}`, strakes: 5, pitch: 13, dip: 0, wear: 0.24 });
    for (const side of sides) ports(q, form, side, [[deep * 0.42, 0.03], [deep * 0.42, 0.97]], 14, { size: 2.4 }); // prettier-ignore
  }

  // The hangar, with two civilian shuttles on the shelf outside its door.
  const bay = swing(hub, [0, 0, -2], -54);
  const shed = lump(bay, [-40, 40], [112, 56], [-22, 24], cream, { nose: 14, tail: 14, square: 4 });
  dock(bay, shed, 1, [0, 0.5], [50, 22], { deep: 5, rim: 3.4 });
  lump(bay, [-36, 36], [146, 28], [-20, -15], shade, { nose: 10, tail: 10, square: 4 });
  for (const [x, y, paint] of [
    [17, 150, crews.duii],
    [-14, 148, crews.oan],
  ]) {
    limb(bay, [[x + 10, y, -11], [x + 7, y, -11], [x, y, -10.6], [x - 7, y, -11], [x - 10, y, -11.4]], [0.6, 2.2, 3, 2.9, 1.6], fresh); // prettier-ignore
    fin(bay, { s: 7 - x, y, long: 6, wide: 1.2, z: [-9, -4], sweep: 3, paint });
  }

  // The trade pier: berths on both sides, stores on its back, lights that no
  // two traders agree on, and a lookout at the end.
  const pier = body([[-450, 14, 5, -22, -9], [-424, 16, 8, -24, -8], [-90, 19, 12, -26, -7]], { nose: 24, square: 2.8 }); // prettier-ignore
  glaze(hub, pier, { seed: 'pier', strakes: 8, pitch: 12, wear: 0.2 });
  blister(hub, { s: [-438, -410], z: [2, 25], wide: 23, seed: 'lookout', panes: 11, brow: 1.4 });
  for (const side of sides) {
    for (const s of [-384, -318, -252, -186]) {
      const reach = side * (50 + 14 * roll());
      limb(hub, [[-s, side * 12, -8], [-s, side * 20, -8], [-s, reach, -8], [-s, reach + side * 1.5, -8], [-s, reach + side * 8, -8]], [5, 2.8, 2.8, 5.4, 5.4], shade, { n: 10 }); // prettier-ignore
      limb(hub, [[-s, reach + side * 7, -8], [-s, reach + side * 8.8, -8]], 3.6, lamp, { n: 10, glow: 0.8 }); // prettier-ignore
      collar(hub, pier, side, s + 33, 0.5, 5);
    }
    ports(hub, pier, side, [[-420, 0.7], [-130, 0.7]], 64, { size: 2.2, tint: weld, lit: (i) => (i * 7) % 10 < 6 }); // prettier-ignore
    ports(hub, pier, side, [[-420, 0.36], [-130, 0.36]], 58, { size: 2.2, lit: (i) => (i * 5) % 9 < 6 }); // prettier-ignore
    numeral(hub, pier, side, [-128, 0.5], 15, '3', seam);
    for (let s = -396; s < -130; s += 13) {
      // Gaps where something was sold, and room for the pad that traders rent.
      if (roll() < 0.3 || Math.abs(s + 330) < 16) continue;
      const [y, z] = [side * (6 + 1.4 * roll()), 12.5 + ((s + 424) * 4) / 330];
      limb(hub, [[-s - 5.6, y, z], [-s - 4, y, z], [-s + 4, y, z], [-s + 5.6, y, z]], [2.6, 4, 4, 2.6], tints[Math.floor(roll() * tints.length)], { n: 7 }); // prettier-ignore
    }
  }

  for (const one of bays) cradle(hub, one);
  // The gangway of the Lowelana bay, reaching in from its rail.
  const berth = swing(hub, [0, 0, bays[1].z], bays[1].turn);
  limb(berth, [[356, 38, 3], [356, 24, 1], [356, 21, 1], [356, 18.5, 1]], [2.6, 2.2, 3.6, 3.2], fresh, { n: 10 }); // prettier-ignore

  // The office of the station master looks down the pier. Behind it stands the
  // mast, from an older station, with its yards, a watch room and its stays.
  blister(hub, { s: [-62, -14], z: [98, 126], wide: 48, seed: 'office', panes: 13, arc: 1.5, brow: 2 });
  const [mx, tip] = [-16, 398];
  const mast = (rows: [z: number, r: number][], paint: number, n = 14) =>
    limb(hub, rows.map(([z]): Vec3 => [mx, 0, z]), rows.map(([, r]) => r), paint, { n }); // prettier-ignore
  mast([[92, 24], [104, 21], [118, 14], [180, 12], [230, 11], [380, 8.4], [390, 15], [tip - 2, 24.5], [tip - 0.6, 24.8], [tip, 23.4]], old, 20); // prettier-ignore
  for (const z of [146, 176, 206, 296, 326, 356]) mast([[z, 12], [z + 1, 14.4], [z + 5, 14.4], [z + 6, 12]], z === 326 ? guests.kinran : shade); // prettier-ignore
  mast(
    [
      [226, 12],
      [240, 25],
      [246, 26],
      [248, 24],
    ],
    shade,
    24,
  );
  blister(hub, { s: [-mx - 26, -mx + 26], z: [244, 270], wide: 52, seed: 'watch', panes: 17, arc: 2.2, fore: 0.5 });
  for (const [z, half] of [
    [310, 62],
    [346, 42],
  ]) {
    limb(hub, [[mx, -half, z], [mx, -half / 2, z + 1], [mx, 0, z + 1], [mx, half / 2, z + 1], [mx, half, z]], [1.6, 2.6, 3.4, 2.6, 1.6], old); // prettier-ignore
    for (const side of sides) {
      const y = side * half;
      limb(
        hub,
        [
          [mx - 1, y, z],
          [mx + 1, y, z],
          [mx + 5, y, z],
          [mx + 9, y, z],
        ],
        [2, 3, 9, 12],
        shade,
        { n: 16 },
      );
      limb(
        hub,
        [
          [mx + 9, y, z],
          [mx + 15, y, z],
        ],
        [1.2, 0.8],
        lamp,
        { n: 6, glow: 1 },
      );
    }
  }
  for (const turn of [58, 180, 302]) {
    const a = (turn * Math.PI) / 180;
    limb(hub, [[mx + 9 * Math.cos(a), 9 * Math.sin(a), 292], [98 * Math.cos(a), 98 * Math.sin(a), 70]], 1.5, seam, { n: 5 }); // prettier-ignore
  }
  // The guns stand level on small sills, and the launchers in the lid.
  const beds = sides.flatMap((side): [string, [number, number, number]][] => {
    const flank = side > 0 ? 'port' : 'starboard';
    return [
      [`missile-bay-${flank}`, [31, 20.4, 9]],
      [`fore-chain-gun-${flank}`, [6.4, 6.4, 6]],
      [`after-chain-gun-${flank}`, [6.4, 6.4, 6]],
    ];
  });
  seats(p, spec.mounts, Object.fromEntries(beds));
  return p.b.geometry();
}
