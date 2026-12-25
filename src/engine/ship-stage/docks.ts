import { Group, Matrix4, Mesh, Vector3, type BufferGeometry, type Material } from 'three';
import type { AnyShip } from '../any-ship';
import { shipOf } from '../company';
import { entryOf } from '../encyclopedia';
import { approach, berth, clampMesh, clampParts, dock, type Bay, type Berthed, type Grip } from '../exforce/docking';
import { aboard, type Pose } from '../exforce/model';
import type { Offer } from '../exhibit';
import { sunlit, type Others } from './others';
import type { ShownLook, ShownShip } from './shown';

// Her clamps and landing places, whoever lies in them, and one guest on her
// way in. A ship of any fleet that lists her bays gets all of it.

type Host = Pick<ShownShip, 'looks' | 'bays' | 'clamp' | 'docked'>;

/** Her looks that have a bay for a guest, the ship as she is first. */
const harbours = (ship: Host, kind: Bay['kind']) =>
  [undefined, ...ship.looks.slice(1)]
    .map((look) => ({ look, bays: aboard(ship, look).bays.filter((bay) => bay.kind === kind && !bay.load) }))
    .filter(({ bays }) => bays.length);

/** What may come in: ships where there are clamps, small craft where there are pads. */
export const takesOf = (ship: Host): Offer['takes'] => ({
  ships: Boolean(ship.clamp) && harbours(ship, 'clamp').length > 0,
  craft: harbours(ship, 'pad').length > 0,
});

/** The one that comes to dock before the reader picks one. */
export function firstGuest(ship: Host) {
  const { ships, craft } = takesOf(ship);
  if (!ships && !craft) return '';
  const known = [...ship.looks.map((look) => look.docked), ship.docked].flatMap((d) => Object.values(d ?? {}));
  return known.find((id) => entryOf(id)?.category === (ships ? 'Ships' : 'Small craft')) ?? (ships ? 'kristang-frigate' : 'dodo');
}

type Arrival = { id: string; bay?: Bay; guest?: AnyShip; rest?: Grip; mesh?: Mesh; parts?: Mesh[] };

