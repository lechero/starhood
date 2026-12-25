import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec3 } from '../../lib/astro/kepler';
import { pick, random } from '../../lib/world/random';
import { HullBuilder } from '../aurora/mesh';
import { fbm } from '../noise';
import { bed, block, cell, edge, fill, place, plate, seam, seamGlow, second, vents } from './omni-kit';
import { across, armed, faces, ground, pitch, seal, tip, toward, trench, type Face } from './prime.data';

// The Mobile Prime platform, 9,700 km: a warship that people take for a world.
// The mesh shows her awake. A crust of dull rock lies over her in plates that
// were cut along lines a little too straight. Most still fit. Some have slid
// away, most of them at the bow, and under them is the machine: the one block
// of the Omni Union, here 260 km long. Trenches part the six faces, and at the
// eight corners where three of them meet the crust is gone. A gun stands in
// every cell and clears the thin air.
//
// Her one morph target shows her asleep: the faces spread until the trenches
// are lines, doors of rock slide out over every hole, the basin of the drives
// too, and the guns sink under wells that close. Both are laid by the same
// steps with other numbers, so every vertex has its twin. To wake her, let
// `morphTargetInfluences[0]` run from 1 to 0.
//
// The relief is not the same to port and to starboard, or nobody would take
// her for a world. The plates, the guns and the machine are.

// How deep the crust goes, and the radius of the dark core behind everything.
const foot = 175,
  dark = 165;
const rock = [0x34353a, 0x857f75, 0xc9c2b5].map((hex) => new Color(hex)),
  cutRock = 0x353537;

// ── The plates ──────────────────────────────────────────────────────────

/** Cells from i to i1 and j to j1 under one piece of crust, or under none. */
type Tile = { i: number; j: number; i1: number; j1: number; open: boolean; lift: number };
const shapes: [number, number][] = [
  [1, 1],
  [2, 1],
  [1, 2],
  [2, 2],
  [2, 2],
  [3, 2],
  [2, 3],
  [3, 1],
];
/** Cuts a face into plates. A face that lies across the ship is the same on both sides of its middle column. */
function plates(face: Face): (Tile | undefined)[][] {
  const beamwise = face.u[1] !== 0,
    // Port and starboard are cut alike.
    roll = random(`prime ${beamwise ? face.name : 'flank'}`),
    chance = { Bow: 0.24, Stern: 0 }[face.name] ?? 0.09;
  const map: (Tile | undefined)[][] = Array.from({ length: across }, () => Array(across).fill(undefined));
  const lay = (tile: Tile) => {
    for (let i = tile.i; i < tile.i1; i++) for (let j = tile.j; j < tile.j1; j++) map[i][j] = tile;
  };
  // The basin of the drives, then the corners, then everything between.
  if (face.name === 'Stern') lay({ i: 2, j: 2, i1: 9, j1: 9, open: true, lift: 0 });
  for (const i of [0, across - 1])
    for (const j of [0, across - 1]) lay({ i, j, i1: i + 1, j1: j + 1, open: true, lift: 0 });
  const middle = (across - 1) / 2;
  for (let j = 0; j < across; j++)
    for (let i = 0; i <= (beamwise ? middle : across - 1); i++) {
      if (map[i][j]) continue;
      const [w, h] = pick(roll, shapes),
        end = beamwise ? (i < middle ? middle : middle + 1) : across;
      let [i1, j1] = [i + 1, j + 1];
      while (i1 < Math.min(i + w, end) && !map[i1][j]) i1++;
      while (j1 < Math.min(j + h, across) && map.slice(i, i1).every((column) => !column[j1])) j1++;
      const tile = { i, j, i1, j1, open: roll() < chance, lift: (roll() - 0.5) * 0.7 };
      lay(tile);
      if (beamwise && i < middle) lay({ ...tile, i: across - i1, i1: across - i });
    }
  return map;
}
const crust = new Map(faces.map((face) => [face, plates(face)]));
const tileAt = (face: Face, i: number, j: number) => crust.get(face)![i]?.[j];
/** Whether one looks past the crust here: into a trench, a corner, the basin or an open plate. */
const bare = (face: Face, i: number, j: number) => tileAt(face, Math.floor(i), Math.floor(j))?.open ?? true;

// ── The ground ──────────────────────────────────────────────────────────

