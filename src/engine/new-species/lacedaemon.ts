import { HullBuilder } from '../aurora/mesh';
import { U, at, fillet, mirror, sides, sweep, type P2 } from '../hull-kit';
import {
  barFaces,
  blankedMount,
  block,
  cutMouth,
  decks,
  dockMouth,
  hullNumber,
  jet,
  mainDrive,
  masonry,
  metre,
  on,
  paint,
  place,
  rod,
  shift,
  turretPad,
  wall,
  type BarFace,
  type Mouth,
  type Place,
} from './us-kit';
import { berthed } from './valor';

// USSS Lacedaemon, 5,000 m: a battleship that gave up guns for armor and a
// brain. Inside is the squared bar of a battleship. Round it hang four walls
// of armor, one to a face, clamped at the corners. They stop short of the bow
// and the stern, so the gap behind them can be seen, and the corners between
// them stay open. Most of the great gun positions are plated over. On the
// crown lies the long low citadel of the fleet command. Everything is in
// thousandths of the length from the bow, and one metre is 0.2.
const LENGTH = 5000;
const M = metre(LENGTH);
const BEAT = 1000 / 12;
/** The middle height of the bar. It lies a little low, under the citadel. */
const MID = -2.5;
/** Half the beam and half the height of the bar and of the walls round it. */
const BAR = { y: 27, z: 17.2 };
const WALLS = { y: 36.4, z: 25.5 };
const THICK = 4.3;
/** Where the bar lies bare, and the lanes of plates on it there. */
const BARE: P2[] = [[21, 96], [900, 955]]; // prettier-ignore
const BARE_LANES: P2[] = [[6, 13.4], [14, 23]]; // prettier-ignore
const inner = barFaces(BAR.y, BAR.z, [25, 15], MID);
const outer = barFaces(WALLS.y, WALLS.z, [28.5, 19], MID);
const bays = Array.from({ length: 10 }, (_, k) => (k + 1.5) * BEAT);
const joints = Array.from({ length: 11 }, (_, k) => (k + 1) * BEAT);

/** Seats of one bay of a face. Stations count aft from the middle of the bay,
 * `h` is the height over the wall, and the lanes lie on both sides of the
 * middle line. lacedaemon.data.ts has the same places in hull units. */
const GRID = {
  great: { s: -16, h: 2.7 },
  mac: { s: 22, h: 1.8 },
  mini: { s: -34, h: 1.5 },
  cells: { s: 4, h: 1 },
  keelCells: { s: 35, h: 1 },
  chain: { s: 14, h: 1.1 },
  lasers: [-20, -20 + BEAT / 2],
  lasersH: 1.1,
};
const lanes = { deck: { mini: 20, small: 26 }, side: { mini: 13.5, small: 17.6 } };
/** The bays of each face with a mega-MAC, and those with no MAC. */
const great = { crown: [1, 8], keel: [2, 7], port: [5], starboard: [5] };
const bare = { crown: [3, 4, 5, 6], keel: [4, 5], port: [3, 4], starboard: [3, 4] };
const isDeck = (face: BarFace) => face.name === 'crown' || face.name === 'keel';
const under = (face: BarFace, k: number) => face.name === 'crown' && k > 2 && k < 7;

// The state dock, in one flank only: a door for a visiting frigate.
const DOCK = 3;
const dock: Mouth = {
  p: wall(bays[DOCK], WALLS.y, MID, [0, 1, 0]),
  w: 225 * M,
  h: 62 * M,
  depth: 84 * M,
  proud: 1.7,
  decks: 4,
};

const squared = ([, y, z]: number[]): P2[] =>
  fillet(
    mirror([
      [y, MID - z],
      [y, MID + z],
    ]),
    4,
    3,
  );

/** `clear` leaves nobody in the state dock, for a guest. */
export function geometry(clear = false) {
  const b = new HullBuilder();
  // The bar, plated where it shows, and the walls. The bore and the dock are
  // cut from all of it.
  const bar = [
    [9, BAR.y - 5, BAR.z - 4],
    [20, BAR.y, BAR.z],
    [956, BAR.y, BAR.z],
    [966, BAR.y - 3, BAR.z - 3],
  ];
  sweep(b, bar, squared, paint.deep, { step: 60 });
  for (const face of inner)
    for (const [s0, s1] of BARE)
      masonry(b, face, [s0, s1], isDeck(face) ? BARE_LANES : BARE_LANES.slice(0, 1), {
        seed: `bar-${isDeck(face)}-${s0}`,
        length: [10, 22],
        lift: [0.4, 1],
      });
  for (const face of outer) armorWall(b, face);
  b.cutBore(0, MID * U, 7.6 * U, at(24), at(5), 24);
  cutMouth(b, dock);

  muzzle(b);
  for (const face of outer) bays.forEach((s, k) => bay(b, face, s, k));
  joints.forEach((s, j) => clamps(b, s, j));
  stateDock(b, clear);
  citadel(b);
  stern(b);
  return b.geometry();
}

