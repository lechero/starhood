import { describe, expect, it } from 'vitest';
import { blackShipShip } from '../../engine/black-ship/hulls';
import { frameFor } from '../../engine/fitting/fleet-frames';
import { battleKit, droneLimit, openIndustry, lift, orderIssue, pace, type Industry } from '../flight/ship-industry';
import { aboard, haulWith } from './aboard';
import { battleOf } from './battle';
import { finds, hullPoints, linkAim, minesWaiting, regrow, whole } from './clash';
import { partById } from './components';
import { duel } from './duel';
import { fits, frameOf, type MountRow } from './hardpoints';
import { burnsAt, cold, seenAt, shownAt } from './heat';
import { makeIssue } from './recipes';

const none = aboard([]);
/** A ship of so many metres with these parts on mounts that suit them. */
function ship(metres: number, parts: Record<string, string>) {
  const rows = Object.entries(parts).map(([id, part], i): MountRow => {
    const { size, mounts } = partById(part)!;
    return { id, name: id, size, mount: mounts[0], at: [100 - 10 * i, 0, 10], part };
  });
  return { ...frameOf('Test ship', metres, rows, partById) };
}
const fight = (metres: number, parts: Record<string, string>) => {
  const s = ship(metres, parts);
  return battleOf(s, s.standard);
};

describe('the rooms of a ship on her way', () => {
  it('adds up what is fitted, and takes the better of two workshops', () => {
    expect(none).toEqual({ tooling: 0, diggers: 0, probes: 0, scans: false });
    const all = ['fabricator-l', 'fabricator-m', 'mining-drones', 'probe-rack', 'probe-rack', 'scanner-active', null];
    expect(aboard(all)).toEqual({ tooling: 2, diggers: 100, probes: 8, scans: true });
    expect(haulWith(0)).toBe(1);
    expect(haulWith(100)).toBe(1.5);
  });

  it('lets Noir Navio make a Hawk pod from ore without a dock, and no large rail gun', () => {
    const { standard } = blackShipShip('tbs-noir-navio')!;
    const { tooling, diggers } = aboard(Object.values(standard.fit));
    expect(diggers).toBeGreaterThan(0);
    expect(makeIssue(partById('hawk-pod')!, tooling, 'none')).toBe('');
    expect(makeIssue(partById('hawk-pod')!, none.tooling, 'none')).not.toBe('');
    expect(makeIssue(partById('rail-l')!, tooling, 'none')).not.toBe('');
    expect(makeIssue(partById('pulse-beam')!, tooling, 'yard')).not.toBe('');
  });

  it('works for Aurora in the career, and only while the parts are on her', () => {
    const s = openIndustry();
    const fitted = (...parts: (string | null)[]): Industry => ({
      ...s,
      locker: { ...s.locker, fits: { aurora: { fit: Object.fromEntries(parts.map((p, i) => ['m' + i, p])) } } },
    });
    expect([pace(s), lift(s), droneLimit(s), battleKit(s).reach]).toEqual([1, 400, 6, 1]);
    const works = fitted('fabricator-m', 'mining-drones', 'probe-rack', 'scanner-active');
    expect([pace(works), lift(works), droneLimit(works), battleKit(works).reach]).toEqual([1.25, 600, 10, 1.5]);
    expect(pace(fitted(null))).toBe(1);
    // A part of size M needs the large one, or a yard.
    const plans = [...s.locker.plans, 'radiator', 'hold-m', 'hawk-pod'];
    const order = (from: Industry) => orderIssue({ ...from, locker: { ...from.locker, plans } }, 'part/hawk-pod');
    expect(order(works)).toMatch(/tooling/);
    expect(order(fitted('fabricator-l'))).not.toMatch(/tooling/);
  });

  it('fits Aurora, all but the bay for a hundred drones', () => {
    const { frame, standard } = frameFor('aurora')!;
    const places = (id: string) =>
      frame.hardpoints.filter((h) => !fits(frame, standard, h.id, partById(id)!, partById));
    for (const id of ['fabricator-m', 'probe-rack', 'scanner-active', 'tac-link', 'burner-xs'])
      expect(places(id).length, id).toBeGreaterThan(0);
    expect(places('fabricator-l').map(({ id }) => id)).toEqual(['drive', 'shield']);
    expect(places('mining-drones')).toEqual([]);
  });
});