const unit = (n: number) => Math.min(1, Math.max(0, n));
/** Noise round the world, about one half everywhere: three flat maps that blend into each other. */
function haze(d: Vec3, scale: number, octaves: number, seed: number) {
  let sum = 0,
    all = 0;
  for (const n of [0, 1, 2]) {
    const weight = Math.abs(d[n]) ** 4,
      [p, q] = [d[(n + 1) % 3], d[(n + 2) % 3]];
    sum += weight * fbm((p + 1) / 2, (q + 1) / 2, scale, scale, seed + n + (d[n] > 0 ? 7 : 0), octaves);
    all += weight;
  }
  return sum / all;
}
/** The land at a place: how high it stands in units, and how pale it is from 0 to 1. */
function land(d: Vec3) {
  // Old sea beds lie dark and flat, and the coasts are steep, so the continents read from afar.
  const shore = unit((haze(d, 3, 4, 3722) - 0.478) / 0.045),
    rough = haze(d, 29, 2, 2930) - 0.5,
    // Mountains stand in long chains where a second noise crosses its middle.
    chain = shore * unit(1 - Math.abs(haze(d, 6, 2, 3782) - 0.5) / 0.06);
  return {
    height: Math.min(1.4, Math.max(-1.6, 0.9 * shore - 1.2 + 1.4 * chain + (0.3 + 2.6 * shore) * rough)),
    tone: unit(0.06 + 0.4 * shore + 0.4 * chain + (0.12 + 0.9 * shore) * rough),
  };
}

// Lines across a cell. The two in the middle are the sides of its gun well.
const lines = [0, 0.2, 0.38, 0.62, 0.8, 1],
  slit = 0.028,
  // How far past its edge a sleeping face reaches at the bottom of a trench, so that no light gets out.
  lip = 0.03;
const scaled = (d: Vec3, r: number): Vec3 => [d[0] * r, d[1] * r, d[2] * r];
/** The way out at a place on a face, awake or asleep. */
const aim = (face: Face, i: number, j: number, awake: boolean) => toward(face, i, j, awake ? trench : seal);
/** The land belongs to the sleeping world. Awake, every plate carries its piece of it along. */
const landAt = (face: Face, i: number, j: number) => land(aim(face, i, j, false));
/** The radius of the ground at a place. Even a mountain stays under the mouths of the guns. */
const groundAt = (face: Face, i: number, j: number, lift = 0) =>
  Math.min(tip - 0.1, ground + lift + landAt(face, i, j).height);
/** The level ground round a gun. No mountain stands in its way. */
const terrace = (face: Face, i: number, j: number) =>
  ground + Math.min(0.3, Math.max(-0.3, landAt(face, i + 0.5, j + 0.5).height));

/** The lines of all cells in a row. */
const linesOf = (from: number, to: number) =>
  Array.from({ length: to - from }, (_, c) => lines.slice(+!!c).map((n) => from + c + n)).flat();