/** Where the wall of a face begins and ends. The sides reach farther forward
 * than the decks, so that both edges show from any angle. */
const ends = (face: BarFace): P2 => (isDeck(face) ? [84, 940] : [62, 918]);
// One wall: a thick slab to every beat with a gap between them, the plates
// on it, and at both ends the struts that hold it off the bar.
function armorWall(b: HullBuilder, face: BarFace) {
  const [first, last] = ends(face),
    marks = [first, ...joints.filter((s) => s > first), last],
    name = isDeck(face) ? 'deck' : 'side',
    depth = isDeck(face) ? WALLS.z - BAR.z : WALLS.y - BAR.y;
  marks.slice(1).forEach((s1, i) => {
    const s0 = marks[i],
      p = face.at((s0 + s1) / 2, 0),
      l = (s1 - s0) / 2 - 0.7,
      w = face.half;
    block(b, p, [-l, l], [-w, w], [-THICK, 0], paint.plate, { round: 1.6, bevel: 1, cap: paint.deep });
    b.quad(on(p, -l, -w, -THICK), on(p, l, -w, -THICK), on(p, l, w, -THICK), on(p, -l, w, -THICK), paint.recess);
    const strips: P2[] = isDeck(face)
      ? [[0, 10], [10.5, 17.4], [17.9, 22.6], [23.1, 27.8]] // prettier-ignore
      : [[0, 9.2], [9.7, 15.4], [15.9, 18.5]]; // prettier-ignore
    masonry(b, face, [s0 + 1.6, s1 - 1.6], strips, { seed: `${name}-${i}`, length: [15, 40], lift: [0.35, 0.85] });
  });
  for (const way of [1, -1])
    for (let i = 0; i < 4; i++) {
      const s = way > 0 ? first : last,
        a = ((i + 0.5) / 4 - 0.5) * 1.6 * face.half;
      block(b, face.at(s + way * 5, a), [-2.4, 2.4], [-1.5, 1.5], [-depth, -THICK + 0.1], paint.weathered, {
        round: 0,
      });
      // A lamp on the edge of the wall over every strut.
      block(b, face.at(s + way, a, -THICK / 2), [-0.5, 0.5], [-0.7, 0.7], [-0.4, 0.4], paint.dock, {
        round: 0,
        glow: 1.5,
      });
    }
}

// A square seat for a gun, its flat top at the place.
function seat(b: HullBuilder, p: Place, r: number) {
  block(b, p, [-r * 1.18, r * 1.18], [-r * 1.18, r * 1.18], [-2.2, -r * 0.2], paint.plate, { round: 0, bevel: 0.2 });
  block(b, p, [-r, r], [-r, r], [-r * 0.24, 0], paint.pale, { round: 0, cap: paint.deep });
}
// One bay of one face.
function bay(b: HullBuilder, face: BarFace, s: number, k: number) {
  const { mini, small } = isDeck(face) ? lanes.deck : lanes.side;
  // The guns abaft the citadel look astern, so their part of the grid is turned round.
  const way = face.name === 'crown' && k > 6 ? -1 : 1;
  const middle = face.at(s + way * GRID.great.s, 0);
  if (great[face.name].includes(k)) turretPad(b, shift(middle, 0, 0, GRID.great.h), 'XL', LENGTH, { drop: 3 });
  else if (!under(face, k) && !(face.name === 'port' && k === DOCK)) {
    // Beside the citadel her number stands where a gun would.
    if (!isDeck(face) && k === 4) {
      const board = shift(middle, 0, 0, 1.2);
      block(b, board, [-13, 13], [-7.4, 7.4], [-1.4, 0], paint.deep, { round: 1.6, bevel: 0.5 });
      hullNumber(
        b,
        wall(s + GRID.great.s, face.name === 'port' ? WALLS.y + 1.2 : -WALLS.y - 1.2, MID, middle.u),
        '02',
        10,
      );
    } else blankedMount(b, shift(middle, 0, 0, 0.6), 7.6);
  }
  if (!bare[face.name].includes(k))
    turretPad(b, face.at(s + way * GRID.mac.s, 0, GRID.mac.h), 'L', LENGTH, { drop: 2.4 });
  else if (face.name === 'keel') seat(b, face.at(s + GRID.mac.s, 0, GRID.mac.h), 3.9);
  else if (face.name === 'starboard') blankedMount(b, face.at(s + GRID.mac.s, 0, 0.6), 3.4);

  const bed = (p: Place) =>
    block(b, p, [-3.7, 3.7], [-2.5, 2.5], [-1.4, 0], paint.pale, { round: 0, bevel: 0.2, cap: paint.recess });
  if (face.name === 'keel') bed(face.at(s + GRID.keelCells.s, 0, GRID.keelCells.h));
  for (const side of sides) {
    seat(b, face.at(s + GRID.mini.s, side * mini, GRID.mini.h), 6 * M * 1.15);
    if (!isDeck(face)) bed(face.at(s + GRID.cells.s, side * mini, GRID.cells.h));
    for (const [d, h] of [
      [GRID.chain.s, GRID.chain.h],
      ...GRID.lasers.slice(0, isDeck(face) ? 1 : 2).map((l) => [l, GRID.lasersH]),
    ])
      // prettier-ignore
      block(b, face.at(s + d, side * small, h), [-0.75, 0.75], [-0.75, 0.75], [-1.4, 0], paint.pale, {
        round: 0,
        bevel: 0.15,
        cap: paint.deep,
      });
  }
}

