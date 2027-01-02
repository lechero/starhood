// Run with node --import tsx scripts/windfall-views.ts <output directory> [name=engine/line:tier,line:tier ...] [view ...].
// An engine with a number behind it, as lantern+2, has been worked up as many steps.
// Draws Windfall as she looks with an engine and with what a yard has fitted,
// without a renderer: one picture for each look from each side. 'all:3' stands
// for every line at that tier.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BufferAttribute, BufferGeometry, Matrix4, Mesh, Texture, Vector3, type Material, type Object3D } from 'three';
import { engineIds, type EngineId } from '../src/lib/uncharted/types';
import windfall from '../src/engine/uncharted/windfall';
import { dressLines, lateLines, showWindfall, type WindfallLook } from '../src/engine/uncharted/windfall-look';
import { draw, views as square, type View } from './model-views';

const from = (x: number, y: number, z: number): View => {
  const toward = new Vector3(x, y, z).normalize(),
    right = new Vector3(0, 0, 1).cross(toward).normalize();
  return { toward, right, up: toward.clone().cross(right).normalize() };
};
const views: Record<string, View> = { ...square, quarter: from(-1, 0.9, 0.55), under: from(-0.8, 0.9, -0.7), bowquarter: from(1, 0.9, 0.5), starboard: from(-0.7, -1, 0.5) };
const [out, ...rest] = process.argv.slice(2);
if (!out) throw new Error('Usage: node --import tsx scripts/windfall-views.ts <output directory> [name=engine/line:tier,... ...] [view ...]');
const wanted = rest.filter((word) => word in views),
  looks = rest.filter((word) => word.includes('='));

const seen = (o: Object3D): boolean => o.visible && (!o.parent || seen(o.parent));
/** All she shows, as one shape in the units of her class hull. */
function whole(look: WindfallLook, burning: boolean) {
  showWindfall(look);
  const she = windfall.make(new Texture());
  she.chart(false);
  she.bells?.(burning ? 1 : 0);
  she.ship.updateMatrixWorld(true);
  const into = she.ship.children[0].matrixWorld.clone().invert(),
    parts = { position: [] as number[], normal: [] as number[], color: [] as number[], glow: [] as number[] },
    index: number[] = [];
  she.ship.traverse((o) => {
    if (!(o instanceof Mesh) || !seen(o) || !o.geometry.attributes.glow || (o.material as Material).transparent) return;
    const m = new Matrix4().multiplyMatrices(into, o.matrixWorld),
      at = o.geometry.clone().applyMatrix4(m) as BufferGeometry,
      base = parts.position.length / 3;
    for (const name of ['position', 'normal', 'color', 'glow'] as const) for (const v of at.attributes[name].array) parts[name].push(v);
    const own = at.index;
    for (let i = 0; i < (own?.count ?? at.attributes.position.count); i++) index.push(base + (own ? own.getX(i) : i));
  });
  const g = new BufferGeometry();
  for (const [name, each] of [['position', 3], ['normal', 3], ['color', 3], ['glow', 1]] as const)
    g.setAttribute(name, new BufferAttribute(new Float32Array(parts[name]), each));
  g.setIndex(index);
  she.dispose();
  return g;
}

await mkdir(out, { recursive: true });
for (const word of looks.length ? looks : engineIds.map((id) => id + '=' + id)) {
  const [name, spec] = word.split('='),
    [hung, list = ''] = spec.split('/'),
    [engine, mark = '0'] = hung.split('+'),
    upgrades: Record<string, number> = {};
  for (const pair of list.split(',').filter(Boolean)) {
    const [line, tier] = pair.split(':');
    for (const id of line === 'all' ? dressLines : [line]) upgrades[id] = Math.min(Number(tier), lateLines.includes(id as 'tanks') ? 4 : 3);
  }
  const shape = whole({ pods: 0, cradles: ['empty', 'empty'], engine: engine as EngineId, mark: Number(mark), upgrades }, true);
  for (const view of wanted.length ? wanted : ['quarter', 'stern', 'port', 'top'])
    await writeFile(join(out, name + '-' + view + '.png'), draw(shape, views[view], [], 10, 4));
}