/** A door of crust, one cell wide, that slides out of the wall at its first stop and ends at its last. */
type Door = { along: 0 | 1; line: number; stops: number[] };
/** Doors for every hole in a face. Each hole is closed the way that gives its doors the shorter run. */
function doorsOf(face: Face): Door[] {
  const doors: Door[] = [],
    done = new Set<Tile>();
  const isOpen = (i: number, j: number) => !!tileAt(face, i, j)?.open;
  for (const tile of crust.get(face)!.flat()) {
    if (!tile!.open || done.has(tile!)) continue;
    // All open tiles that touch are one hole.
    const hole = new Set<string>(),
      queue: [number, number][] = [[tile!.i, tile!.j]];
    for (const [i, j] of queue) {
      if (!isOpen(i, j) || hole.has(`${i},${j}`)) continue;
      hole.add(`${i},${j}`);
      done.add(tileAt(face, i, j)!);
      queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
    const ways = ([0, 1] as const).map((along) => {
      const all: Door[] = [];
      let longest = 0;
      const cellAt = (line: number, n: number): [number, number] => (along ? [line, n] : [n, line]);
      const inside = (line: number, n: number) => hole.has(cellAt(line, n).join());
      for (let line = 0; line < across; line++)
        for (let from = 0, to; from < across; from = to + 1) {
          for (to = from; inside(line, to);) to++;
          if (to === from) continue;
          const stops = linesOf(from, to);
          // A door needs a wall to come out of. A trench is none.
          const [low, high] = [from > 0, to < across],
            half = low && high ? Math.floor(stops.length / 2) : low ? stops.length - 1 : 0;
          if (from === 0) stops.unshift(-lip);
          if (to === across) stops.push(across + lip);
          if (low) all.push({ along, line, stops: high ? stops.slice(0, half + 1) : stops });
          if (high) all.push({ along, line, stops: (low ? stops.slice(half) : stops).reverse() });
          longest = Math.max(longest, low || high ? (to - from) / (+low + +high) : Infinity);
        }
      return { all, longest };
    });
    doors.push(...(ways[0].longest <= ways[1].longest ? ways[0] : ways[1]).all);
  }
  return doors;
}
const doors = new Map(faces.map((face) => [face, doorsOf(face)]));

/** Lays the crust into its own mesh, so the ground is one smooth surface with the colors of the land. */
function layCrust(b: HullBuilder, awake: boolean) {
  const position: number[] = [],
    color: number[] = [],
    index: number[] = [],
    tone = new Color(),
    cutTone = new Color(cutRock);
  /** A sheet of ground from rows of places: where each lies now, how high, and how pale it is, or cut rock.
   * `turn` is 1 or -1, so that every sheet looks out. */
  const sheet = (
    face: Face,
    rows: { i: number; j: number; r: number; pale?: number }[][],
    turn: number,
    hole = (_p: number, _q: number) => false,
  ) => {
    const first = position.length / 3,
      wide = rows[0].length;
    for (const { i, j, r, pale } of rows.flat()) {
      position.push(...scaled(aim(face, i, j, awake), r));
      if (pale === undefined) tone.copy(cutTone);
      else tone.lerpColors(rock[pale < 0.5 ? 0 : 1], rock[pale < 0.5 ? 1 : 2], pale < 0.5 ? pale * 2 : pale * 2 - 1);
      color.push(tone.r, tone.g, tone.b);
    }
    for (let p = 1; p < rows.length; p++)
      for (let q = 1; q < wide; q++) {
        if (hole(p, q)) continue;
        const at = first + p * wide + q;
        const [a, c] = turn > 0 ? [at - wide, at - 1] : [at - 1, at - wide];
        index.push(at - wide - 1, a, at, at - wide - 1, at, c);
      }
  };
  for (const face of faces) {
    // Whether the two ways across a face and the way out make a right hand.
    const hand = new Vector3(...face.u).cross(new Vector3(...face.v)).dot(new Vector3(...face.out));
    for (const tile of new Set(crust.get(face)!.flat())) {
      if (!tile || tile.open) continue;
      const [us, vs] = [linesOf(tile.i, tile.i1), linesOf(tile.j, tile.j1)],
        lift = awake ? tile.lift : 0;
      // Awake the edge beside another plate stands back a little.
      const back = (n: number, from: number, to: number) =>
        !awake ? n : n === from && from > 0 ? n + slit : n === to && to < across ? n - slit : n;
      const well = (n: number) => n % 5 === 2 || n % 5 === 3;
      const wellAt = (p: number, q: number) => armed(face, Math.floor(us[p]), Math.floor(vs[q]));
      const tops = us.map((u, p) =>
        vs.map((v, q) => {
          if (well(p) && well(q) && wellAt(p, q)) {
            // Asleep the four corners of a well meet in its middle.
            const [i, j] = [Math.floor(u), Math.floor(v)],
              r = terrace(face, i, j) + lift,
              pale = landAt(face, i + 0.5, j + 0.5).tone;
            return awake ? { i: u, j: v, r, pale } : { i: i + 0.5, j: j + 0.5, r, pale };
          }
          return {
            i: back(u, tile.i, tile.i1),
            j: back(v, tile.j, tile.j1),
            r: groundAt(face, u, v, lift),
            pale: landAt(face, u, v).tone,
          };
        }),
      );
      sheet(face, tops, hand, (p, q) => well(p) && well(p - 1) && well(q) && well(q - 1) && wellAt(p, q));

      // The cut sides. Next to a hole they go down through the whole crust.
      type Side = [row: (typeof tops)[0], beside: (c: number) => [number, number]];
      const cut: Side[] = [
        [tops[0], (c) => [tile.i - 1, tile.j + c]],
        [tops.at(-1)!, (c) => [tile.i1, tile.j + c]],
        [tops.map((t) => t[0]), (c) => [tile.i + c, tile.j - 1]],
        [tops.map((t) => t.at(-1)!), (c) => [tile.i + c, tile.j1]],
      ];
      for (const [row, beside] of cut)
        for (let c = 0; c * 5 + 1 < row.length; c++) {
          const part = row.slice(c * 5, c * 5 + 6),
            next = beside(c),
            hole = bare(face, ...next),
            // Asleep the two sides of a trench lean together and close it.
            lean = next.map((n) => (awake ? 0 : n < 0 ? -lip : n >= across ? lip : 0)),
            // Asleep the side between two plates sinks, for it runs straight and the ground does not.
            sink = awake || hole ? 0 : 5;
          const band = (from: number, to: number, paint: number, along = [part[0], part[5]]) =>
            b.patch(
              [from, to].map((deep) =>
                along.map(({ i, j, r }) =>
                  scaled(aim(face, i + (deep && lean[0]), j + (deep && lean[1]), awake), r - deep - sink),
                ),
              ),
              paint,
            );
          band(0, 3.2, cutRock, hole ? part : undefined);
          if (hole) band(3.2, ground - foot + (awake ? 0 : 25), second);
        }
    }
    for (const { along, line, stops } of doors.get(face)!) {
      const out = Math.sign(stops[1] - stops[0]),
        rims = [...(line ? [] : [-lip]), ...lines.map((n) => line + n), ...(line < across - 1 ? [] : [across + lip])];
      const rows = stops.map((stop) =>
        rims.map((rim) => {
          const [i, j] = along ? [rim, stop] : [stop, rim],
            // Past the edge of the face the door leans into the trench.
            over = Math.min(i, j) < 0 || Math.max(i, j) > across,
            pale = over ? undefined : landAt(face, i, j).tone;
          if (!awake) return { i, j, r: groundAt(face, i, j) - (over ? 3.2 : 0), pale };
          // Awake the whole door is one line on the wall, under the edge of the plate next to it.
          const [i0, j0] = along ? [rim, stops[0] - out * slit] : [stops[0] - out * slit, rim];
          return { i: i0, j: j0, r: groundAt(face, i0, j0) - 2.5, pale };
        }),
      );
      sheet(face, rows, along ? -out * hand : out * hand);
      // The edge that leads is as thick as the crust between two plates.
      const edgeRow = [rows.at(-1)![0], rows.at(-1)!.at(-1)!];
      b.patch(
        [0, awake ? 0 : 3.2].map((deep) =>
          edgeRow.map(({ i, j, r }) => scaled(aim(face, i, j, awake), r - 0.6 - deep)),
        ),
        cutRock,
      );
    }
  }
  const mesh = new BufferGeometry();
  mesh.setAttribute('position', new Float32BufferAttribute(position, 3));
  mesh.setAttribute('color', new Float32BufferAttribute(color, 3));
  mesh.setAttribute('glow', new Float32BufferAttribute(new Float32Array(position.length / 3), 1));
  mesh.setIndex(index);
  mesh.computeVertexNormals();
  if (!awake) weld(mesh);
  return mesh;
}
/** Gives vertices at one place one normal, so that no edge shows where two plates have closed. */
function weld(mesh: BufferGeometry) {
  const { position, normal } = mesh.attributes,
    sums = new Map<string, Vector3>();
  const shared = Array.from({ length: position.count }, (_, n) => {
    const key = [position.getX(n), position.getY(n), position.getZ(n)].map((v) => Math.round(v * 50)).join(),
      sum = sums.get(key) ?? new Vector3();
    sums.set(key, sum.add(new Vector3().fromBufferAttribute(normal, n)));
    return sum;
  });
  for (const sum of sums.values()) sum.normalize();
  shared.forEach(({ x, y, z }, n) => normal.setXYZ(n, x, y, z));
}

// ── The machine ─────────────────────────────────────────────────────────

/** Square hoops about a line out of the world, each a half width in cells and a radius, joined by walls. */
function shaft(
  b: HullBuilder,
  awake: boolean,
  face: Face,
  i: number,
  j: number,
  hoops: [half: number, r: number, paint: number, glow?: number][],
) {
  const hoop = (half: number, r: number) =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([p, q]) => scaled(aim(face, i + 0.5 + p * half, j + 0.5 + q * half, awake), r));
  for (let n = 1; n < hoops.length; n++) {
    const [a, c] = [hoop(hoops[n - 1][0], hoops[n - 1][1]), hoop(hoops[n][0], hoops[n][1])];
    // A hoop of no width closes the one before it.
    if (!hoops[n][0]) b.quad(a[0], a[1], a[2], a[3], hoops[n][2], hoops[n][3]);
    else for (let m = 0; m < 4; m++) b.quad(a[m], a[(m + 1) % 4], c[(m + 1) % 4], c[m], hoops[n][2], hoops[n][3]);
  }
}
/** A gun, and the lit well it stands in. Where the crust is gone the well tops a tower of its own.
 * Asleep all of it lies deeper, a tower deep enough to be gone before the doors reach it. */
