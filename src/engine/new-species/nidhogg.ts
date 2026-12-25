import type { Vec3 } from '../../lib/astro/kepler';
import { random } from '../../lib/world/random';
import { HullBuilder } from '../aurora/mesh';
import { U, at, fillet, mirror, ring, sides, type P2 } from '../hull-kit';
import {
  barFaces,
  bayBed,
  block,
  cutMouth,
  dockMouth,
  mainDrive,
  masonry,
  metre,
  on,
  paint,
  place,
  rod,
  shift,
  thruster,
  turretPad,
  wall,
  type BarFace,
  type Mouth,
  type Place,
} from './us-kit';
import { berthed } from './valor';

// USSS Nidhogg, 9,600 m: the ship nobody wants to use. Three square shells of
// armor lie one inside the other. The outer one is in four parts, and the
// gaps between them and the slits along them show the second. Openings in the
// second show the third, which holds the stellar lance. Its well takes up the
// whole bow. Everything is in thousandths of the length from the bow, and ten
// metres are a little more than one.
const LENGTH = 9600;
const M = metre(LENGTH);

/** A square tube of armor between two stations: half its beam, half its
 * height and the rounding of its corners. */
type Shell = { s: P2; y: number; z: number; round: number };
const third: Shell = { s: [3, 966], y: 45, z: 40, round: 9 };
const second: Shell = { s: [38, 950], y: 62, z: 53, round: 13 };
const outer: Shell[] = [
  { s: [112, 292], y: 74, z: 64, round: 15 },
  { s: [326, 506], y: 81, z: 70.5, round: 16 },
  { s: [540, 720], y: 81, z: 70.5, round: 16 },
  { s: [754, 888], y: 76, z: 66, round: 15 },
];
const THICK = 7;
/** The blue of a drive, asleep. */
const EMITTER = 0x4f7596;
const facesOf = ({ y, z, round }: Shell) => barFaces(y, z, [y - round, z - round]);
const isDeck = (face: BarFace) => face.name === 'crown' || face.name === 'keel';

/** Where things stand on every face of the outer shell, from its middle line,
 * and their heights over it. nidhogg.data.ts has the same places in hull units. */
const LANES = {
  deck: { slabs: [[0, 10.5], [11.3, 20], [20.8, 30], [30.8, 40.5]], slit: 46, edge: 51, mac: 35.6, laser: 55 }, // prettier-ignore
  side: { slabs: [[0, 9.5], [10.3, 18.5], [19.3, 27.5], [28.3, 34.5]], slit: 39, edge: 43.4, mac: 23.4, laser: 45.8 }, // prettier-ignore
} satisfies Record<string, { slabs: P2[]; slit: number; edge: number; mac: number; laser: number }>;
const lanesOf = (face: BarFace) => LANES[isDeck(face) ? 'deck' : 'side'];
const HEIGHT = { mega: 3, mac: 2.6, laser: 2.3 };
/** The guns of each part of the outer shell: the station of its mega-MACs, of
 * its MACs, and of the first laser with the step to the next. */
const GUNS: { mega?: number; mac?: number; lasers: P2 }[] = [
  { mega: 210, mac: 165, lasers: [142, 30] },
  { mega: 424, mac: 379, lasers: [356, 30] },
  { mac: 593, lasers: [570, 30] },
  { mega: 821, lasers: [785, 18] },
];

// The only door: a service dock on the port side, with a frigate in it.
const dock: Mouth = { p: wall(640, 81, 0, [0, 1, 0]), w: 27, h: 8.4, depth: 9, proud: 1.9, decks: 0 };

/** The openings of the second shell: station, length and half the width
 * between a pair of them. */
const PORTS = [[75, 46], [309, 20], [523, 20], [737, 20], [919, 34]]; // prettier-ignore
const PORT = { deck: { off: 24, w: 24 }, side: { off: 20, w: 19 } };

