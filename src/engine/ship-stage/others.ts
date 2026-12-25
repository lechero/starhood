import { Group, InstancedMesh, Matrix4, Mesh, type Object3D, type Texture } from 'three';
import { anyShip, type AnyShip } from '../any-ship';
import type { ShipSource } from '../company';
import type { Hollows } from '../finish/hollows';
import { unitsPerMetre } from '../fitting/mount';
import type { Row } from './shown';

// The other ships in the picture of one ship: moored to her, in her hangar or
// in formation behind her. Each kind loads when it is first asked for, and a
// dozen of a kind share one mesh.

/** A formation of more ships than this is one draw call, without the guns nobody could make out. */
const FEW = 12;

/** Whatever stands in the sun throws a shadow and takes one. */
export function sunlit<T extends Object3D>(thing: T) {
  thing.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
  });
  return thing;
}

export function others(metres: number, dot: Texture) {
  // The plating of a small guest is as large as on her host.
  const grain = unitsPerMetre(metres),
    known = new Map<unknown, Promise<AnyShip | undefined>>(),
    here: AnyShip[] = [],
    crowds: InstancedMesh[] = [];
  let shade: Hollows | undefined,
    dead = false;

  async function fetch(source: ShipSource) {
    const guest = await anyShip(source, dot, grain);
    if (!guest) return undefined;
    if (dead) {
      guest.dispose();
      return undefined;
    }
    if (shade) guest.skin.shade?.(shade);
    here.push(guest);
    return guest;
  }
  function bring(source: ShipSource) {
    // Every kind of source names its ship in its one field.
    const [key] = Object.values(source);
    let found = known.get(key);
    if (!found) {
      known.set(key, (found = fetch(source)));
      found.catch(() => known.delete(key));
    }
    return found;
  }

  /** One of them with her guns, in units of her own. */
  function one(guest: AnyShip, { stripped, lit }: Pick<Row, 'stripped' | 'lit'> = {}, mesh = guest.mesh) {
    const ship = new Mesh(mesh, guest.skin);
    if (guest.guns && !stripped) ship.add(guest.guns());
    sunlit(ship);
    if (guest.lamps && lit) ship.add(guest.lamps.clone());
    return ship;
  }

  return {
    bring,
    one,
    /** A whole row of them, each in her place. */
    async row({ ship, at, roll = 0, yaw = 0, ...how }: Row) {
      const guest = await bring(ship);
      if (!guest || dead) return undefined;
      const root = new Group(),
        scale = guest.metres / metres,
        mesh = guest.flying?.() ?? guest.mesh,
        stand = (thing: Object3D, [x, y, z]: Row['at'][number]) => {
          thing.position.set(x, y, z);
          thing.rotation.set(roll, 0, yaw, 'ZYX');
          thing.scale.setScalar(scale);
          return thing;
        };
      if (at.length <= FEW) return root.add(...at.map((place) => stand(one(guest, how, mesh), place)));
      const crowd = sunlit(new InstancedMesh(mesh, guest.skin, at.length)),
        spot = new Group();
      at.forEach((place, i) => {
        stand(spot, place).updateMatrix();
        crowd.setMatrixAt(i, new Matrix4().copy(spot.matrix));
        if (guest.lamps && how.lit) root.add(stand(guest.lamps.clone(), place));
      });
      crowds.push(crowd);
      return root.add(crowd);
    },
    /** Whoever lies in a dock lies in the shade of the dock. */
    shade(map: Hollows) {
      shade = map;
      for (const { skin } of here) skin.shade?.(map);
    },
    /** Those that can go dark do, together with her. */
    hide(quiet: number, hum: number) {
      for (const guest of here) guest.hide?.(quiet, hum);
    },
    /** The clock of those that fade in and out of this space. */
    tick(clock: number) {
      for (const { skin } of here) if (skin.live) skin.live.time.value = clock;
    },
    dispose() {
      dead = true;
      for (const crowd of crowds) crowd.dispose();
      for (const guest of here) guest.dispose();
    },
  };
}
export type Others = ReturnType<typeof others>;