function gun(b: HullBuilder, face: Face, i: number, j: number, awake: boolean) {
  const { open, lift } = tileAt(face, i, j)!,
    fall = awake ? 0 : open ? 24 : 6.5,
    r = open ? 197.8 : terrace(face, i, j) + (awake ? lift : 0),
    shoulder = 187;
  const stack = (...hoops: [half: number, r: number, paint: number, glow?: number][]) =>
    shaft(
      b,
      awake,
      face,
      i,
      j,
      hoops.map(([half, at, ...paint]) => [half, at - fall, ...paint]),
    );
  if (open) {
    stack([0.19, foot, second], [0.19, shoulder - 0.2, second]);
    stack([0.165, shoulder, seam], [0, shoulder, seam, seamGlow]);
    stack([0.12, shoulder, block], [0.12, r, block]);
  }
  // Dark walls lean out from a lit floor, which lies high enough to be seen from the side.
  stack([0.12, r, edge], [0.1, r - 0.5, edge], [0, r - 0.5, seam, seamGlow]);
  stack([0.036, r - 0.5, edge], [0.028, tip, edge], [0, tip, bed]);
}

/** The light between two plates that still lie side by side. */
function net(b: HullBuilder, awake: boolean) {
  for (const face of faces)
    for (let i = 0; i < across; i++)
      for (let j = 0; j < across; j++)
        for (const [p, q] of [
          [1, 0],
          [0, 1],
        ]) {
          const [a, c] = [tileAt(face, i, j), tileAt(face, i + p, j + q)];
          if (!a || !c || a === c || a.open || c.open) continue;
          // It lies below the lowest ground on either side.
          const low = Math.min(...lines.map((t) => landAt(face, i + (p || t), j + (p ? t : 1)).height)),
            floor = ground + low + (awake ? Math.min(a.lift, c.lift) : -3);
          const strip = (half: number, deep: number, paint: number, glow = 0) => {
            const point = (t: number, side: number) =>
              scaled(aim(face, i + (p ? 1 + side : t), j + (p ? t : 1 + side), awake), floor - deep);
            b.quad(point(0, -half), point(1, -half), point(1, half), point(0, half), paint, glow);
          };
          strip(slit + 0.012, 1, bed);
          strip(0.012, 0.8, seam, seamGlow);
        }
}

