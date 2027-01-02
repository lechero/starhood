// Run with node --import tsx scripts/silhouettes.ts [id ...].
// Draws the outline of every ship, boat and living species from its model, for
// the lists and the size charts of the encyclopedia, into
// src/data/encyclopedia/silhouettes.ts, and into src/data/black-ship/ for
// The Black Ship. Ships show their starboard side with
// the bow to the right, and people face you. Run it after a model changes. With
// ids, only those are drawn again and the rest of the file is kept.
import { readdir, writeFile } from 'node:fs/promises';
import { BufferAttribute, BufferGeometry, Group, Mesh, ShapeUtils, Texture, Vector2, Vector3, type Object3D } from 'three';
import { figures } from '../src/components/encyclopedia/scenes/black-ship/figures';
import { peoples } from '../src/data/black-ship/species';
import { builtHulls as blackShips } from '../src/engine/black-ship/hulls';
import { explorerGeometry } from '../src/engine/aurora/fittings';
import { auroraMaterial } from '../src/engine/aurora/mesh';
import { roundGeometry } from '../src/engine/aurora/ordnance';
import { makePetrel } from '../src/engine/aurora/petrel';
import { capitals, craft } from '../src/engine/capital-table';
import { makeCapital } from '../src/engine/capital-model';
import { clampMesh } from '../src/engine/exforce/docking';
import { exforceFleet } from '../src/engine/exforce-fleet';
import { figureMeshes, type Figure } from '../src/engine/exforce/figure';
import type { ShipModel } from '../src/engine/exforce/model';
import { mountParts } from '../src/engine/fitting/mount';
import { hullGeometry } from '../src/engine/hull-material';
import { libraryHull } from '../src/engine/library-hulls';
import { kestrelGeometry, mammothGeometry, miteGeometry } from '../src/engine/mining-vessels';
import { newSpeciesHulls } from '../src/engine/new-species-fleet';
import { pointShip } from '../src/engine/point-ships';
import { makeLark } from '../src/engine/uncharted/lark';
import { spaceNavyGeometry } from '../src/engine/space-navy/hulls';
import { navyGeometry } from '../src/engine/uncharted/navy-ships';
import { makeWren } from '../src/engine/uncharted/wren';
import { outlines as kept } from '../src/data/encyclopedia/outlines';
import { displayDesign, registry, type Class } from '../src/lib/flight/registry';
import { shipModel } from '../src/lib/flight/ship-model';
import { navyIds } from '../src/lib/world/navy';
import { spaceNavyIds } from '../src/lib/world/space-navy';
import { pointShipIds } from '../src/lib/world/point-ships';

type Way = (p: Vector3) => [across: number, up: number];
const side: Way = (p) => [p.x, p.z];
const front: Way = (p) => [p.y, p.z];
type Point = [number, number];

// Every triangle as points on the drawing.
function flat(root: Object3D, way: Way) {
  const out: number[] = [];
  root.updateMatrixWorld(true);
  const p = new Vector3();
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const { position } = (o.geometry as BufferGeometry).attributes;
    const index = (o.geometry as BufferGeometry).index;
    const count = index?.count ?? position.count;
    for (let i = 0; i < count; i++)
      out.push(...way(p.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(o.matrixWorld)));
  });
  return out;
}

