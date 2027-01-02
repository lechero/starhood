import { describe, expect, it } from 'vitest';
import { partReach, partSpeed, weaponReach } from '../flight/ranges';
import { BATTERIES } from '../flight/shipyard';
import { components, family, families, loose, partById, rounds, upgradeIssue, upgrades } from './components';
import { mounts, sizeMetres, sizeOf, sizes } from './hardpoints';

describe('the parts catalog', () => {
  it('gives every part one id, one size that follows its length, and a sentence', () => {
    expect(new Set(components.map((c) => c.id)).size).toBe(components.length);
    for (const part of components) {
      expect(part.id).toMatch(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/);
      expect(part.size, part.id).toBe(sizeOf(part.length));
      expect(part.length).toBeLessThan(sizeMetres[part.size]);
      expect(part.mounts.length).toBeGreaterThan(0);
      expect(part.text).toMatch(/^[A-Z].*\.$/);
      expect(part.text.length).toBeLessThan(130);
      expect(part.mass).toBeGreaterThan(0);
    }
    for (const id of families) expect(family(id).length, id).toBeGreaterThan(0);
  });

  it('says where the idea comes from, with chapter and time when it is stated', () => {
    for (const { basis, id } of components)
      if (basis.level === 'ours' || basis.level === 'wiki') expect(basis.at, id).toBeUndefined();
      else expect(basis.at, id).toMatch(/^ch \d+, \d+:\d\d(:\d\d)?(; ch \d+, \d+:\d\d(:\d\d)?)*$/);
  });

  it('takes every reach from the one table', () => {
    for (const { effect, id } of components)
      if ('reach' in effect && effect.reach) {
        expect(partReach[effect.reach], id).toBeGreaterThan(0);
        // Light and particles arrive as they are fired, so a beam has no speed.
        const beam = /^(laser|particle|pulse-beam|bay-lance)/.test(id);
        if (effect.kind === 'gun')
          if (beam) expect(partSpeed[effect.reach], id).toBeUndefined();
          else expect(partSpeed[effect.reach], id).toBeGreaterThan(0);
      }
    // Aimed for: guns that are heavier reach farther, and none past a missile.
    const { autocannon, chainGun, laser, macMini, mac, macHeavy, macMega } = partReach;
    const ladder = [autocannon, chainGun, laser, macMini, mac, macHeavy, macMega, weaponReach.missile];
    expect(ladder).toEqual([...ladder].sort((a, b) => a - b));
  });

  it('never gives a bigger size of one family less mass', () => {
    for (const id of families) {
      const best = sizes.map((size) =>
        family(id)
          .filter((c) => c.size === size)
          .map((c) => c.mass),
      );
      let floor = 0;
      for (const masses of best) {
        if (!masses.length) continue;
        expect(Math.min(...masses), id).toBeGreaterThanOrEqual(id === 'bay' ? 0 : floor);
        floor = Math.max(...masses);
      }
    }
  });

  it('keeps the strength of what the yards sold before', () => {
    expect(partById('mac')!.effect).toMatchObject({
      damage: BATTERIES.mac.damage,
      cycle: BATTERIES.mac.reload,
      reach: 'mac',
    });
    expect(rounds.torpedo.damage).toBe(BATTERIES.torpedo.damage);
    expect(rounds['strike-drone'].damage).toBe(BATTERIES.drone.damage);
    const was = { 'pdl-grid': 0.5, 'plating-light': 0.5, 'sensor-suite': 0.5, 'cells-m': 1.5 };
    for (const [id, strength] of Object.entries(was)) expect(partById(id)!.rating).toBe(strength);
  });

  it('leaves the lance of the Nidhogg, the A1 and the guns of a Prime out of the shops', () => {
    // The plasma lance of a small craft is our own, and has nothing but the word in common with hers.
    expect(components.some((c) => c.id !== 'bay-lance' && /lance|supernova|prime|a1\b/i.test(c.id + c.name))).toBe(false);
    expect(components.filter((c) => c.bound).map((c) => c.id)).toEqual([
      'mac-spinal',
      'trap-rack',
      'core-antimatter-xl',
    ]);
    expect(loose.length).toBe(components.length - 3);
  });

  it('offers at least two parts for every size on every kind of mount', () => {
    const lonely: string[] = [];
    for (const size of sizes)
      for (const mount of mounts) {
        const choice = loose.filter((c) => c.mounts.includes(mount) && sizes.indexOf(c.size) <= sizes.indexOf(size));
        if (choice.length < 2) lonely.push(`${size} ${mount}`);
      }
    expect(lonely).toEqual([]);
  });

  it('loads software only where the part it changes is aboard', () => {
    const [patch] = upgrades;
    expect(upgradeIssue(patch, ['mac', 'ftl-m'])).toBe('');
    expect(upgradeIssue(patch, ['mac'])).toBe('Needs an FTL drive aboard.');
  });
});
