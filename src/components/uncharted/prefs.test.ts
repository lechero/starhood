import { afterEach, expect, it } from 'vitest';
import { flush } from 'solid-js';
import { viewKeys } from '~/components/ship/view-tools';

import { defaults, MENU_SIZE, readPrefs, starred } from './prefs';
import { hours24, portTime, setHours24 } from '~/lib/uncharted/readings';

afterEach(() => { setHours24(false); flush(); });

it('starts with a full menu and every layer on the chart', () => {
  expect(readPrefs(null)).toEqual(defaults);
  expect(defaults.menu).toHaveLength(MENU_SIZE);
  expect(defaults.off).toEqual([]);
});

it('reads back what it kept, in the captain’s order', () => {
  const kept = { menu: ['grid', 'look'], off: ['belt'], place: 'Sol', above: true, pip: false, hours24: true };
  expect(readPrefs(JSON.stringify(kept))).toEqual(kept);
  // An empty menu is a choice too. View still leads to the settings.
  expect(readPrefs(JSON.stringify({ menu: [] })).menu).toEqual([]);
});

it('falls back to the standard where something kept makes no sense', () => {
  for (const text of ['', 'null', '[]', '{', '7', '"x"']) expect(readPrefs(text)).toEqual(defaults);
  expect(readPrefs(JSON.stringify({ menu: 'look', off: 3, place: 'Pluto', above: 'yes', pip: 1 }))).toEqual(defaults);
  // An unknown tool is left out, and only a layer can be put away.
  expect(readPrefs(JSON.stringify({ menu: ['warp', 'names', 'names'], off: ['names', 'look', 'warp'] }))).toMatchObject({ menu: ['names'], off: ['names'] });
  expect(readPrefs(JSON.stringify({ menu: viewKeys })).menu).toHaveLength(MENU_SIZE);
});

it('gives Free look to whoever never changed the first menu, and leaves every other menu alone', () => {
  const first = ['look', 'angle', 'paths', 'names', 'grid'];
  expect(readPrefs(JSON.stringify({ menu: first, pip: false }))).toEqual({ ...defaults, pip: false });
  const own = ['grid', 'look', 'angle', 'paths', 'names'];
  expect(readPrefs(JSON.stringify({ menu: own })).menu).toEqual(own);
  // Taking Free look out again leaves the first menu, and that is a choice.
  expect(readPrefs(JSON.stringify({ menu: first, edition: 2 })).menu).toEqual(first);
});

it('puts a star on a tool and takes it off, and keeps the menu as large as its arc', () => {
  expect(starred(['look'], 'grid')).toEqual(['look', 'grid']);
  expect(starred(['look', 'grid'], 'look')).toEqual(['grid']);
  const full = viewKeys.slice(0, MENU_SIZE);
  // The same menu back says that nothing changed.
  expect(starred(full, viewKeys[MENU_SIZE])).toBe(full);
});

it('reads the port clock by twelve hours or by twenty-four', () => {
  const afternoon = Date.UTC(2187, 2, 1, 14, 5, 9) / 1000;
  expect(hours24()).toBe(false);
  expect(portTime(afternoon).label).toBe('2:05:09 PM');
  setHours24(true);
  flush();
  expect(portTime(afternoon).label).toBe('14:05:09');
});
