import { Mesh, PerspectiveCamera, Scene, Texture, type BufferGeometry, type Object3D } from 'three';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Offer } from '../exhibit';
import { exforceShip } from '../exforce-fleet';
import { fromExforce } from './from-exforce';
import { fromLibrary } from './from-library';
import { performer, type Asked } from './performer';
import type { ShownShip } from './shown';

beforeEach(() => void vi.stubGlobal('matchMedia', () => ({ matches: false })));
afterEach(() => void vi.unstubAllGlobals());

const asIs: Asked = { detail: 'Hull', shot: 0, spin: false, seconds: 0, close: false, awake: 1, look: '', beside: '', approach: 1 }; // prettier-ignore
/** A ship on a stage without a picture. */
function put(ship: ShownShip) {
  const scene = new Scene(),
    told: Partial<Offer>[] = [];
  let woken = 0;
  const player = performer(ship, scene, new PerspectiveCamera(), new Texture(), (news) => told.push(news), () => woken++);
  return {
    player,
    told,
    body: () => scene.getObjectByName(ship.name)!.children[0] as Mesh<BufferGeometry>,
    /** One frame. */
    ask: (asked: Partial<Asked>) => player.update({ ...asIs, ...asked }, 1, 0.001, false),
    /** The same frame until what it needs has loaded. */
    until: async (asked: Partial<Asked>, done: () => boolean) =>
      vi.waitFor(
        () => {
          player.update({ ...asIs, ...asked }, 0.1, 0.001, false);
          if (!done()) throw new Error('still waiting');
        },
        // Less than a test may take, so that a wait that fails says so itself.
        { timeout: 50_000, interval: 20 },
      ),
  };
}
const shown = (thing: Object3D): boolean => thing.visible && (!thing.parent || shown(thing.parent));
/** Every hull one sees that wears a skin other than hers. Guns are part of the ship that they are on. */
const strangers = (body: Mesh) => {
  let count = 0;
  body.parent!.traverse((o) => {
    if (!(o instanceof Mesh) || !shown(o) || o.material === body.material || !('metalness' in o.material)) return;
    for (let up = o.parent; up; up = up.parent) if (up instanceof Mesh && up.material === o.material) return;
    count++;
  });
  return count;
};

it('shows a wreck once its shape is there, and the ship as she was after it', async () => {
  const ship = await fromLibrary('tbs-raptor'),
    { player, body, ask, until } = put(ship),
    own = body().geometry,
    lit = own.attributes.glow.array.slice(),
    { wounded } = ship.skin.uniforms;
  expect(ask({}).key).not.toBe(ask({ shot: 1 }).key);
  expect(ask({ shot: 1 }).stand).toEqual(ship.views[0].pose);
  ask({ look: 'hurt' });
  // It still loads.
  expect([body().geometry === own, wounded.value]).toEqual([true, false]);
  await until({ look: 'hurt' }, () => body().geometry !== own);
  expect([wounded.value, ship.parts!.root.visible]).toEqual([true, false]);
  expect(Math.max(...body().geometry.attributes.glow.array)).toBeLessThan(0.03);
  ask({});
  expect([body().geometry === own, wounded.value, ship.parts!.root.visible]).toEqual([true, false, true]);
  expect(own.attributes.glow.array).toEqual(lit);
  player.dispose();
});

it('puts the lights out on a hull that keeps her shape, and on again', async () => {
  const ship = await fromLibrary('tbs-navy-cruiser'),
    { player, body, ask } = put(ship),
    glow: ArrayLike<number> = body().geometry.attributes.glow.array,
    most = () => Array.from(glow).reduce((a, b) => Math.max(a, b), 0);
  const before = most();
  ask({ look: 'hurt' });
  expect(most()).toBeLessThan(0.03);
  ask({ look: 'hurt', detail: 'Weapons' });
  // Nothing fires from a wreck, so the range shows her whole.
  expect(most()).toBe(before);
  player.dispose();
});

it('brings a formation when somebody asks for it, and hides it again', async () => {
  const { player, body, ask, until } = put(await fromLibrary('tbs-beak'));
  expect(strangers(body())).toBe(0);
  await until({ look: 'company-1' }, () => strangers(body()) > 0);
  expect(ask({ look: 'company-1' }).room.max.y).toBeGreaterThan(200);
  ask({});
  expect(strangers(body())).toBe(0);
  player.dispose();
});

it('fills the clamps of a star carrier, and turns to one guest on her way in', async () => {
  const ship = await fromExforce(exforceShip('dutchman-2')!),
    { player, body, ask, until, told } = put(ship);
  expect(player.offer.views.map(({ label }) => label)).toEqual(['Hull', 'Weapons', 'Docking', 'Scale']);
  const docked = ship.looks[1];
  await until({ look: docked.id }, () => strangers(body()) >= Object.keys({ ...ship.docked, ...docked.docked }).length);
  await until({ detail: 'Docking', beside: 'ruhar-frigate' }, () => told.some(({ dock }) => dock?.includes('can take her')));
  // She is there at once, and only she.
  expect(ask({ detail: 'Docking', beside: 'ruhar-frigate' }).cut).toBe(false);
  expect(strangers(body())).toBe(1);
  player.dispose();
}, 60_000);

it('takes a guest aboard a ship of another fleet as soon as she lists a bay', async () => {
  const [frigate, lowelana] = await Promise.all([fromExforce(exforceShip('kristang-frigate')!), fromLibrary('tns-lowelana')]);
  const { player, body, until, told } = put({ ...lowelana, bays: frigate.bays });
  expect(player.offer).toMatchObject({ guest: 'dodo', takes: { ships: false, craft: true } });
  await until({ detail: 'Docking', beside: 'tns-et-21' }, () => told.some(({ dock }) => !!dock));
  expect(told.at(-1)!.dock).toMatch(/landing place|too (long|wide|tall)/);
  expect(strangers(body())).toBe(told.at(-1)!.dock!.includes('too') ? 0 : 1);
  player.dispose();
});

it('opens the docks of a carrier for a guest, and sends her own ships out', async () => {
  const { player, body, until, told } = put(await fromLibrary('tns-thanatos')),
    shut = body().geometry;
  expect(player.offer).toMatchObject({ guest: 'tns-valor', takes: { ships: true, craft: true } });
  await until({ detail: 'Docking', beside: 'tns-valor' }, () => told.some(({ dock }) => !!dock));
  expect(told.at(-1)!.dock).toMatch(/10 of 10 bays can take her\. Shown: docks open\./);
  expect(body().geometry).not.toBe(shut);
  expect(strangers(body())).toBe(1);
  player.dispose();
});

it('lets a ship that hides go dark, and wakes her for her guns', async () => {
  const ship = await fromLibrary('tbs-beak'),
    { player, ask } = put(ship),
    { quiet, veil } = ship.skin.uniforms;
  ask({ awake: 0.25 });
  expect([quiet.value, veil.value]).toEqual([0.75, 1]);
  ask({ awake: 0.25, look: 'hurt' });
  expect([quiet.value, veil.value]).toEqual([0, 0]);
  ask({ awake: 0.25, detail: 'Weapons' });
  expect(quiet.value).toBe(0);
  player.dispose();
});
