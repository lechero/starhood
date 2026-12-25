import { MeshBasicMaterial, Texture } from 'three';
import { expect, it } from 'vitest';
import { makeCapital } from '../capital-model';
import { capitals } from '../capitals';
import { wornParts } from './worn';

const gun = { fit: { deck: 'chain-gun' } };
const names = (root: { children: { children: { name: string }[] }[] }) =>
  root.children.flatMap((parts) => parts.children.map((mesh) => mesh.name));

it('draws only what a yard has added, and only when that changes', () => {
  const worn = wornParts('vigil', new MeshBasicMaterial());
  worn.dress(undefined);
  expect(worn.root.children).toHaveLength(0);
  worn.dress(gun);
  expect(names(worn.root)).toEqual(['Chain gun', 'Chain gun, barrels']);
  const [before] = worn.root.children;
  worn.dress(gun);
  expect(worn.root.children[0]).toBe(before);
  worn.dress({ fit: { deck: null } });
  expect(names(worn.root)).toEqual([]);
  worn.dress(undefined);
  expect(worn.root.children).toHaveLength(0);
});

it('arms the leader of a class and leaves her sisters as built', () => {
  const dot = new Texture();
  const find = (unit: boolean) => capitals.find((c) => c.hull === 'vigil' && !!c.unit === unit);
  const parts = (unit: boolean) => {
    const ship = find(unit);
    if (!ship) return;
    const model = makeCapital(ship, dot);
    model.dress(gun);
    const found = model.root.getObjectByName('Chain gun');
    model.dispose();
    return !!found;
  };
  expect(parts(false)).toBe(true);
  if (find(true)) expect(parts(true)).toBe(false);
});
