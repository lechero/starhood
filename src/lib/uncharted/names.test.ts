import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sites } from './claims';
import { hires, officers } from './crew';
import { raiders } from './raiders';
import { magpie } from './ship';
import { keepers, towns } from './towns';
import { portOf } from '../world/ports';
import { townIds } from './types';

// Every name this page brings must be new to the game: nobody here is
// somebody the Admiral's story, its data or its bridge already knows.

const files = [
  ...readdirSync('src/data/starhood', { recursive: true })
    .map(String)
    .filter((f) => f.endsWith('.ts') || f.endsWith('.json'))
    .map((f) => 'src/data/starhood/' + f),
  'src/lib/story/script.ts',
  'src/components/ship/BattleBridge.tsx',
];
const texts = files.map((file) => ({ file, text: readFileSync(file, 'utf8') }));
const word = (name: string) => new RegExp('(?<![\\p{L}])' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}])', 'u');
const usedIn = (name: string) => texts.filter(({ text }) => word(name).test(text)).map(({ file }) => file);

const people = [...officers, ...hires].map((p) => p.name);
const keeperNames = Object.values(keepers)
  .map((k) => k.name)
  .filter((name) => !name.startsWith('The '));

describe('C8: nothing borrowed', () => {
  it('reads the places it checks against', () => {
    expect(files.length).toBeGreaterThan(5);
    expect(usedIn('Aurora').length).toBeGreaterThan(0);
  });
  it('gives every officer, hire and keeper a name nobody else in the game has', () => {
    expect(people).toHaveLength(16);
    // Twelve keepers at the first four ports, sixteen at the five further ones and thirteen at the five beyond the belt.
    expect(keeperNames).toHaveLength(12 + 16 + 13);
    for (const name of [...people, ...keeperNames]) {
      expect(usedIn(name), name).toEqual([]);
      // The family name alone must be new too: a bridge officer is known by it.
      const family = name.split(' ').at(-1)!;
      expect(usedIn(family), family).toEqual([]);
    }
    expect(new Set([...people, ...keeperNames]).size).toBe(28 + 16 + 13);
  });
  it('gives every site and raider a name of its own', () => {
    // The port towns are not new: they are the ports the game's world already has, under its ids and the names it gives them.
    expect(townIds.map((id) => towns[id].name)).toContain('Highport');
    for (const id of townIds) expect(portOf(id).name, id).toBe(towns[id].name);
    const names = [...sites.map((s) => s.name), ...raiders.map((r) => r.name)];
    expect(names).toHaveLength(16 + 3);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(usedIn(name), name).toEqual([]);
  });
  it('gives her a name no other ship has. Her class, Magpie, is the hull’s own name and stays', () => {
    expect(usedIn(magpie.name)).toEqual([]);
    expect(usedIn('Calliope')).toEqual([]);
    // The class is shared code: a raider frigate elsewhere in the game is also called Magpie, and that is left as it is.
    expect(magpie.class).toBe('Magpie');
  });
});