// The core is laid with the kit at ten thousand times the size of a ship: one
// of its metres is 10 km here, and THE BLOCK is 260 by 260 by 200 km.
const k = 400 / 970,
  radius = 444,
  size: [number, number, number] = [36, 36, 46];
const middles = ([i, j, l]: Vec3): Vec3 => [
  (size[0] / 2 - i - 0.5) * cell[0],
  (size[1] / 2 - j - 0.5) * cell[1],
  (l + 0.5 - size[2] / 2) * cell[2],
];
/** Whether a block at this place can be seen past the crust, with a third of a cell to spare. */
function seen(at: Vec3) {
  const dot = (a: Vec3) => a.reduce((sum, n, m) => sum + n * at[m], 0),
    face = faces.reduce((best, f) => (dot(f.out) > dot(best.out) ? f : best));
  const [i, j] = [face.u, face.v].map(
    (way) => ((Math.atan(dot(way) / dot(face.out)) * 180) / Math.PI + 45 - trench) / pitch,
  );
  const near = [-0.35, 0, 0.35];
  return near.some((p) => near.some((q) => bare(face, i + p, j + q)));
}
/** The ball of blocks, and the slab at its stern that carries the drives. */
const core = (i: number, j: number, l: number) => {
  const at = middles([i, j, l]),
    [x, y, z] = at.map(Math.abs);
  if (at[0] < -390 && at[0] > -442 && y < 130 && z < 120) return '#';
  if (Math.hypot(x + cell[0] / 2, y + cell[1] / 2, z + cell[2] / 2) > radius) return '.';
  return seen(at) ? '#' : '+';
};