describe('looking for what hides', () => {
  const scout = fight(700, { scan: 'scanner-active' });

  it('finds eight cold mines ahead with one sweep, and shows from twice as far', () => {
    const mines = Array.from({ length: 8 }, (_, i) => 900 + 40 * i);
    expect(minesWaiting(fight(700, {}), mines)).toHaveLength(8);
    expect(minesWaiting(scout, mines)).toHaveLength(0);
    expect([finds(scout, 60_000), finds(scout, 60_001)]).toEqual([true, false]);
    expect(shownAt(9000, true)).toBe(18_000);
    // A skin does not hide a ship that shouts.
    const { heat } = fight(1800, { skin: 'skin-l' });
    expect(seenAt(heat!, cold, { sweeps: true })).toBeGreaterThan(10 * seenAt(heat!, cold));
  });

  it('lets a missile ship catch a black one in half the time, by a sweep or by a probe', () => {
    const black = ship(1800, { skin: 'skin-l', core: 'reactor-l' });
    const cells = { core: 'reactor-l', one: 'cells-m', two: 'cells-m', three: 'cells-m' };
    const hunt = (parts: Record<string, string>) =>
      Array.from({ length: 40 }, (_, i) =>
        duel([{ ship: ship(900, { ...cells, ...parts }) }, { ship: black }], 20_000, 'hunt ' + i),
      ).reduce((sum, { seconds }) => sum + seconds, 0);
    const blind = hunt({});
    expect(hunt({ scan: 'scanner-active' })).toBeLessThan(0.6 * blind);
    expect(hunt({ eyes: 'probe-rack' })).toBeLessThan(0.6 * blind);
  });
});

it('takes the link from two frigates inside the reach of a scrambler, and gives it back outside', () => {
  const frigate = fight(700, { link: 'tac-link' }),
    alone = fight(700, {}),
    jammer = fight(900, { scrambler: 'scrambler' });
  expect(linkAim(frigate, frigate, jammer, 9000)).toBe(0);
  expect(linkAim(frigate, frigate, jammer, 11_000)).toBeGreaterThan(0);
  expect(linkAim(frigate, frigate, alone, 5)).toBeGreaterThan(0);
  expect(linkAim(frigate, alone, alone, 5)).toBe(0);
  // In a fight the pair wins sooner, unless the target jams them. One seed settles nothing, so many add up.
  const guns = ship(700, { core: 'reactor-l', gun: 'rail-m', link: 'tac-link' });
  const target = (parts: Record<string, string>) => ship(900, { core: 'reactor-l', ...parts });
  const takes = (friend: typeof frigate | undefined, parts: Record<string, string> = {}) =>
    Array.from({ length: 200 }, (_, i) =>
      duel([{ ship: guns, friend }, { ship: target(parts) }], 8000, 'pair ' + i),
    ).reduce((sum, { seconds }) => sum + seconds, 0);
  expect(takes(frigate)).toBeLessThan(takes(undefined));
  expect(takes(frigate, { scrambler: 'scrambler' })).toBe(takes(undefined, { scrambler: 'scrambler' }));
});

it('shows a covered drive from half as far, and lets a grown shell heal in days', () => {
  expect(burnsAt(fight(1800, { drive: 'quiet-drive-l' }), 2)).toBeCloseTo(burnsAt(fight(1800, {}), 2) / 2);
  const shell = fight(2000, { armor: 'shell-l' }),
    plates = fight(2000, { armor: 'plating' });
  const half = { ...whole(shell, 2000), hull: hullPoints(2000) / 2 };
  expect(regrow(shell, half, 10, 2000).hull).toBeCloseTo(0.8 * hullPoints(2000));
  expect(regrow(shell, half, 100, 2000).hull).toBe(hullPoints(2000));
  expect(regrow(plates, half, 100, 2000).hull).toBe(half.hull);
  expect(regrow(shell, { ...half, hull: 0 }, 100, 2000).hull).toBe(0);
});

it('makes an enemy without a mind miss more, and lets a burner outrun the first missiles', () => {
  const left = (gunner: Record<string, string>, target: Record<string, string>, i: number) =>
    duel(
      [
        { ship: ship(900, { core: 'reactor-l', ...gunner }) },
        { ship: ship(900, { core: 'reactor-l', shell: 'plating', ...target }) },
      ],
      20_000,
      'seed ' + i,
    ).left[1];
  const mean = (gunner: Record<string, string>, target: Record<string, string>) =>
    Array.from({ length: 60 }, (_, i) => left(gunner, target, i)).reduce((a, b) => a + b) / 60;
  const seconds = (target: Record<string, string>) =>
    Array.from(
      { length: 60 },
      (_, i) =>
        duel(
          [
            { ship: ship(900, { core: 'reactor-l', gun: 'rail-m' }) },
            { ship: ship(900, { core: 'reactor-l', ...target }) },
          ],
          20_000,
          's' + i,
        ).seconds,
    ).reduce((a, b) => a + b);
  expect(seconds({ suite: 'cyber-suite' })).toBeGreaterThan(seconds({}));
  expect(mean({ cells: 'cells-m' }, { burner: 'burner-xs' })).toBeGreaterThan(mean({ cells: 'cells-m' }, {}));
});
