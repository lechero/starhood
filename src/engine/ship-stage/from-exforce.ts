import { InstancedMesh, Mesh, type BufferGeometry } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { exforceShip, type ExforceShip } from '../exforce-fleet';
import { finishOf } from '../exforce/finish';
import { loadHull } from '../exforce/load';
import { muzzlesOf, type Armament, type Pose, type ShipModel, type State } from '../exforce/model';
import { salvoDuration, type Profile } from '../fleet-arsenal';
import { firingRange } from '../fleet-range';
import type { Guns, ShownLook, ShownShip } from './shown';

// The ships of Expeditionary Force, for the stage.

/** Stand each barrel's shots a little apart and end inside the display. */
export function broadside(guns: Armament, muzzles: readonly Vec3[]) {
  // Forty barrels would be forty targets. Every bank keeps some of its guns.
  const step = Math.max(1, Math.ceil(muzzles.length / 16)),
    firing = muzzles.filter((_, i) => Math.floor(i / 2) % step === 0),
    volleys = Math.min(guns.volleys ?? 4, 5);
  const profile: Profile = {
    name: guns.name,
    bolt: guns.bolt,
    color: guns.color,
    volleys,
    cycle: Math.min(1.2, 3.9 / volleys),
    gap: Math.min(guns.gap ?? 0.11, 1.1 / firing.length),
    speed: guns.bolt === 'rail' ? 530 : 470,
    range: 214,
    size: 0.92,
  };
  return { profile, ports: firing.map((muzzle, order) => ({ muzzle, angle: 0, order })) };
}

function gunsOf({ guns }: ShipModel, metres: number, own: BufferGeometry): Guns | undefined {
  const muzzles = muzzlesOf(own);
  if (!guns || !muzzles.length) return undefined;
  const [[x, y, z]] = muzzles;
  return {
    label: `${guns.name} · ${muzzles.length} ${muzzles.length === 1 ? 'gun' : 'guns'}`,
    display(dot, plain) {
      const { profile, ports } = broadside(guns, muzzles),
        range = firingRange(profile, ports, 1, dot, plain);
      return {
        root: range.root,
        seconds: salvoDuration,
        far: [84, 0, 1, -0.23, 0.86, 940],
        near: [x - 14, -Math.abs(y), z, 0.66, 1.14, metres > 500 ? 120 : 210],
        update: (time) => range.update(time),
        dispose() {
          const effects = new Set<Mesh>();
          range.root.traverse((node) => {
            if (node instanceof Mesh) effects.add(node);
          });
          for (const mesh of effects) {
            mesh.geometry.dispose();
            for (const material of [mesh.material].flat()) material.dispose();
            if (mesh instanceof InstancedMesh) mesh.dispose();
          }
        },
      };
    },
  };
}

/** A state of the model file as a look. What hangs free in it is company. */
const lookFrom = ({ shot, geometry, cargo, ...state }: State): ShownLook => ({
  ...state,
  pose: shot?.pose,
  shape: geometry,
  company: cargo?.map(({ ship, at, roll, yaw }) => ({ ship: { exforce: exforceShip(ship)! }, at: [at], roll, yaw })),
});

/** The first look is always the ship as she is first seen. A model that names only what changes gets one for that. */
export function looksFrom({ states = [], still }: Pick<ShipModel, 'states' | 'still'>, category: ExforceShip['category']) {
  const looks = states.map(lookFrom),
    // A state with a name and nothing else is that ship already.
    named = !states.length || Object.keys(states[0]).every((key) => key === 'id' || key === 'label');
  if (named) return looks;
  return [{ id: 'still', label: still ?? (category === 'Ships' ? 'Under way' : 'In flight') }, ...looks];
}

export async function fromExforce({ hull, name, species, category, metres }: ExforceShip): Promise<ShownShip> {
  const model = await loadHull(hull);
  return {
    name,
    metres,
    skin: finishOf(model, metres),
    fades: !!model.skin?.phase,
    shape: model.geometry,
    lamps: { places: model.drives.map(([y, z, size, x = -201, alone]) => [y, z, size, x, alone]), color: model.glow },
    views: model.close.map(({ label, pose }): { label: string; pose: Pose } => ({ label, pose })),
    looks: looksFrom(model, category),
    guns: (own) => gunsOf(model, metres, own),
    moving: model.moving,
    bays: model.bays,
    clamp: model.clamp,
    docked: model.docked,
    world: species,
    jumps: true,
    sleeps: false,
    hides: false,
  };
}