/** `clear` leaves nobody in the service dock, for a guest. */
export function geometry(lit = 3, clear = false) {
  const b = new HullBuilder();
  for (const shell of [third, second, ...outer]) skin(b, shell, shell === third ? paint.weathered : paint.deep);
  outer.forEach((shell, i) => armor(b, shell, i));
  innerArmor(b);
  // The cuts, before anything stands on the shells.
  b.cutBore(0, 0, 33 * U, at(20), at(-5), 32);
  const slots = [...outer.flatMap(slits), ...ports()];
  for (const { p, l, w } of slots) b.cutRoom(p.o, p.f, p.l, p.u, l * U, w * U, 3 * U);
  cutMouth(b, dock);

  for (const slot of slots) lining(b, slot);
  well(b, lit);
  rims(b, second, third, 5, 4);
  for (const shell of outer) rims(b, shell, second, THICK, 5);
  emitters(b, second, 47);
  outer.forEach((shell, i) => {
    corners(b, shell, i);
    for (const s of [shell.s[0] + 10.5, shell.s[1] - 10.5]) emitters(b, shell, s);
    guns(b, shell, i);
  });
  service(b, clear);
  stern(b);
  return b.geometry();
}

/** The outline of a shell, drawn in or let out by so much. */
const outline = ({ y, z, round }: Shell, out = 0): P2[] => {
  const [h, v] = [y + out, z + out];
  return fillet(mirror([[h, -v], [h, v]]), Math.max(round + out, 1), 4); // prettier-ignore
};
const hoop = (shell: Shell, s: number, out = 0): Vec3[] => {
  const r = ring(s, outline(shell, out));
  return [...r, r[0]];
};
function skin(b: HullBuilder, shell: Shell, tint: number) {
  const [s0, s1] = shell.s,
    n = Math.ceil((s1 - s0) / 60);
  b.patch(
    Array.from({ length: n + 1 }, (_, i) => hoop(shell, s0 + 2 + ((s1 - s0 - 4) * i) / n)),
    tint,
  );
  if (shell !== third) return;
  b.patch([hoop(shell, s0, -3), hoop(shell, s0 + 2)], paint.pale);
  b.skin([ring(s0, outline(shell, -3)), ring(s0 + 0.1, outline(shell, -3))], paint.deep);
  b.skin([ring(s1 - 2, outline(shell)), ring(s1, outline(shell, -3))], paint.deep);
}

// Both ends of a shell: a bevel, the cut edge of the armor, and the dark
// space behind it with the posts that carry it on the shell inside.
function rims(b: HullBuilder, shell: Shell, inside: Shell, thick: number, posts: number) {
  for (const way of [1, -1]) {
    const s = way > 0 ? shell.s[0] : shell.s[1];
    b.patch([hoop(shell, s, -2), hoop(shell, s + way * 2)], paint.pale);
    b.patch([hoop(shell, s, -thick), hoop(shell, s, -2)], paint.plate);
    b.patch([hoop(shell, s + way * 12, -thick), hoop(shell, s, -thick)], paint.recess);
    b.patch([hoop(inside, s + way * 12), hoop(shell, s + way * 12, -thick)], paint.recess);
    const [faces, under] = [facesOf(shell), facesOf(inside)];
    faces.forEach((face, f) => {
      const deep = isDeck(face) ? shell.z - inside.z : shell.y - inside.y;
      for (let i = 0; i < posts; i++) {
        const a = ((i + 0.5) / posts - 0.5) * 2 * under[f].half;
        block(b, face.at(s + way * 5, a), [-3, 3], [-2.2, 2.2], [-deep, 0.5 - thick], paint.weathered, { round: 0 });
      }
    });
  }
}