// The corners are open along the whole ship. A heavy pipe lies in each, and at
// every joint a clamp holds the two walls together. Every other clamp carries
// jets, so she can turn and slide.
function clamps(b: HullBuilder, s: number, j: number) {
  for (const y of sides)
    for (const z of sides) {
      const corner = place(s, y * 31.6, MID + z * 21.2, [0, y, z]);
      block(b, corner, [-5.4, 5.4], [-5, 5], [-4, 1.6], paint.pale, { round: 1.2, bevel: 0.9 });
      block(b, corner, [-7, 7], [-2.2, 2.2], [-4, 0.6], paint.weathered, { round: 0.8, bevel: 0.4 });
      if (j % 2 === 0) for (const f of sides) jet(b, shift(corner, f * 2.4, 0, 1.7), 1.5, { n: 10 });
      if (j === joints.length - 1) continue;
      const pipe = place(s + BEAT / 2, y * 29.6, MID + z * 19.2, [0, y, z]);
      rod(b, pipe, [-BEAT / 2, BEAT / 2], 1.7, (j + (y * z + 1) / 2) % 3 ? paint.deep : paint.weathered);
      for (const f of [-18, 0, 18]) rod(b, shift(pipe, f, 0), [-1, 1], 2.2, paint.pale);
    }
}

// The bow: the bar stands bare and alone, with four keys along it that slide
// under the walls, and the coils of her one great cannon in the middle.
function muzzle(b: HullBuilder) {
  for (const face of inner) {
    const p = face.at(48, 0);
    block(b, p, [-46, 42], [-4.8, 4.8], [-3, 3.4], paint.plate, { round: 1.2, bevel: 0.9, cap: paint.weathered });
    for (let i = 0; i < 5; i++)
      block(b, shift(p, 34 - i * 9, 0, 3.4), [-1.4, 1.4], [-3.4, 3.4], [-0.3, 0.7], paint.pale, {
        round: 0,
        bevel: 0.2,
      });
  }
  const tube = (points: P2[], tint: number, glow = 0, n = 24) =>
    b.lathe(0, 0, MID * U, points.map(([s, r]): P2 => [r * U, at(s)]), tint, glow, 'x', n); // prettier-ignore
  // An eight-sided collar round the muzzle.
  tube([[12, 16.4], [5, 16.4], [3.6, 15]], paint.plate, 0, 8); // prettier-ignore
  tube([[3.6, 15], [3.6, 10.6]], paint.deep, 0, 8); // prettier-ignore
  tube([[6, 11], [0.6, 11], [0, 10.2]], paint.pale); // prettier-ignore
  tube([[0, 10.2], [0, 8.2], [2, 7.2]], paint.weathered); // prettier-ignore
  for (let i = 0; i < 5; i++) {
    const s = 2 + i * 8;
    tube([[s, 7.2], [s + 6, 7.2]], i % 2 ? paint.recess : paint.deep); // prettier-ignore
    tube([[s + 6, 7.2], [s + 6.4, 6.5]], paint.deep); // prettier-ignore
    tube([[s + 6.4, 6.5], [s + 7.4, 6.5]], paint.drive, 0.8 - i * 0.13); // prettier-ignore
    tube([[s + 7.4, 6.5], [s + 8, 7.2]], paint.deep); // prettier-ignore
  }
  tube([[42, 7.2], [42.2, 0.01]], paint.recess); // prettier-ignore
  // Watch rooms in the four corners of the bow.
  for (const y of sides)
    for (const z of sides)
      decks(b, place(9, y * 17.4, MID + z * 9, [1, 0, 0], [0, 1, 0]), 6, 6 * 3.6 * M, 6, 9, {
        seed: 'bow',
        drop: 0.3,
      });
}

