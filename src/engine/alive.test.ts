import { InstancedMesh, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { finishMaterial } from './finish/finish';
import { libraryHull } from './library-hulls';
import { alive } from './alive';
import { hulls } from './black-ship/hulls';
import { cage, geometry, inner } from './black-ship/ur-diviner';

const settled = () => new Promise((done) => setTimeout(done, 0));

describe('what moves about a ship', () => {
  it('splits the Ur Diviner ship into a ball and a cage with nothing lost', () => {
    const count = (g: ReturnType<typeof geometry>) => (g.index?.count ?? g.attributes.position.count) / 3;
    expect(count(cage()) + count(inner())).toBe(count(geometry()));
  });

  it('turns the ball about the keel and leaves the lamps alone', () => {
    const skin = finishMaterial({ metres: 1000 }),
      { spec, metres } = libraryHull('tbs-ur-diviner')!;
    const life = alive(spec, metres, inner(), skin, () => {});
    life.update(2);
    const turn = life.root.children[0].rotation;
    expect(turn.x).toBeGreaterThan(0.1);
    expect([turn.y, turn.z]).toEqual([0, 0]);
    expect(skin.uniforms.flicker.value).toBe(0);
    life.dispose();
  });

  it('starts the clock of the bad lamps only when she is looked at', () => {
    const skin = finishMaterial({ metres: 1000 }),
      { spec, metres } = libraryHull('tbs-pirate-heavy-freighter')!;
    const life = alive(spec, metres, undefined, skin, () => {});
    expect(skin.uniforms.flicker.value).toBe(0);
    life.update(0.5);
    expect(skin.uniforms.flicker.value).toBe(0.5);
    life.dispose();
  });

  it('flies shuttles of true size on their lanes at the Volantis dock', async () => {
    const skin = finishMaterial({ metres: 1000 }),
      { spec, metres } = libraryHull('tbs-volantis-dock')!;
    const life = alive(spec, metres, undefined, skin, () => {});
    await hulls['tbs-passenger-shuttle']!.load();
    await settled();
    const craft = life.root.children[0] as InstancedMesh,
      ways = spec.alive!.lanes!.ways;
    expect(craft.count).toBe(ways.length);
    const at = new Matrix4(),
      size = new Vector3();
    const largest = libraryHull('tbs-passenger-shuttle')!.metres / metres;
    for (let step = 0; step < 200; step++) {
      life.update(0.7);
      for (const [i, [from, to]] of ways.entries()) {
        craft.getMatrixAt(i, at);
        const place = new Vector3().setFromMatrixPosition(at),
          [a, b] = [new Vector3(...from), new Vector3(...to)];
        expect(place.distanceTo(a) + place.distanceTo(b)).toBeCloseTo(a.distanceTo(b), 3);
        expect(size.setFromMatrixScale(at).x).toBeLessThanOrEqual(largest * 1.001);
      }
    }
    life.dispose();
  });
});