// Fill the triangles on a grid 'wide' cells across, with an empty rim.
function mask(points: number[], wide: number) {
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < points.length; i += 2) {
    x0 = Math.min(x0, points[i]);
    x1 = Math.max(x1, points[i]);
    y0 = Math.min(y0, points[i + 1]);
    y1 = Math.max(y1, points[i + 1]);
  }
  const cell = Math.max(x1 - x0, (y1 - y0) / 2) / wide;
  const width = Math.ceil((x1 - x0) / cell) + 4,
    height = Math.ceil((y1 - y0) / cell) + 4;
  const on = new Uint8Array(width * height);
  const X = (i: number) => (points[i] - x0) / cell + 2,
    Y = (i: number) => (y1 - points[i + 1]) / cell + 2;
  for (let t = 0; t < points.length; t += 6) {
    const [ax, ay, bx, by, cx, cy] = [X(t), Y(t), X(t + 2), Y(t + 2), X(t + 4), Y(t + 4)];
    // The edges as well, so that a thin mast does not fall between the cells.
    for (const [px, py, qx, qy] of [[ax, ay, bx, by], [bx, by, cx, cy], [cx, cy, ax, ay]]) {
      const steps = Math.ceil(Math.max(Math.abs(qx - px), Math.abs(qy - py))) || 1;
      for (let s = 0; s <= steps; s++)
        on[Math.floor(py + ((qy - py) * s) / steps) * width + Math.floor(px + ((qx - px) * s) / steps)] = 1;
    }
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-9) continue;
    for (let y = Math.floor(Math.min(ay, by, cy)); y <= Math.max(ay, by, cy); y++)
      for (let x = Math.floor(Math.min(ax, bx, cx)); x <= Math.max(ax, bx, cx); x++) {
        const [px, py] = [x + 0.5, y + 0.5];
        const u = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area,
          v = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area;
        if (u >= 0 && v >= 0 && u + v <= 1) on[y * width + x] = 1;
      }
  }
  return { on, width, height };
}

// Walk round every patch with the filled cells on the right hand.
function outlines({ on, width, height }: ReturnType<typeof mask>) {
  const full = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && on[y * width + x] === 1;
  const next = new Map<string, Point[]>();
  const edge = (a: Point, b: Point) => next.set(String(a), [...(next.get(String(a)) ?? []), b]);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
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
      let at = ends.pop()!;
      while (String(at) !== key) {
        loop.push(at);
        at = next.get(String(at))!.pop()!;
      }
      loops.push(loop);
    }
  return loops;
}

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
const size = (loop: Point[]) =>
  Math.abs(loop.reduce((sum, [x, y], i) => sum + x * loop[(i + 1) % loop.length][1] - loop[(i + 1) % loop.length][0] * y, 0)) / 2;

const wide = 1000;
const most = 1500;
// A path in short steps from the last point, in tenths: "l12-3" and no spaces
// where a sign will do.
function steps(line: Point[]) {
  let [x, y] = line[0];
  let text = `M${x / 10} ${y / 10}l`;
  let first = true;
  for (const [a, b] of line.slice(1)) {
    for (const v of [a - x, b - y]) {
      const n = String(v / 10).replace(/^(-?)0\./, '$1.');
      text += (first || n.startsWith('-') ? '' : ' ') + n;
      first = false;
    }
    [x, y] = [a, b];
  }
  return text + 'z';
}
// The slack grows until the drawing is short enough. For
// people, 'standing' is their height in metres: whatever reaches above it, such
// as an antenna, reaches above the drawing too.
function outline(root: Object3D, way: Way, standing?: number, slack = 1): [number, string] {
  const points = flat(root, way);
  const picture = mask(points, wide);
  const scale = 100 / (picture.width - 4);
  let above = 0,
    tall = (picture.height - 4) * scale;
  if (standing) {
    const xs = points.filter((_, i) => i % 2 === 0);
    const across = xs.reduce((m, x) => Math.max(m, x), -Infinity) - xs.reduce((m, x) => Math.min(m, x), Infinity);
    above = Math.max(0, tall - (100 * standing) / across);
    tall -= above;
  }
  const n = (v: number, less = 0) => Math.round(((v - 2) * scale - less) * 10);
  // The middles of the cell edges make a slope where the corners make stairs.
  const loops = outlines(picture)
    .filter((l) => size(l) > 60)
    .map((l) => l.map(([x, y], i): Point => [(x + l[(i + 1) % l.length][0]) / 2, (y + l[(i + 1) % l.length][1]) / 2]));
  // The corner furthest from the middle is a safe place to start and end.
  const drawn = loops.map((loop) => {
    const start = loop.reduce((best, [x], i) => (x < loop[best][0] ? i : best), 0);
    const turned = [...loop.slice(start), ...loop.slice(0, start)];
    const half = turned.reduce((best, p, i) => (away(p, turned[0], turned[0]) > away(turned[best], turned[0], turned[0]) ? i : best), 0);
    const line = [...simpler(turned.slice(0, half + 1), slack).slice(0, -1), ...simpler([...turned.slice(half), turned[0]], slack).slice(0, -1)];
    const round = line.map(([x, y]): Point => [n(x), n(y, above)]);
    return steps(round.filter((p, i) => !i || String(p) !== String(round[i - 1])));
  });
  const path = drawn.join('');
  if (path.length > (standing ? 2.5 * most : most) && slack < 12) return outline(root, way, standing, slack * 1.25);
  return [Math.round(tall * 10) / 10, path];
}

