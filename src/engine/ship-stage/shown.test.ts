import { expect, it } from 'vitest';
import { exforceFleet, exforceShip } from '../exforce-fleet';
import { loadHull } from '../exforce/load';
import { libraryHulls } from '../library';
import { libraryHull } from '../library-hulls';
import { firstGuest, takesOf } from './docks';
import { fromExforce, looksFrom as statesOf } from './from-exforce';
import { fromLibrary, looksFrom } from './from-library';
import { lookOf, type ShownShip } from './shown';

const all = async (): Promise<[string, ShownShip][]> =>
  Promise.all([
    ...exforceFleet.map(async (ship): Promise<[string, ShownShip]> => [ship.id, await fromExforce(ship)]),
    ...libraryHulls.map(async (id): Promise<[string, ShownShip]> => [id, await fromLibrary(id)]),
  ]);

it('tells the stage the same things about every ship of every fleet', async () => {
  for (const [id, ship] of await all()) {
    expect(ship.metres, id).toBeGreaterThan(0);
    expect(ship.views.length, id).toBeGreaterThan(1);
    for (const { label, pose } of ship.views) {
      expect(label.length, id).toBeGreaterThan(2);
      expect(pose.every(Number.isFinite) && pose.length === 6, `${id} ${label}`).toBe(true);
    }
    for (const { places } of [ship.lamps]) for (const place of places) expect(place.slice(0, 4).every(Number.isFinite), id).toBe(true); // prettier-ignore
    expect(new Set(ship.looks.map((look) => look.id)).size, id).toBe(ship.looks.length);
    // One look is no choice, so there is no row of buttons for it.
    expect(ship.looks.length, id).not.toBe(1);
    // The first button is the ship as she is: a name and nothing else.
    if (ship.looks.length) expect(Object.keys(ship.looks[0]).filter((key) => ship.looks[0][key as 'id'] !== undefined), id).toEqual(['id', 'label']); // prettier-ignore
    ship.parts?.dispose();
    ship.skin.dispose();
  }
}, 30_000);

it('names the ship as she is when her model names only what changes', async () => {
  const looks = async (id: string) => {
    const ship = exforceShip(id)!;
    return statesOf(await loadHull(ship.hull), ship.category).map(({ label }) => label);
  };
  expect(await looks('dutchman-1')).toEqual(['Under way', 'Ships docked']);
  expect(await looks('dragon')).toEqual(['In flight', 'Ramp down']);
  expect(await looks('eco-battleship')).toEqual(['Port side open', 'All shut', 'All guns out']);
  // The first state of these two is the ship herself.
  expect(await looks('valkyrie')).toEqual(['Under way', 'Bays open']);
  expect(await looks('ruhar-destroyer')).toEqual(['Fleet paint', 'Hangar open', 'The Tostella']);
  expect(await looks('kristang-battleship')).toEqual([]);
});

it('gives every look of a library ship one button, and finds it again by its name', () => {
  const raptor = libraryHull('tbs-raptor')!,
    looks = looksFrom(raptor),
    find = (label: string) => lookOf({ looks }, looks.find((look) => look.label === label)!.id)!;
  expect(looks.length).toBe(2 + raptor.looks!.length + raptor.company!.length);
  // The picture script and its readers know them by these names.
  expect(looks.map(({ id }) => id)).toEqual(['own', 'hurt', 'look-1', 'look-2', 'look-3', 'company-1', 'company-2', 'company-3', 'company-4']); // prettier-ignore
  expect(lookOf({ looks }, 'own')).toBeUndefined();
  expect(lookOf({ looks }, '')).toBeUndefined();
  for (const { label, text, pose } of raptor.looks!) {
    expect(find(label).text).toBe(text);
    // A close look at the fighter shows nothing of the toy on the shelf.
    expect(!!find(label).apart).toBe(!!pose);
  }
  for (const { label, guests } of raptor.company!) {
    expect(find(label).company).toHaveLength(guests.length);
    expect(find(label).room!.isEmpty()).toBe(false);
  }
  expect(looksFrom(libraryHull('tns-lowelana')!)).toEqual([]);
});

it('lets ships in where there are clamps and small craft where there are pads', async () => {
  const [carrier, frigate, plain] = await Promise.all(
      ['dutchman-1', 'kristang-frigate', 'kristang-battleship'].map((id) => fromExforce(exforceShip(id)!)),
    ),
    [lowelana, valor, thanatos] = await Promise.all(['tns-lowelana', 'tns-valor', 'tns-thanatos'].map(fromLibrary));
  expect(takesOf(carrier)).toEqual({ ships: true, craft: true });
  expect(takesOf(frigate)).toEqual({ ships: false, craft: true });
  expect(takesOf(plain)).toEqual({ ships: false, craft: false });
  expect(firstGuest(plain)).toBe('');
  expect(firstGuest(frigate)).toBe('dragon');
  // It takes no more than a list of bays, whatever fleet she is of.
  expect(takesOf(lowelana)).toEqual({ ships: false, craft: false });
  expect(takesOf({ ...lowelana, bays: frigate.bays })).toEqual({ ships: false, craft: true });
  expect(takesOf(valor)).toEqual({ ships: false, craft: true });
  expect(firstGuest(valor)).toBe('tns-drop-shuttle');
  // As built her docks are shut or full, and another look opens them.
  expect(thanatos.bays).toEqual([]);
  expect(takesOf(thanatos)).toEqual({ ships: true, craft: true });
});
