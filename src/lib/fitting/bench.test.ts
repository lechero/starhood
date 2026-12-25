import { describe, expect, it } from 'vitest';
import { frameFor } from '../../engine/fitting/fleet-frames';
import { blackShipShip } from '../../engine/black-ship/hulls';
import { newSpeciesShip } from '../../engine/new-species/hulls';
import { addedStrength, battleOf, firepower } from './battle';
import { clearIssue, compare, figuresOf, groupsOf, offers, onMounts, putOn } from './bench';
import { partById } from './components';
import { faults, frameOf } from './hardpoints';

const vigil = frameFor('vigil')!,
  valor = newSpeciesShip('tns-valor')!;
// A ship of our own with a long row of chain guns on each side.
const battery = {
  id: 'battery',
  hull: 'battery',
  ...frameOf(
    'Battery ship',
    900,
    [
      { id: 'reactor', name: 'Reactor room', size: 'L', mount: 'internal', at: [0, 0, 0], part: 'reactor-l' },
      {
        id: 'side',
        name: 'Side gun',
        size: 'S',
        mount: 'turret',
        at: [100, 20, 0],
        up: [0, 1, 0],
        count: 45,
        step: [-4, 0, 0],
        mirror: true,
        part: 'chain-gun',
      },
      { id: 'top', name: 'Top ring', size: 'M', mount: 'turret', at: [150, 0, 20], count: 30, step: [-8, 0, 0] },
    ],
    partById,
  ),
};