const only = process.argv.slice(2);
const out: Record<string, [number, string]> = only.length ? { ...kept } : {};
const skin = auroraMaterial();
const holding = (...meshes: BufferGeometry[]) => new Group().add(...meshes.map((g) => new Mesh(g, skin)));
async function add(id: string, make: () => Object3D | Promise<Object3D>, way = side, standing?: number) {
  if (only.length && !only.includes(id)) return;
  try {
    out[id] = outline(await make(), way, standing);
  } catch (error) {
    console.warn(`${id}: ${error instanceof Error ? error.message : error}`);
  }
}

await add('aurora', () => holding(explorerGeometry()));
await add('petrel', () => {
  const petrel = makePetrel(skin);
  petrel.rig(0, 0);
  return petrel.root;
});
// The Magpie's own boats: one with a pod in each bay, as she works, and one with a cabin.
await add('wren', () => {
  const { root, load } = makeWren(skin);
  load('two');
  root.remove(...root.children.filter((part) => !part.visible));
  return root;
});
await add('lark', () => makeLark(skin).root);
for (const id of navyIds) await add(id, () => new Mesh(navyGeometry(id)));
for (const id of spaceNavyIds) await add(id, () => new Mesh(spaceNavyGeometry(id)));
for (const id of pointShipIds) await add(id, () => new Mesh(pointShip(id, 'display').geometry));
for (const [name, geometry] of Object.entries({ kestrel: kestrelGeometry, mammoth: mammothGeometry, mite: miteGeometry }))
  await add(name, () => holding(geometry()));
// A round stands upright in its own model, and flies nose first here.
for (const [id, kind] of [['missile', 'Missiles'], ['torpedo', 'Torpedoes']] as const)
  await add(id, () => holding(roundGeometry(kind).rotateY(Math.PI / 2)));
for (const name of Object.keys(registry) as Class[])
  await add('class-' + name.toLowerCase().replaceAll(' ', '-'), () =>
    holding(hullGeometry(shipModel(displayDesign(name, registry[name].hold), registry[name].paint, 'display'))),
  );
for (const ship of [...capitals, ...craft])
  if (!(ship.hull in out)) await add(ship.hull, () => makeCapital(ship, new Texture()).root);
for (const ship of exforceFleet)
  await add(ship.id, async () => {
    const { model } = (await import(`../src/engine/exforce/hulls/${ship.hull}.ts`)) as { model: ShipModel };
    const root = holding(model.geometry());
    // A moving part is drawn where it belongs on the ship, so it needs no placing.
    for (const part of model.moving ?? []) root.add(new Mesh(part.geometry(), skin));
    if (model.clamp && model.bays) root.add(new Mesh(clampMesh(model.clamp, model.bays, ship.metres), skin));
    return root;
  });
for (const id of [...newSpeciesHulls, ...blackShips])
  await add(id, async () => {
    const hull = libraryHull(id)!;
    const root = holding((await hull.load()).geometry());
    root.add(mountParts(hull.ship.frame, hull.ship.standard, skin).root);
    return root;
  });