// Slabs of armor on every face of the outer shell. They leave room for the
// slits, and for the bands of emitters at both ends.
function armor(b: HullBuilder, shell: Shell, i: number) {
  const span: P2 = [shell.s[0] + 19, shell.s[1] - 19];
  for (const face of facesOf(shell)) {
    const { slabs, edge } = lanesOf(face);
    masonry(b, face, span, [...slabs, [edge, face.half - 0.8]], {
      seed: `nidhogg-${isDeck(face)}-${i}`,
      length: [14, 38],
      lift: [0.7, 1.8],
      gap: 0.7,
      quiet: true,
    });
  }
}
// Quieter slabs on what can be seen of the two shells inside: round the
// openings of the second, and on the bow of the third.
function innerArmor(b: HullBuilder) {
  for (const face of facesOf(second))
    for (const [s, l] of PORTS)
      masonry(b, face, [s - l / 2, s + l / 2], isDeck(face) ? [[0, 10.4], [37.8, 48]] : [[0, 9], [31, 39.4]], {
        seed: `nidhogg-second-${isDeck(face)}-${s}`,
        length: [10, 22],
        lift: [0.6, 1.1],
        quiet: true,
      }); // prettier-ignore
  const { deep, weathered } = paint;
  for (const face of facesOf(third))
    masonry(b, face, [7, 36], [[0, 9], [9.8, 19.5], [20.3, face.half - 0.5]], {
      seed: `nidhogg-third-${isDeck(face)}`,
      length: [8, 18],
      lift: [0.5, 1.1],
      livery: { ...paint, plate: weathered, weathered: deep, pale: weathered },
    }); // prettier-ignore
}
// Heavy plates bent over the corners.
function corners(b: HullBuilder, shell: Shell, i: number) {
  const roll = random(`nidhogg-corner-${i}`),
    [low, high] = [outline(shell), outline(shell, 1.5)],
    [first, last] = [shell.s[0] + 19, shell.s[1] - 19],
    n = Math.round((last - first) / 24);
  for (let c = 0; c < 4; c++)
    for (let j = 0; j < n; j++) {
      const s0 = first + ((last - first) * j) / n,
        s1 = s0 + (last - first) / n - 0.8,
        arc = (from: P2[], s: number) => ring(s, from.slice(c * 5, c * 5 + 5)),
        tint = roll() < 0.16 ? paint.weathered : roll() < 0.2 ? paint.pale : paint.plate;
      const top = [arc(high, s0 + 1), arc(high, s1 - 1)],
        foot = [arc(low, s0), arc(low, s1)];
      b.patch(top, tint);
      for (const e of [0, 1]) b.patch([foot[e], top[e]], paint.pale);
      for (const e of [0, 4]) b.quad(foot[0][e], foot[1][e], top[1][e], top[0][e], paint.deep);
    }
}

/** An opening in a shell, with how thick the armor is there. */
type Slot = { p: Place; l: number; w: number; thick: number; bars: number };
const slits = (shell: Shell): Slot[] =>
  facesOf(shell).flatMap((face) =>
    sides.map((side) => ({
      p: face.at((shell.s[0] + shell.s[1]) / 2, side * lanesOf(face).slit),
      l: shell.s[1] - shell.s[0] - 44,
      w: isDeck(face) ? 5 : 4,
      thick: THICK,
      bars: 4,
    })),
  );
const ports = (): Slot[] =>
  PORTS.flatMap(([s, l]) =>
    facesOf(second).flatMap((face) => {
      const { off, w } = PORT[isDeck(face) ? 'deck' : 'side'];
      return sides.map((side) => ({ p: face.at(s, side * off), l, w, thick: 5, bars: l > 30 ? 2 : 0 }));
    }),
  );
// The sides of an opening, a frame round it and bars across it.
function lining(b: HullBuilder, { p, l, w, thick, bars }: Slot) {
  const [x, y] = [l / 2, w / 2];
  const edge = [[-x, -y], [x, -y], [x, y], [-x, y]]; // prettier-ignore
  edge.forEach(([f, a], i) => {
    const [g, c] = edge[(i + 1) % 4];
    b.quad(on(p, f, a, 0.2), on(p, g, c, 0.2), on(p, g, c, -thick), on(p, f, a, -thick), paint.recess);
  });
  for (const side of sides) {
    block(b, p, [-x - 1, x + 1], side > 0 ? [y, y + 1] : [-y - 1, -y], [-0.3, 1], paint.pale, { round: 0 });
    block(b, p, side > 0 ? [x, x + 1] : [-x - 1, -x], [-y, y], [-0.3, 1], paint.pale, { round: 0 });
  }
  for (let i = 0; i < bars; i++)
    block(b, shift(p, ((i + 1) / (bars + 1) - 0.5) * l, 0), [-1.1, 1.1], [-y, y], [-thick * 0.7, -0.8], paint.plate, {
      round: 0,
    });
}

