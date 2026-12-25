import { Group, Mesh, Vector3, type BufferGeometry, type Material } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { person } from '../exforce/person';
import { unitsPerMetre } from '../fitting/mount';
import { sunlit } from './others';
import type { ShownLook } from './shown';

/** What a look adds to a hull and what moves on it: a turning ring, a crew on the ramp, a flock behind her. */
export function dressing(
  { moving = [], people = [], swarm = 0 }: Pick<ShownLook, 'moving' | 'people' | 'swarm'>,
  metres: number,
  hull: BufferGeometry,
  skin: Material,
  plain: Material,
) {
  const root = new Group(),
    owned: BufferGeometry[] = [];
  const keep = (mesh: BufferGeometry) => (owned.push(mesh), mesh);
  const movers = moving.map((move) => {
    const part = new Group(),
      mesh = new Mesh(keep(move.geometry()), skin);
    part.position.set(...move.pivot);
    mesh.position.set(...move.pivot).negate();
    root.add(part.add(mesh));
    return { part, move, axis: new Vector3(...move.axis).normalize() };
  });
  if (people.length) {
    const someone = keep(person());
    for (const [i, feet] of people.entries()) {
      const mesh = new Mesh(someone, plain);
      mesh.position.set(...feet);
      mesh.scale.setScalar(unitsPerMetre(metres));
      mesh.rotation.z = i * 2.4 + 0.4;
      root.add(mesh);
    }
  }
  const flock = Array.from({ length: swarm }, (_, i) => {
    const mesh = new Mesh(hull, skin),
      // A loose cone behind the leader. The golden angle keeps them apart.
      ring = 0.62 + 0.34 * Math.sqrt(i + 1),
      turn = i * 2.39996;
    const home: Vec3 = [-430 * ring, Math.cos(turn) * 330 * ring, Math.sin(turn) * 210 * ring];
    root.add(mesh);
    return { mesh, home, pace: 0.35 + 0.05 * (i % 7) };
  });
  sunlit(root);
  return {
    root,
    /** Whether anything moves. */
    lively: movers.length + flock.length > 0,
    turn(time: number) {
      for (const { part, move, axis } of movers) {
        const start = move.offset ?? 0;
        part.quaternion.setFromAxisAngle(
          axis,
          move.sway ? move.sway * Math.sin(time * move.rate + start) : time * move.rate + start,
        );
      }
      for (const [i, { mesh, home, pace }] of flock.entries())
        mesh.position.set(
          home[0] + 12 * Math.sin(time * pace + i),
          home[1] + 9 * Math.cos(time * pace * 1.3 + i * 2),
          home[2] + 9 * Math.sin(time * pace * 0.9 + i * 3),
        );
    },
    dispose() {
      for (const mesh of owned) mesh.dispose();
    },
  };
}