export function docks(
  ship: ShownShip,
  others: Others,
  /** Dresses the ship in a look and leaves her bays empty. */
  show: (look: ShownLook | undefined) => Promise<void>,
  tell: (news: Partial<Offer>) => void,
  /** The camera goes to the guest at once. */
  jump: () => void,
  wake: () => void,
) {
  const root = new Group(),
    skin: Material = ship.skin,
    { metres, clamp } = ship,
    drawn: BufferGeometry[] = [];
  let dead = false,
    // Only the latest call counts, for the reader may turn to another look
    // while a guest is still loading.
    visit = 0,
    clamps: Mesh | undefined,
    coming: Arrival | undefined;
  const bring = async (id: string) => {
    const page = entryOf(id),
      source = page && shipOf(page);
    return source && others.bring(source).catch(() => undefined);
  };

  function clear() {
    root.clear();
    clamps?.geometry.dispose();
    clamps = undefined;
    for (const mesh of drawn.splice(0)) mesh.dispose();
  }
  function setClamps(bays: Bay[], grips?: ReadonlyMap<string, Grip>) {
    clamps?.removeFromParent();
    clamps?.geometry.dispose();
    clamps = undefined;
    if (!clamp || !bays.some((bay) => bay.kind === 'clamp')) return;
    clamps = sunlit(new Mesh(clampMesh(clamp, bays, metres, grips), skin));
    root.add(clamps);
  }
  function moor(guest: AnyShip, at?: Matrix4) {
    const mesh = others.one(guest);
    mesh.matrixAutoUpdate = false;
    if (at) mesh.matrix.copy(at);
    root.add(mesh);
    return mesh;
  }

  /** Puts the ships and craft of a look in their bays. */
  async function fill(look: ShownLook | undefined) {
    const mine = ++visit;
    coming = undefined;
    clear();
    const { bays, docked } = aboard(ship, look);
    setClamps(bays);
    const grips = new Map<string, Berthed>();
    await Promise.all(
      Object.entries(docked).map(async ([id, name]) => {
        const bay = bays.find((b) => b.id === id),
          guest = await bring(name);
        if (!bay || !guest || dead || mine !== visit) return;
        const rest = dock(bay, metres, guest);
        if ('refused' in rest) return;
        moor(guest, rest.matrix);
        grips.set(id, rest);
        wake();
      }),
    );
    if (dead || mine !== visit || !grips.size) return;
    setClamps(bays, grips);
    wake();
  }

  /** One guest on her way to the first bay that can take her. */
  async function welcome(id: string) {
    if (coming?.id === id) return;
    const mine = ++visit,
      next: Arrival = (coming = { id });
    clear();
    const page = entryOf(id),
      kind = page?.category === 'Small craft' ? 'pad' : 'clamp',
      places = harbours(ship, kind),
      guest = await bring(id),
      late = () => dead || mine !== visit;
    if (!page || !guest || !places.length || late()) return;
    // The ship as she is first, or another look of hers with a bay that will do.
    const trials = places.map(({ look, bays }) => ({ look, bays, rests: bays.map((bay) => ({ bay, rest: berth(bay, guest) })) }));
    const { look, bays, rests } =
      trials.find(({ rests }) => rests.some(({ rest }) => !('refused' in rest))) ?? trials[0];
    await show(look);
    if (late()) return;
    const all = aboard(ship, look).bays,
      good = rests.find(({ rest }) => !('refused' in rest));
    setClamps(all);
    if (!good || 'refused' in good.rest) {
      const reasons = rests.map(({ rest }) => ('refused' in rest ? rest.refused : ''));
      const word = reasons.includes('beam') ? 'wide' : reasons.includes('height') ? 'tall' : 'long';
      tell({ dock: `${page.name} is too ${word} for the bays here.` });
      return wake();
    }
    const { bay, rest } = good,
      count = rests.filter(({ rest }) => !('refused' in rest)).length;
    setClamps(all.filter((b) => b !== bay));
    const mesh = moor(guest),
      parts = moving(bay, rest).map(({ part }) => {
        const shape = part(),
          piece = sunlit(new Mesh(shape, skin));
        drawn.push(shape);
        piece.matrixAutoUpdate = false;
        return piece;
      });
    if (parts.length) root.add(...parts);
    Object.assign(next, { bay, guest, rest, mesh, parts });
    const shown = look ? ` Shown: ${look.label.toLowerCase()}.` : '';
    tell({
      dock: `${bay.name}. ${count} of ${bays.length} ${kind === 'pad' ? 'landing places' : 'bays'} can take ${kind === 'pad' ? 'this craft' : 'her'}.${shown}`,
    });
    jump();
    wake();
  }
  // A pad has no moving parts.
  const moving = (bay: Bay, grip: Grip) =>
    bay.kind === 'clamp' && clamp ? clampParts(clamp, bay, metres, grip) : [];

  return {
    root,
    fill,
    welcome,
    /** Whether a guest is on her way. */
    busy: () => !!coming,
    /** Puts the guest where she is on her way: 0 is far out and 1 is docked. */
    bringIn(t: number) {
      const { bay, guest, rest, mesh, parts } = coming ?? {};
      if (!bay || !guest || !rest || !mesh || !parts) return;
      const now = approach(bay, metres, guest, rest, t);
      mesh.matrix.copy(now.matrix);
      for (const [i, { matrix }] of moving(bay, now).entries()) parts[i].matrix.copy(matrix);
    },
    /** Off the side of the bay, far enough to see all of the way in. */
    pier(): Pose {
      const { bay, guest } = coming ?? {};
      if (!bay || !guest) return [0, 0, 0, 0.64, 0.94, 620];
      const long = (400 * guest.metres) / metres,
        out = new Vector3(...bay.out),
        ahead = new Vector3(...bay.ahead);
      if (bay.lane) {
        // Look into the hangar from beside the way in.
        const home = new Vector3(...bay.at),
          way = new Vector3(...bay.lane[0]).sub(home).normalize();
        const eye = way.clone().addScaledVector(ahead, 0.62).add(new Vector3(0, 0, 0.42)).normalize(),
          [x, y, z] = home.addScaledVector(way, 0.4 * long).toArray();
        return [x, y, z, Math.atan2(eye.y, eye.x) + Math.PI / 2, Math.acos(eye.z), 5.2 * long];
      }
      const [x, y, z] = new Vector3(...bay.at).addScaledVector(out, 0.3 * long).toArray(),
        from = out.clone().cross(ahead);
      if (from.z < 0) from.negate();
      from.addScaledVector(ahead, 0.75).addScaledVector(out, 0.35).normalize();
      return [x, y, z, Math.atan2(from.y, from.x) + Math.PI / 2, Math.acos(from.z), 3.1 * long];
    },
    dispose() {
      dead = true;
      clear();
    },
  };
}