// The well of the lance: eight steps down into the dark, each with a ring of
// light on it. The rings light one after another from the bottom while she
// charges, and `lit` says how many are on.
const RINGS = 8;
function well(b: HullBuilder, lit: number) {
  const tube = (points: P2[], tint: number, glow = 0) =>
    b.lathe(0, 0, 0, points.map(([s, r]): P2 => [r * U, at(s)]), tint, glow, 'x', 40); // prettier-ignore
  tube([[3.2, 36.6], [0.8, 36.6], [0, 35.6]], paint.plate); // prettier-ignore
  tube([[0, 35.6], [0, 33.8], [1.4, 32.6]], paint.pale); // prettier-ignore
  for (let i = 0; i < RINGS; i++) {
    const s = 1.4 + i * 13.5,
      r = 32.6 - i * 2.6,
      end = s + 13.5,
      on = RINGS - i <= lit;
    tube([[s, r], [end, r]], i % 2 ? paint.recess : paint.deep); // prettier-ignore
    tube([[end, r], [end, r - 0.8]], paint.recess); // prettier-ignore
    tube([[end, r - 0.8], [end, r - 1.7]], on ? paint.drive : paint.deep, on ? 1.1 : 0); // prettier-ignore
    tube([[end, r - 1.7], [end - 1.2, r - 1.9], [end - 1.2, r - 2.6], [end, r - 2.6]], paint.weathered); // prettier-ignore
    // Four keys hold each step in the wall.
    for (let k = 0; k < 4; k++) {
      const a = ((k + 0.5) * Math.PI) / 2,
        [c, d] = [Math.cos(a), Math.sin(a)];
      block(b, place(s + 7, r * c, r * d, [0, -c, -d]), [-4, 4], [-2, 2], [-0.3, 1], paint.plate, { round: 0 });
    }
  }
  const [s, r] = [1.4 + RINGS * 13.5, 32.6 - RINGS * 2.6];
  tube([[s, r], [s + 6, r - 3], [s + 6, 5]], paint.recess); // prettier-ignore
  tube([[s + 6, 5], [s + 4.4, 3], [s + 4, 0.01]], EMITTER, lit * 0.03); // prettier-ignore
  // Four anchors in the corners of the bow take up the kick of the beam.
  for (const y of sides)
    for (const z of sides) {
      const p = place(3, y * 34.6, z * 29.6, [1, 0, 0], [0, 1, 0]);
      block(b, p, [-6.4, 6.4], [-6.4, 6.4], [-0.2, 2.8], paint.plate, { round: 1.4, bevel: 0.8, cap: paint.weathered });
    }
}

// A band of shield emitters: a low belt all the way round a shell with two
// rows of studs on it.
function emitters(b: HullBuilder, shell: Shell, s: number) {
  const belt = (points: P2[], tint: number) =>
    b.patch(
      points.map(([f, out]) => hoop(shell, s + f, out)),
      tint,
    );
  for (const f of sides) belt([[f * 6, 0], [f * 5.2, 0.9]], paint.pale); // prettier-ignore
  belt([[-5.2, 0.9], [5.2, 0.9]], paint.deep); // prettier-ignore
  const line = outline(shell, 0.9),
    lengths = line.map(([y, z], i) => {
      const [v, w] = line[(i + 1) % line.length];
      return Math.hypot(v - y, w - z);
    }),
    total = lengths.reduce((a, c) => a + c, 0),
    n = Math.round(total / 10);
  for (let k = 0; k < 2 * n; k++) {
    let left = ((k + 0.5) / (2 * n)) * total,
      i = 0;
    while (left > lengths[i]) left -= lengths[i++];
    const [y, z] = line[i],
      [v, w] = line[(i + 1) % line.length],
      u = left / lengths[i];
    const p = place(s + (k % 2 ? 2.6 : -2.6), y + (v - y) * u, z + (w - z) * u, [0, w - z, y - v]);
    const square = (r: number, h: number) =>
      [[-r, -r], [r, -r], [r, r], [-r, r], [-r, -r]].map(([f, l]) => on(p, f, l, h)); // prettier-ignore
    b.patch([square(1.7, -0.2), square(1.2, 1)], paint.deep);
    const [c0, c1, c2, c3] = square(1.2, 1);
    b.quad(c0, c1, c2, c3, EMITTER);
  }
}

