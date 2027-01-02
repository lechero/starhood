import {
  BoxGeometry,
  BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  ShaderLib,
  Vector3,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from 'three';
import { describe, expect, it } from 'vitest';
import { blackShip, type BlackShipHull } from '../black-ship-fleet';
import { libraryHull } from '../library-hulls';
import { newSpecies, type NewSpeciesHull } from '../new-species-fleet';
import { clutter, clutters } from './clutter';
import { finishMaterial, type Finish } from './finish';
import { hollows } from './hollows';

const skin = new MeshBasicMaterial();
/** A hull of plain boxes, painted gray and unlit. */
function boxes(...sizes: { size: [number, number, number]; at?: [number, number, number] }[]) {
  const root = new Group();
  for (const { size, at = [0, 0, 0] } of sizes) {
    const geometry = new BoxGeometry(...size).translate(at[0], at[1], at[2]),
      count = geometry.getAttribute('position').count;
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(3 * count).fill(0.3), 3));
    geometry.setAttribute('glow', new BufferAttribute(new Float32Array(count), 1));
    root.add(new Mesh(geometry, skin));
  }
  return { root, geometry: (root.children[0] as Mesh<BoxGeometry>).geometry };
}
const things = (group: Group) =>
  group.children.flatMap((child) => {
    const mesh = child as InstancedMesh;
    return Array.from({ length: mesh.count }, (_, i) => {
      const at = new Matrix4();
      mesh.getMatrixAt(i, at);
      return { kind: mesh.name, at: new Vector3().setFromMatrixPosition(at), size: at.getMaxScaleOnAxis(), matrix: at };
    });
  });

describe('the shade map of a hull', () => {
  const { root } = boxes({ size: [400, 40, 40] });
  const map = hollows(root, skin);
  it('knows the hull from the space round it', () => {
    const up = new Vector3(0, 0, 1);
    expect(map.open(new Vector3(0, 0, 20), up, 3)).toBe(true);
    // Under the plating, and in the middle, where no space can reach.
    expect(map.open(new Vector3(0, 0, 20), up, -3)).toBe(false);
    expect(map.open(new Vector3(0, 0, 0), up, 0)).toBe(false);
  });
  it('covers the hull and leaves out what wears another material', () => {
    const { root: two } = boxes({ size: [400, 40, 40] });
    two.add(new Mesh(new BoxGeometry(4000, 10, 10), new MeshBasicMaterial()));
    const same = hollows(two, skin);
    expect(same.size.x).toBeCloseTo(map.size.x, 5);
    expect(map.size.x).toBeGreaterThan(400);
    expect(map.size.x).toBeLessThan(470);
  });
  it('is the same for a root that is moved and scaled', () => {
    const { root: other } = boxes({ size: [400, 40, 40] });
    other.scale.setScalar(0.001);
    other.position.set(5, 6, 7);
    expect(hollows(other, skin).size.x).toBeCloseTo(map.size.x, 3);
  });
});

describe('what stands on a hull', () => {
  const { root, geometry } = boxes({ size: [400, 60, 50] });
  const map = hollows(root, skin);
  const list = things(clutter(geometry, map, 1000, clutters.navy, skin));
  it('stands on the plating, upright and clear of the edges', () => {
    expect(list.length).toBeGreaterThan(200);
    for (const { at, size, matrix } of list) {
      const gap = [200 - Math.abs(at.x), 30 - Math.abs(at.y), 25 - Math.abs(at.z)];
      expect(Math.min(...gap.map(Math.abs))).toBeLessThan(1e-3);
      const up = new Vector3().setFromMatrixColumn(matrix, 2).normalize();
      expect(up.dot(at.clone().add(up)) > up.dot(at)).toBe(true);
      expect(Math.max(...[up.x, up.y, up.z].map(Math.abs))).toBeCloseTo(1, 3);
      expect(size).toBeLessThan(400 / 26 + 0.01);
    }
  });
  it('is never turned inside out, on either side of the keel', () => {
    for (const { matrix } of list) expect(matrix.determinant()).toBeGreaterThan(0);
  });
  it('stands on both sides alike', () => {
    const off = list.filter(({ at }) => at.y > 16);
    const twins = off.filter(({ at, kind }) =>
      list.some((o) => o.kind === kind && o.at.distanceTo(new Vector3(at.x, -at.y, at.z)) < 0.01),
    );
    expect(twins.length / off.length).toBeGreaterThan(0.9);
  });
  it('comes out the same every time', () => {
    const again = things(clutter(geometry, map, 1000, clutters.navy, skin));
    expect(again.map(({ at }) => at.toArray())).toEqual(list.map(({ at }) => at.toArray()));
  });
  it('keeps off lamps', () => {
    const lit = boxes({ size: [400, 60, 50] });
    const glow = lit.geometry.getAttribute('glow');
    for (let i = 0; i < glow.count; i++) glow.setX(i, 1);
    expect(things(clutter(lit.geometry, hollows(lit.root, skin), 1000, clutters.navy, skin))).toHaveLength(0);
  });
  it('holds to the number it is given', () => {
    expect(things(clutter(geometry, map, 1000, clutters.navy, skin, 100)).length).toBeLessThanOrEqual(101);
  });
});

