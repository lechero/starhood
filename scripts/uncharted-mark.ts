// Traces Windfall's small mark from the Magpie's model and prints it: her plan
// from above with the racks empty, bow to the upper right, as one closed path
// in a 32 × 32 box. Paste the line into src/engine/uncharted/windfall-mark.ts
// after a change to her hull; its test says when the two have drifted apart.
//   node --import tsx scripts/uncharted-mark.ts
import { Vector3 } from 'three';
import { hullGeometry } from '../src/engine/hull-material';
import { markBox, markRim, markTurn } from '../src/engine/uncharted/windfall-mark';
import { displayDesign, registry } from '../src/lib/flight/registry';
import { shipModel } from '../src/lib/flight/ship-model';

type Point = [number, number];
/** Cells across the box, the gap in pixels that closes up, and how far a corner may be cut. */
const CELLS = 960,
  GAP = 0.16,
  SLACK = 0.22;

const at = hullGeometry(shipModel(displayDesign('Magpie', 0), registry.Magpie.paint, 'display')).attributes.position;
const flat: Point[] = [];
const p = new Vector3();
for (let i = 0; i < at.count; i++) flat.push(markTurn(p.fromBufferAttribute(at, i).x, p.y));
const low = (k: 0 | 1) => flat.reduce((m, q) => Math.min(m, q[k]), Infinity),
  high = (k: 0 | 1) => flat.reduce((m, q) => Math.max(m, q[k]), -Infinity);
const room = markBox - 2 * markRim;
const scale = room / Math.max(high(0) - low(0), high(1) - low(1));
const off: Point = [0, 1].map((k) => markRim + (room - (high(k as 0 | 1) - low(k as 0 | 1)) * scale) / 2 - low(k as 0 | 1) * scale) as Point;

// Every triangle filled on a fine grid.
const cell = markBox / CELLS;
let on = new Uint8Array(CELLS * CELLS);
for (let t = 0; t < flat.length; t += 3) {
  const [[ax, ay], [bx, by], [cx, cy]] = [0, 1, 2].map((k): Point => [(flat[t + k][0] * scale + off[0]) / cell, (flat[t + k][1] * scale + off[1]) / cell]);
  const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (Math.abs(area) < 1e-9) continue;
  for (let y = Math.floor(Math.min(ay, by, cy)); y <= Math.max(ay, by, cy); y++)
    for (let x = Math.floor(Math.min(ax, bx, cx)); x <= Math.max(ax, bx, cx); x++) {
      const [qx, qy] = [x + 0.5, y + 0.5];
      const u = ((bx - qx) * (cy - qy) - (by - qy) * (cx - qx)) / area,
        v = ((cx - qx) * (ay - qy) - (cy - qy) * (ax - qx)) / area;
      if (u >= 0 && v >= 0 && u + v <= 1) on[y * CELLS + x] = 1;
    }
}
// Gaps thinner than a third of a pixel close up, so her racks read as one mass.
const reach = Math.round(GAP / cell);
function spread(source: Uint8Array, want: 0 | 1) {
  const near = (get: (d: number) => number | undefined) => {
    for (let d = -reach; d <= reach; d++) if (get(d) === want) return true;
    return false;
  };
  const across = new Uint8Array(source);
  for (let y = 0; y < CELLS; y++)
    for (let x = 0; x < CELLS; x++) if (near((d) => (x + d >= 0 && x + d < CELLS ? source[y * CELLS + x + d] : undefined))) across[y * CELLS + x] = want;
  const out = new Uint8Array(across);
  for (let y = 0; y < CELLS; y++) for (let x = 0; x < CELLS; x++) if (near((d) => across[(y + d) * CELLS + x])) out[y * CELLS + x] = want;
  return out;
}
on = spread(spread(on, 1), 0);

// Round every patch with the filled cells on the right hand.
const full = (x: number, y: number) => x >= 0 && y >= 0 && x < CELLS && y < CELLS && on[y * CELLS + x] === 1;
const next = new Map<string, Point[]>();
const edge = (a: Point, b: Point) => next.set(String(a), [...(next.get(String(a)) ?? []), b]);
for (let y = 0; y < CELLS; y++)
  for (let x = 0; x < CELLS; x++) {
    if (!full(x, y)) continue;
    if (!full(x, y - 1)) edge([x, y], [x + 1, y]);
    if (!full(x + 1, y)) edge([x + 1, y], [x + 1, y + 1]);
    if (!full(x, y + 1)) edge([x + 1, y + 1], [x, y + 1]);
    if (!full(x - 1, y)) edge([x, y + 1], [x, y]);
  }
const loops: Point[][] = [];
for (const [key, ends] of next)
  while (ends.length) {
    const loop: Point[] = [key.split(',').map(Number) as Point];
    let to = ends.pop()!;
    while (String(to) !== key) {
      loop.push(to);
      to = next.get(String(to))!.pop()!;
    }
    loops.push(loop);
  }
const area = (loop: Point[]) => (loop.reduce((sum, [x, y], i) => sum + x * loop[(i + 1) % loop.length][1] - loop[(i + 1) % loop.length][0] * y, 0) / 2) * cell * cell;
const away = ([x, y]: Point, [ax, ay]: Point, [bx, by]: Point) => {
  const long = Math.hypot(bx - ax, by - ay);
  return long ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / long : Math.hypot(x - ax, y - ay);
};
function simpler(line: Point[], slack: number): Point[] {
  if (line.length < 3) return line;
  let far = 0,
    where = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const d = away(line[i], line[0], line.at(-1)!);
    if (d > far) [far, where] = [d, i];
  }
  if (far <= slack) return [line[0], line.at(-1)!];
  return [...simpler(line.slice(0, where + 1), slack).slice(0, -1), ...simpler(line.slice(where), slack)];
}
// Her own shape only: no holes, and no speck smaller than a pixel.
const path = loops
  .filter((loop) => area(loop) > 0.6)
  .map((loop) => {
    const start = loop.reduce((best, [x], i) => (x < loop[best][0] ? i : best), 0);
    const turned = [...loop.slice(start), ...loop.slice(0, start)];
    const far = (q: Point) => Math.hypot(q[0] - turned[0][0], q[1] - turned[0][1]);
    const half = turned.reduce((best, q, i) => (far(q) > far(turned[best]) ? i : best), 0);
    const line = [...simpler(turned.slice(0, half + 1), SLACK / cell).slice(0, -1), ...simpler([...turned.slice(half), turned[0]], SLACK / cell).slice(0, -1)];
    const round = line.map(([x, y]): Point => [Math.round(x * cell * 10) / 10, Math.round(y * cell * 10) / 10]);
    return 'M' + round.filter((q, i) => !i || String(q) !== String(round[i - 1])).map(([x, y]) => `${x} ${y}`).join('L') + 'Z';
  })
  .join('');
console.log(`export const markScale = ${scale};`);
console.log(`export const markOffset: [number, number] = [${off.join(', ')}];`);
console.log(`export const windfallMark =\n  '${path}';`);
