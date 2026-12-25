import {
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type ShaderMaterial,
} from 'three';
import { libraryHull } from '../library-hulls';
import type { HullSpec } from '../new-species/spec';

// The few things about a ship that move while somebody looks at her: a ball
// that turns in its cage, a bad lamp, and small craft that come and go. With
// reduced motion none of them does, and nothing is missing from the picture.

/** Radians a second of what turns inside, and units a second of a small craft. */
const TURNS = 0.09,
  FLIES = 5;

export function alive(
  spec: HullSpec,
  metres: number,
  inner: BufferGeometry | undefined,
  skin: ShaderMaterial,
  wake: () => void,
) {
  // prettier-ignore
  const { flickers, lanes } = spec.alive ?? {},
    root = new Group(),
    core = inner && new Mesh(inner, skin);
  if (core) root.add(core);
  let craft: InstancedMesh<BufferGeometry> | undefined,
    clock = 0,
    dead = false;
  const guest = lanes && libraryHull(lanes.hull);
  const place = new Matrix4(),
    spot = new Vector3(),
    size = new Vector3(),
    turn = new Quaternion(),
    ahead = new Vector3(1, 0, 0);
  const ways = (lanes?.ways ?? []).map(([a, b]) => {
    const [from, to] = [new Vector3(...a), new Vector3(...b)];
    return { from, to, long: from.distanceTo(to), way: to.clone().sub(from).normalize() };
  });
  function fly() {
    if (!craft || !guest) return;
    ways.forEach(({ from, to, long, way }, i) => {
      const t = (clock * FLIES + i * 0.37 * long) % long;
      // She comes out of the dark and goes into it again.
      const near = Math.min(1, t / 12, (long - t) / 12);
      turn.setFromUnitVectors(ahead, way);
      place.compose(spot.lerpVectors(from, to, t / long), turn, size.setScalar((guest.metres / metres) * near));
      craft!.setMatrixAt(i, place);
    });
    craft.instanceMatrix.needsUpdate = true;
  }
  void guest?.load().then((built) => {
    if (dead) return;
    craft = new InstancedMesh(built.geometry(), skin, ways.length);
    craft.frustumCulled = false;
    root.add(craft);
    fly();
    wake();
  });
  return {
    root,
    update(dt: number) {
      clock += dt;
      if (core) core.rotation.x = clock * TURNS;
      if (flickers) skin.uniforms.flicker.value = clock;
      fly();
    },
    dispose() {
      dead = true;
      inner?.dispose();
      craft?.geometry.dispose();
      craft?.dispose();
    },
  };
}