/** What the graphics card gets for a ship. */
function shaderOf(marks: Partial<Finish>) {
  const { vertexShader, fragmentShader } = ShaderLib.physical,
    shader = { uniforms: {}, vertexShader, fragmentShader } as WebGLProgramParametersWithUniforms;
  finishMaterial({ metres: 800, ...marks }).onBeforeCompile(shader, undefined as unknown as WebGLRenderer);
  return shader;
}
it('looks for the shade outside a hull whose faces are wound either way, before three does', () => {
  const turned = 'transformedNormal=-transformedNormal;',
    { vertexShader } = shaderOf({ loose: true });
  expect(vertexShader).toContain(turned);
  expect(vertexShader.indexOf(turned)).toBeLessThan(vertexShader.indexOf('#include <shadowmap_vertex>'));
  // The light on the face itself has read the normal by then.
  expect(vertexShader.indexOf(turned)).toBeGreaterThan(vertexShader.indexOf('#include <normal_vertex>'));
  expect(shaderOf({}).vertexShader).not.toContain(turned);
});

describe('the marks on a ship', () => {
  const signs = { scarred: 'burnt', hides: 'ripple', flickers: 'floor(position/9.)' } as const;
  it('costs a ship nothing that she does not have', () => {
    const { vertexShader, fragmentShader } = shaderOf({});
    for (const sign of Object.values(signs)) expect(vertexShader + fragmentShader).not.toContain(sign);
  });
  it.each(Object.entries(signs))('draws a ship that is %s', (mark, sign) => {
    const { vertexShader, fragmentShader, uniforms } = shaderOf({ [mark]: true });
    expect(vertexShader + fragmentShader).toContain(sign);
    for (const name of ['wounds', 'quiet', 'flicker']) expect(uniforms).toHaveProperty(name);
  });
});

it('gives every ship of The Black Ship a coat', () => {
  const lit = new Set<string>();
  for (const id of Object.keys(blackShip) as BlackShipHull[]) {
    const hull = libraryHull(id);
    if (!hull) continue;
    const { fleet } = blackShip[id];
    expect(hull.coat.worn, id).toBeGreaterThanOrEqual(0);
    if (hull.coat.lamps) lit.add(fleet);
    // Nothing shows on a black hull, and nothing stands on her.
    if (fleet === 'black') expect(hull.coat).toMatchObject({ lamps: 0, worn: 0 });
    if (fleet === 'black' || fleet === 'drazzan') expect(hull.coat.clutter, id).toBeUndefined();
  }
  expect(lit.has('black') || lit.has('drazzan')).toBe(false);
  expect(lit.size).toBeGreaterThan(5);
});

it('gives every ship of The New Species a coat', () => {
  for (const id of Object.keys(newSpecies) as NewSpeciesHull[]) {
    const coat = libraryHull(id)!.coat;
    expect(coat?.clutter, id).toBeDefined();
    // Our own choice: the Omni Union lights nothing outside.
    if (newSpecies[id].fleet === 'omni-union') expect(coat?.lamps).toBe(0);
  }
});