// The dock with an admiral's frigate at her berth, and rows of lit decks
// either side of the door.
function stateDock(b: HullBuilder, clear: boolean) {
  dockMouth(b, dock);
  if (!clear) {
    const berth = place(bays[DOCK], WALLS.y - 8, MID + 0.4);
    berthed(b, berth, 160 * M * 0.001);
    for (const f of [-9, 9])
      block(b, shift(berth, f, 0), [-0.7, 0.7], [-1.2, 1.2], [-6.6, -2], paint.weathered, { round: 0 });
  }
  for (const f of sides) decks(b, wall(bays[DOCK] + f * 31, WALLS.y + 1, MID, [0, 1, 0]), 9, 9 * 3.6 * M, 9, 13, { seed: 'state', drop: 1.4 }); // prettier-ignore
}

// The citadel: a terrace, a second one on it, and the command center with
// windows on every side. The arrays stand on the terrace, and a ring of masts
// round its edge.
function citadel(b: HullBuilder) {
  const top = MID + WALLS.z,
    p = place(500, 0, top);
  const lit = (q: Place, w: number, rows: number, seed: string) =>
    decks(b, q, w, rows * 3.6 * M, rows, Math.round(w / 0.72), { seed, drop: 0.5 });
  block(b, p, [-150, 150], [-17.4, 17.4], [-1, 3.2], paint.plate, { round: 5, bevel: 0.7, cap: paint.deep });
  block(b, p, [-122, 126], [-10.2, 10.2], [3, 6.2], paint.weathered, { round: 3.4, bevel: 0.6, cap: paint.plate });
  block(b, p, [34, 106], [-8, 8], [6, 9.2], paint.plate, { round: 3, bevel: 0.2 });
  block(b, p, [32, 108], [-9, 9], [8.9, 10], paint.pale, { round: 3.4, bevel: 0.5, cap: paint.weathered });
  block(b, p, [-88, -30], [-6, 6], [6, 8], paint.pale, { round: 2, bevel: 0.5, cap: paint.deep });
  block(b, p, [-14, 22], [-3, 3], [6, 7.4], paint.deep, { round: 1, bevel: 0.3 });
  // The command center looks ahead, aft and to both sides.
  for (const out of sides) lit(place(430 - out * 36, 0, top + 7.6, [out, 0, 0], [0, out, 0]), 10, 3, 'command');
  for (const side of sides) {
    const row = (stations: number[], y: number, z: number, w: number, rows: number) => {
      for (const s of stations) lit(wall(s, side * y, top + z, [0, side, 0]), w, rows, `lit ${s}`);
    };
    row([411, 430, 449], 8.1, 7.6, 16, 3);
    row([398, 440, 520, 575], 10.3, 4.6, 20, 3);
    row([380, 424, 470, 530, 576, 620], 17.5, 1.5, 24, 2);
    for (const s of [400, 460, 540, 600])
      block(b, place(s, side * 13.8, top + 3.6), [-5, 5], [-3.2, 3.2], [-0.8, 0], paint.pale, {
        round: 0,
        bevel: 0.2,
        cap: paint.deep,
      });
    for (let i = 0; i < 13; i++) mast(b, place(368 + i * 22, side * 16.5, top + 3.2), i % 3 ? 4.2 : 6.6);
  }
  for (const s of [354, 646]) for (const y of [-8, 0, 8]) mast(b, place(s, y, top + 3.2), y ? 4.2 : 6.6);
}
// An antenna: a mast with two yards, and a lamp on the tall ones.
function mast(b: HullBuilder, p: Place, h: number) {
  block(b, p, [-0.3, 0.3], [-0.3, 0.3], [0, h], paint.pale, { round: 0 });
  for (const [u, w] of [[0.62, 1.3], [0.86, 0.8]]) block(b, p, [-0.16, 0.16], [-w, w], [h * u, h * u + 0.24], paint.pale, { round: 0 }); // prettier-ignore
  if (h > 5) block(b, p, [-0.26, 0.26], [-0.26, 0.26], [h, h + 0.3], paint.dock, { round: 0, glow: 1.6 });
}

// Five square drives: a tall one in the middle and four round it.
function stern(b: HullBuilder) {
  mainDrive(b, 1000, 0, MID, 21, 29, 44, { square: 1, petals: 8 });
  for (const y of sides)
    for (const z of sides) mainDrive(b, 990, y * 18.6, MID + z * 8, 14.6, 14.6, 34, { square: 1, petals: 4 });
}