/** Lays the core. From orbit a face of a block needs only its plate and the light in the gaps
 * round it: four triangles, where `stack` takes fifteen. One face in five carries a slab of cities. */
function layCore(b: HullBuilder, k: number) {
  const marks = fill(size, core),
    filled = ([i, j, l]: Vec3) => (marks[l]?.[j]?.[i] ?? '.') !== '.';
  marks.forEach((rows, l) =>
    rows.forEach((row, j) =>
      [...row].forEach((mark, i) => {
        if (mark !== '#') return;
        const here: Vec3 = [i, j, l],
          middle = middles(here);
        for (const axis of [0, 1, 2])
          for (const way of [1, -1]) {
            // Places count aft and to starboard, so two of the three run against the axes.
            const step = (n: number, s: number): Vec3 =>
              here.map((v, m) => (m === n ? v + (n < 2 ? -s : s) : v)) as Vec3;
            const next = step(axis, way);
            if (filled(next)) continue;
            const [p, q] = [(axis + 1) % 3, (axis + 2) % 3];
            // The plate stops short of a neighbor and runs out to a free edge. The light does the opposite.
            const reach = (n: number, s: number, gap: number, free: number) => {
              const beside = step(n, s),
                over = beside.map((v, m) => v + next[m] - here[m]) as Vec3;
              return middle[n] + s * (cell[n] / 2 - (filled(beside) || filled(over) ? gap : free));
            };
            const sheet = (deep: number, gap: number, free: number, paint: number, glow = 0) => {
              const point = (s: number, t: number) => {
                const at: Vec3 = [0, 0, 0];
                at[axis] = (middle[axis] + way * (cell[axis] / 2 - deep)) * k;
                at[p] = reach(p, s, gap, free) * k;
                at[q] = reach(q, t, gap, free) * k;
                return at;
              };
              b.quad(point(-1, -1), point(1, -1), point(1, 1), point(-1, 1), paint, glow);
            };
            const twin = Math.min(j, size[1] - 1 - j),
              odd = (i + twin + l) % 2;
            sheet(0, 0.45, 0, odd ? second : block);
            sheet(0.4, 0, 1, seam, seamGlow);
            if (random(['city', i, twin, l, axis, axis === 1 ? 0 : way].join())() > 0.2) continue;
            const out: Vec3 = [0, 0, 0];
            out[axis] = way;
            const at = middle.map((v, m) => v + (out[m] * cell[m]) / 2) as Vec3,
              tall = axis === 2 ? 9 : 6.5;
            plate(b, place(k, at, out), [-9, 9], [-tall, tall], [0, 1.6], odd ? block : second, { cut: 1.6 });
          }
      }),
    ),
  );
}

function lay(awake: boolean) {
  const b = new HullBuilder(),
    // Asleep the whole machine draws in, drives and all, to make room for the doors.
    unit = awake ? k : k * 0.86;
  const world = layCrust(b, awake);
  net(b, awake);
  for (const face of faces)
    for (let i = 0; i < across; i++) for (let j = 0; j < across; j++) if (armed(face, i, j)) gun(b, face, i, j, awake);

  // Nothing shines through her from the far side.
  const ball = (dark * unit) / k;
  b.skin(
    Array.from({ length: 13 }, (_, n) => {
      const a = (n * Math.PI) / 12;
      return Array.from({ length: 20 }, (_, m): Vec3 => {
        const c = (m * Math.PI) / 10;
        return [ball * Math.cos(a), ball * Math.sin(a) * Math.sin(c), ball * Math.sin(a) * Math.cos(c)];
      });
    }),
    bed,
  );
  layCore(b, unit);
  // Four drives, square and small for a world.
  for (const y of [-65, 65]) for (const z of [-60, 60]) vents(b, unit, [-442, y, z], [-1, 0, 0], [84, 76], 1, 1, 43);
  return mergeGeometries([b.geometry(), world]);
}

export function geometry() {
  const mesh = lay(true),
    { position, normal } = lay(false).attributes;
  mesh.morphAttributes = { position: [position], normal: [normal] };
  return mesh;
}