describe('what the fitting screen shows', () => {
  it('makes one line of a row of equal mounts', () => {
    const groups = groupsOf(valor.frame);
    expect(groups.flatMap((g) => g.ids).sort()).toEqual(valor.frame.hardpoints.map((p) => p.id).sort());
    expect(groups.length).toBeLessThan(valor.frame.hardpoints.length);
    expect(new Set(groups.map((g) => g.id)).size).toBe(groups.length);
  });

  it('puts what fits first and gives a reason for the rest', () => {
    const list = offers(vigil, vigil.standard, vigil.standard, ['deck']);
    const cut = list.findIndex((o) => o.issue);
    expect(cut).toBeGreaterThan(3);
    expect(list.slice(cut).every((o) => o.issue.endsWith('.'))).toBe(true);
    expect(list.find((o) => o.part.id === 'chain-gun')!.issue).toBe('');
    expect(list.find((o) => o.part.id === 'mac-mini')!.issue).toMatch(/^Too big/);
  });

  it('counts the store, what comes off and her own parts', () => {
    const { ids } = groupsOf(battery.frame).find((g) => g.id === 'side-port')!;
    const have = (store: Record<string, number>) =>
      offers(battery, battery.standard, battery.standard, ids, store).find((o) => o.part.id === 'chain-gun')!.have;
    expect(ids.length).toBe(45);
    expect(have({})).toBe(45);
    expect(have({ 'chain-gun': 2 })).toBe(47);
    const on = putOn(vigil.standard, ['deck'], 'chain-gun');
    // One in store, already on the ring in this draft: still one for the ring.
    const guns = offers(vigil, vigil.standard, on, ['deck'], { 'chain-gun': 1 }).find(
      (o) => o.part.id === 'chain-gun',
    )!;
    expect([guns.have, guns.fitted]).toEqual([1, true]);
    // And none for another ring.
    expect(
      offers(vigil, vigil.standard, on, ['shoulder-port'], { 'chain-gun': 1 }).find((o) => o.part.id === 'chain-gun')!
        .have,
    ).toBe(0);
  });

  it('says how many of a row can take a part', () => {
    const { ids } = groupsOf(battery.frame).find((g) => g.id === 'top')!;
    const list = offers(battery, battery.standard, battery.standard, ids);
    for (const { part, issue, most } of list) {
      if (issue) expect(most).toBe(0);
      else expect(faults(battery.frame, putOn(battery.standard, ids, part.id, most), partById)).toEqual([]);
    }
    const some = list.filter((o) => o.most > 0 && o.most < ids.length);
    expect(some.length).toBeGreaterThan(0);
    const { part, most } = some[0];
    expect(faults(battery.frame, putOn(battery.standard, ids, part.id, most + 1), partById)).not.toEqual([]);
  });

  it('shows the change with a sign and a word', () => {
    const armed = putOn(vigil.standard, ['deck'], 'chain-gun');
    const line = (id: string) => compare(vigil, vigil.standard, armed).find((l) => l.id === id)!;
    expect(line('guns')).toMatchObject({ change: '+24 stronger', better: true });
    expect(line('power').change).toBe('−4 to spare');
    expect(line('mass').change).toMatch(/^\+\d+ t heavier$/);
    expect(compare(vigil, armed, armed).every((l) => !l.change)).toBe(true);
    expect(onMounts(armed, ['deck'])).toBe('Chain gun');
    expect(onMounts(armed, ['deck', 'keel'])).toBe('1 × Chain gun, 1 × empty');
  });

  it('says how long a ship with a skin stays unseen, in words', () => {
    const lines = (loadout: typeof vigil.standard) => compare(vigil, vigil.standard, loadout);
    expect(lines(vigil.standard).some((l) => l.id === 'seen' || l.id === 'cold')).toBe(false);
    const hidden = lines(putOn(vigil.standard, ['belly'], 'skin-m'));
    expect(hidden.find((l) => l.id === 'seen')).toMatchObject({ better: true, after: expect.stringMatching(/ km$/) });
    expect(hidden.find((l) => l.id === 'cold')!.after).toMatch(/ s$|as long as she likes/);
  });

  it('gives every new part a figure of its own', () => {
    for (const id of ['skin-l', 'heat-bank-m', 'capacitor-m', 'reactive-l', 'scrambler', 'burner-xs', 'medicare'])
      expect(figuresOf(partById(id)!)[0], id).toMatch(/[a-z]/);
    expect(figuresOf(partById('shield-twin-l')!)[0]).toBe('shield 300 in 2 layers');
    expect(figuresOf(partById('plating')!)).toEqual(['stops 20% of a hit']);
  });

  it('counts the layers of a double field, one bar for each', () => {
    const shield = (id: 'tbs-noir-navio' | 'tbs-aquilon') => {
      const ship = blackShipShip(id)!;
      return compare(ship, ship.standard, ship.standard).find((l) => l.id === 'shield');
    };
    expect(shield('tbs-noir-navio')).toMatchObject({ after: '300 in 2 layers', layers: 2 });
    expect(shield('tbs-aquilon')?.layers).toBeUndefined();
  });

  it('does not clear a mount the ship depends on', () => {
    expect(clearIssue(vigil.frame, vigil.standard, ['reactor'])).toMatch(/needs this for/);
    expect(clearIssue(vigil.frame, vigil.standard, ['foredeck'])).toBe('This is part of the hull.');
  });
});

describe('from a loadout to a fight', () => {
  it('adds nothing for a standard fit, and the rating of what is added', () => {
    expect(addedStrength(vigil, vigil.standard)).toBe(0);
    expect(addedStrength(vigil, putOn(vigil.standard, ['deck'], 'chain-gun'))).toBe(0.5);
    expect(battleOf(vigil, vigil.standard).pull).toBe(1);
  });

  it('spreads a small shield thin over a large hull', () => {
    const defender = frameFor('defender')!;
    const thin = battleOf(defender, putOn(defender.standard, ['shield'], 'shield-m'));
    expect(thin.shield.strength).toBeLessThan(5);
    expect(battleOf(vigil, vigil.standard).shield.strength).toBeGreaterThan(55);
  });

  it('slows a ship that carries more and speeds one with better thrusters', () => {
    const heavy = battleOf(vigil, putOn(vigil.standard, ['belly'], 'plating-light'));
    expect(heavy.pull).toBeLessThan(1);
    expect(heavy.cut).toBeCloseTo(0.1);
    expect(battleOf(vigil, putOn(vigil.standard, ['belly'], 'thrusters-m')).pull).toBeGreaterThan(1.05);
    expect(firepower(battleOf(vigil, vigil.standard))).toBeGreaterThan(0);
  });
});