for (const file of await readdir(new URL('../src/engine/exforce/figures', import.meta.url))) {
  if (!file.endsWith('.ts') || file.includes('.test.')) continue;
  const id = file.slice(0, -3);
  if (only.length && !only.includes('species/' + id)) continue;
  const { figure } = (await import(`../src/engine/exforce/figures/${file}`)) as { figure: Figure };
  const { clay, extras } = figureMeshes(figure);
  await add('species/' + id, () => holding(...clay, ...(extras ? [extras] : [])), front, figure.height);
}

// A people that is drawn and not sculpted: its flat figure, cut into triangles.
function cut(path: string, metres: number) {
  const out: number[] = [];
  const n = (text: string) => (text.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  for (const piece of path.split('M').slice(1)) {
    const line: Vector2[] = [];
    for (const [, kind, text] of ('M' + piece).matchAll(/([MLCA])([^MLCAZ]*)/g)) {
      const v = n(text);
      if (kind === 'M' || kind === 'L') for (let i = 0; i < v.length; i += 2) line.push(new Vector2(v[i], v[i + 1]));
      else if (kind === 'C')
        for (let i = 0; i < v.length; i += 6) {
          const p = [line.at(-1)!, ...[0, 2, 4].map((k) => new Vector2(v[i + k], v[i + k + 1]))];
          for (let s = 1; s <= 8; s++) {
            const [t, u] = [s / 8, 1 - s / 8];
            const mix = (key: 'x' | 'y') =>
              u ** 3 * p[0][key] + 3 * u * u * t * p[1][key] + 3 * u * t * t * p[2][key] + t ** 3 * p[3][key];
            line.push(new Vector2(mix('x'), mix('y')));
          }
        }
      else {
        // Every arc in a figure is one half of an oval.
        const [rx, ry, turn, , , x, y] = v,
          from = line.at(-1)!.clone(),
          middle = from.clone().add(new Vector2(x, y)).divideScalar(2),
          a = (turn * Math.PI) / 180,
          start = (from.x - middle.x) * Math.cos(a) + (from.y - middle.y) * Math.sin(a) < 0 ? Math.PI : 0;
        for (let s = 1; s <= 16; s++) {
          const at = start + (Math.PI * s) / 16;
          line.push(new Vector2(rx * Math.cos(at), ry * Math.sin(at)).rotateAround(new Vector2(), a).add(middle));
        }
      }
    }
    if (line[0].distanceTo(line.at(-1)!) < 1e-6) line.pop();
    for (const face of ShapeUtils.triangulateShape(line, []))
      for (const i of face) out.push(0, (line[i].x * metres) / 100, (-line[i].y * metres) / 100);
  }
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(out), 3));
}
for (const { id, height } of peoples) {
  await add('species/' + id, () => holding(cut(figures[id].path, height.metres)), front, height.metres);
}

// The Black Ship has a file of its own, so that a production build can leave it out.
const hers = new Set<string>([...blackShips, ...peoples.map(({ id }) => 'species/' + id)]);
async function write(file: string, name: string, mine: (id: string) => boolean) {
  const rows = Object.entries(out)
    .filter(([id]) => mine(id))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, [tall, path]]) => `  '${id}': [${tall}, '${path}'],`);
  const text = `// Written by scripts/silhouettes.ts from the models. Do not edit by hand.
export const ${name}: Record<string, [height: number, path: string]> = {
${rows.join('\n')}
};
`;
  await writeFile(new URL('../src/data/' + file, import.meta.url), text);
  console.log(`${file}: ${rows.length} outlines, ${Math.round(text.length / 1024)} KB`);
}
await write('encyclopedia/silhouettes.ts', 'silhouettes', (id) => !hers.has(id));
await write('black-ship/silhouettes.ts', 'blackShipSilhouettes', (id) => hers.has(id));
