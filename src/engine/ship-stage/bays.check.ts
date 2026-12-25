import { BufferAttribute, BufferGeometry, Group, InstancedMesh, Matrix4, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { entryOf } from '../encyclopedia';
import { socket } from '../exforce/clamps';
import { berth, clampMesh, type Bay } from '../exforce/docking';
import { aboard } from '../exforce/model';
import { clutter } from '../finish/clutter';
import { hollows } from '../finish/hollows';
import { partsGeometry } from '../fitting/mount';
import { libraryHulls, type LibraryId } from '../library';
import { libraryHull } from '../library-hulls';
import { blockedLeg, floorUnder, keepOf, overlap, roomIsFree, wallsAbout } from './bay-room';
import { firstGuest, takesOf } from './docks';
import { baysOf, fromLibrary, looksFrom } from './from-library';
import type { ShownLook } from './shown';

// What must be true of every bay of a library ship. Each fleet has a test file
// of its own that calls this, so that the two run side by side.

const guests = new Map<string, Promise<{ mesh: BufferGeometry; metres: number }>>();
/** A ship or craft as she comes to dock. */
export function guestOf(id: string) {
  const hull = libraryHull(id)!;
  if (!guests.has(id)) guests.set(id, hull.load().then((built) => ({ mesh: built.geometry(), metres: hull.metres })));
  return guests.get(id)!;
}
const kindOf = (id: string): Bay['kind'] => (entryOf(id)?.category === 'Small craft' ? 'pad' : 'clamp');
/** Why a guest fits in none of these bays, or nothing if one of them takes her. */
async function refused(bays: readonly Bay[], id: string) {
  const guest = await guestOf(id),
    rests = bays.filter(({ kind }) => kind === kindOf(id)).map((bay) => berth(bay, guest));
  if (rests.some((rest) => !('refused' in rest))) return '';
  return rests.map((rest) => ('refused' in rest ? rest.refused : ''))[0] ?? 'no bay for a ' + kindOf(id);
}

/** All the bays she can show, whatever the look. */
export const allBays = (id: LibraryId) => {
  const hull = libraryHull(id)!;
  return [...baysOf(hull), ...looksFrom(hull).flatMap((look) => look.bays ?? [])];
};

/** Every piece of clutter as one more wall. */
function flat(group: Group): BufferGeometry[] {
  const at = new Matrix4();
  const things = group.children.filter((thing) => thing instanceof InstancedMesh) as InstancedMesh<BufferGeometry>[];
  return things.map((thing) => {
    const one = thing.geometry.toNonIndexed().attributes.position.array,
      all = new Float32Array(one.length * thing.count),
      p = new Vector3();
    for (let i = 0, n = 0; i < thing.count; i++) {
      thing.getMatrixAt(i, at);
      for (let j = 0; j < one.length; j += 3, n += 3) {
        p.set(one[j], one[j + 1], one[j + 2]).applyMatrix4(at);
        [all[n], all[n + 1], all[n + 2]] = [p.x, p.y, p.z];
      }
    }
    return new BufferGeometry().setAttribute('position', new BufferAttribute(all, 3));
  });
}

/** `tooLarge` names the craft of the books that fit in no bay of their own ship, and why. */
export function checkBays(hosts: readonly LibraryId[], tooLarge: Partial<Record<LibraryId, Record<string, string>>> = {}) {
  describe.each(hosts)('bays of %s', (id) => {
    const hull = libraryHull(id)!,
      { metres, ship } = hull;

    it('are free, and so is the way in', async () => {
      const built = await hull.load(),
        parts = partsGeometry(ship.frame, ship.standard);
      const check = (bays: readonly Bay[], shape: BufferGeometry, where: string) => {
        const deep = 7 + socket({ reach: Math.max(0, ...bays.map(({ reach = 0 }) => reach)) });
        expect(new Set(bays.map((bay) => bay.id)).size, where).toBe(bays.length);
        expect(new Set(bays.map((bay) => bay.name)).size, where).toBe(bays.length);
        for (const [i, bay] of bays.entries()) {
          const walls = wallsAbout(parts ? [shape, parts] : [shape], bay, metres),
            name = `${bay.name}, ${where}`;
          expect(roomIsFree(walls, bay), name).toBe(true);
          expect(blockedLeg(walls, bay, metres), `the way to ${name}`).toBe(-1);
          // A craft stands on a floor, and a clamp has something to stand in.
          const floor = floorUnder(walls);
          if (bay.kind === 'pad') expect(Math.abs(floor), `the floor of ${name}`).toBeLessThan(0.4);
          else expect(floor, `the deck under ${name}`).toBeLessThan(deep);
          for (const other of bays.slice(i + 1)) expect(overlap(bay, other, metres), `${name} and ${other.name}`).toBe(false); // prettier-ignore
        }
      };
      const own = baysOf(hull);
      if (own.length) check(own, (built.cage ?? built.geometry)(), 'as built');
      for (const look of looksFrom(hull)) if (look.bays?.length) check(look.bays, await look.shape!(), look.label);
    }, 30_000);

    it('stay clear of what stands on her plating', async () => {
      const shown = await fromLibrary(id),
        { bays = [], skin, parts } = shown;
      if (shown.clutter && bays.length) {
        const root = new Group().add(new Mesh(shown.shape(), skin));
        if (parts) root.add(parts.root);
        const [body] = root.children as [Mesh<BufferGeometry>];
        const things = flat(clutter(body.geometry, hollows(root, skin), metres, shown.clutter, skin, undefined, keepOf(bays, metres))); // prettier-ignore
        for (const bay of bays) {
          const walls = wallsAbout(things, bay, metres);
          expect(roomIsFree(walls, bay), bay.name).toBe(true);
          expect(blockedLeg(walls, bay, metres), `the way to ${bay.name}`).toBe(-1);
        }
      }
      parts?.dispose();
      skin.dispose();
    }, 30_000);

    it('take her usual guest, those who lie in them and those she carries', async () => {
      const shown = await fromLibrary(id),
        { looks, clamp } = shown;
      const { ships, craft } = takesOf(shown),
        guest = firstGuest(shown);
      expect(ships || craft).toBe(true);
      expect(guest).toBe(hull.spec.guest);
      expect(await refused(allBays(id), guest), guest).toBe('');
      for (const look of [undefined, ...looks.slice(1)] as (ShownLook | undefined)[]) {
        const { bays, docked } = aboard(shown, look);
        if (bays.some(({ kind }) => kind === 'clamp'))
          expect(clampMesh(clamp!, bays, metres).attributes.position.array.every(Number.isFinite)).toBe(true);
        for (const [place, name] of Object.entries(docked)) {
          const bay = bays.find((b) => b.id === place);
          expect(bay, `${place} in ${look?.label}`).toBeDefined();
          expect(await refused([bay!], name), `${name} in ${place}`).toBe('');
        }
      }
      // Those that her page says she carries, and those whose page says that they live with her.
      const aboardHer = [
        ...(entryOf(id)?.links ?? []).filter((link) => link.as === 'carries').map((link) => link.to),
        ...libraryHulls.filter((other) => entryOf(other)?.links?.some((link) => link.as === 'based at' && link.to === id)),
      ].filter((other) => libraryHull(other));
      const misfits = Object.fromEntries(
        (await Promise.all(aboardHer.map(async (other) => [other, await refused(allBays(id), other)]))).filter(([, why]) => why),
      );
      expect(misfits).toEqual(tooLarge[id] ?? {});
      shown.parts?.dispose();
      shown.skin.dispose();
    }, 30_000);
  });
}