// The guns of one part of the outer shell.
function guns(b: HullBuilder, shell: Shell, i: number) {
  const { mega, mac, lasers } = GUNS[i];
  for (const face of facesOf(shell)) {
    const lanes = lanesOf(face);
    if (mega) turretPad(b, face.at(mega, 0, HEIGHT.mega), 'XL', LENGTH, { drop: 3 });
    for (const side of sides) {
      if (mac) turretPad(b, face.at(mac, side * lanes.mac, HEIGHT.mac), 'L', LENGTH, { drop: 2.6, flare: 1.5 });
      for (let k = 0; k < 5; k++) {
        const p = face.at(lasers[0] + k * lasers[1], side * lanes.laser, HEIGHT.laser);
        block(b, p, [-0.8, 0.8], [-0.8, 0.8], [-2.3, 0], paint.pale, { round: 0, bevel: 0.2, cap: paint.deep });
      }
    }
  }
}

// What little life there is: the dock, one bridge line, two empty beds and
// the hatches of the crew.
function service(b: HullBuilder, clear: boolean) {
  dockMouth(b, dock);
  if (!clear) {
    const berth = place(640, 81 - 4.4, 0.2);
    berthed(b, berth, 160 * M * 0.001);
    for (const f of sides)
      block(b, shift(berth, f * 5, 0), [-0.4, 0.4], [-0.7, 0.7], [-4.2, -1], paint.weathered, { round: 0 });
  }

  // The bridge has no windows, only a line of cameras under a hood.
  const bridge = place(576, 0, 70.5);
  block(b, bridge, [-12, 8], [-15, 15], [0, 2.8], paint.plate, { round: 3, bevel: 1, cap: paint.deep });
  block(b, bridge, [-9, 9.4], [-12.5, 12.5], [2.4, 3.6], paint.pale, { round: 2, bevel: 0.5 });
  for (let i = 0; i < 9; i++)
    block(b, shift(bridge, 8, (i - 4) * 2.3, 1.9), [0, 0.3], [-0.8, 0.8], [-0.16, 0.16], paint.dock, {
      round: 0,
      glow: 1.2,
    });

  bayBed(b, place(650, 0, -70.5 - 2, [0, 0, -1]), 12, 9, { drop: 2.4 });
  bayBed(b, place(640, -81 - 2, 0, [0, -1, 0]), 12, 9, { drop: 2.4 });
  // A crew hatch is ten metres wide, with a lamp beside it.
  const roll = random('nidhogg-hatches');
  for (const shell of outer)
    for (const face of facesOf(shell))
      for (let i = 0; i < 6; i++) {
        const s = shell.s[0] + 22 + roll() * (shell.s[1] - shell.s[0] - 44),
          p = face.at(s, (roll() < 0.5 ? -1 : 1) * (lanesOf(face).slabs[1][0] - 0.4), 1);
        block(b, p, [-0.52, 0.52], [-0.52, 0.52], [-1.4, 1], paint.pale, { round: 0 });
        if (i < 2) block(b, shift(p, 1.4, 0), [-0.16, 0.16], [-0.16, 0.16], [-1, 1.1], paint.window, { round: 0, glow: 1.4 }); // prettier-ignore
      }
}

// The stern: nine square drives in the end of the third shell, pipes along
// what can be seen of it, and jets on the corners of the second.
function stern(b: HullBuilder) {
  for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) mainDrive(b, 1000, y * 28.4, z * 25.2, 25.6, 22.6, 36, { square: 1, petals: 4 }); // prettier-ignore
  for (const face of facesOf(third))
    for (const [s, l] of PORTS)
      for (const side of sides)
        for (const k of [-6, 0, 6]) rod(b, face.at(s, side * PORT.deck.off * 0.9 + k, 0.6), [-l / 2 - 3, l / 2 + 3], 1.3, k ? paint.deep : paint.pale, { n: 6 }); // prettier-ignore
  for (const s of [100, 936])
    for (const y of sides)
      for (const z of sides) thruster(b, place(s, y * 58.6, z * 49.6, [0, y, z]), 9, 9, 2.6, { jets: 2, rows: 2, drop: 3, n: 10 }); // prettier-ignore
}
