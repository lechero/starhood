import { expect, it } from 'vitest';
import { portDues } from './harbour';
import { readGame } from './save';
import { begin, byLegs, captains, voyage, workClaims, type Ship } from './sim';
import { workOrbit } from './sim-fleet';
import { balance, DEC_2026, ok } from './test-kit';
import { upgrade } from './yard';

const fly = (ship: Ship, to: 'shackleton' | 'phobos-yard' | 'occator') => {
  const run = voyage(ship, captains.careful, to, byLegs);
  expect(run.no).toBeUndefined();
  expect(run.ship.game.call?.town).toBe(to);
  return run.ship;
};

it('earns trust at the Moon, pays for the goods and counts each shuttle, job and call once', () => {
  const arrival = fly(begin(11, DEC_2026), 'shackleton');
  const { ship, income } = workOrbit(arrival);
  const game = ship.game;
  expect(game.call?.town).toBe('shackleton');
  expect(game.at).toBeGreaterThan(arrival.game.at);
  expect(Math.abs(ship.fuel - arrival.fuel)).toBeLessThan(1);
  const rows = game.ledger.slice(0, game.ledger.length - arrival.game.ledger.length);
  const sum = (kind: string) => rows.filter((r) => r.kind === kind).reduce((n, r) => n + r.amount, 0);
  const shuttleFuel = 4; // 60 kg at Shackleton's 60 cr per tonne.
  expect(income.shuttle).toBe(sum('Shuttle') - shuttleFuel);
  expect(income.mission + income.urgent).toBe(sum('Freight'));
  expect(income.distress).toBe(sum('Repair'));
  expect(income.trade).toBe(sum('Trade'));
  expect(rows.filter((r) => r.kind === 'Trade')).toHaveLength(2);
  expect(income.costs).toBe(-sum('Wages') - sum('Berth') - sum('Fuel') - shuttleFuel);
  expect(Object.values(income).every((n) => n > 0)).toBe(true);
  expect(game.purse).toBe(arrival.game.purse + income.net);
  expect(game.purse).toBe(balance(game));
  expect(game.shuttle?.runs).toEqual([]);
  expect(game.hold).toEqual([]);
  expect(game.jobs).toEqual([]);
  expect(game.hail).toBeUndefined();
  const saved = readGame(JSON.parse(JSON.stringify(game)))!;
  expect(saved.contacts?.['fleet/takaran-picket']).toMatchObject({ deliveries: 2, rescues: 1, pods: 2, trust: 11 });
});

it('counts only the shuttle if the local captains all want a crossing to Earth', () => {
  const moon = fly(begin(12, DEC_2026), 'shackleton');
  const { ship, income } = workOrbit(moon);
  expect(income).toMatchObject({ mission: 0, distress: 0, urgent: 0, trade: 0 });
  expect(income.shuttle).toBeGreaterThan(0);
  expect(ship.game.purse).toBe(balance(ship.game));
});

it('keeps the first drill affordable on paired crossings and reaches three different sites', () => {
  const routes = [[], []] as [number[], number[]];
  for (const seed of [11, 112, 213, 314, 415]) {
    const moon = fly(begin(seed, DEC_2026), 'shackleton');
    for (const [i, start] of [moon, workOrbit(moon).ship].entries()) {
      const mars = fly(start, 'phobos-yard');
      const ceres = fly({ ...mars, game: ok(upgrade(mars.game, 'phobos-yard', 'hold')) }, 'occator');
      const cash = ceres.game.purse - portDues(ceres.game);
      routes[i].push(cash);
      const result = workClaims(ceres, 14);
      expect(result.deed!.left).toBe(cash - result.deed!.price - result.deed!.pack);
      expect(result.deed!.left).toBeGreaterThanOrEqual(200);
      expect(result.deed!.withPackOnDay).toBeLessThanOrEqual(4);
      expect(new Set(result.purchases.map((p) => p.site)).size).toBeGreaterThanOrEqual(3);
      expect(result.ship.game.purse).toBe(balance(result.ship.game));
    }
  }
  const [direct, fleet] = routes.map((route) => route.sort((a, b) => a - b)[2]);
  // Cheaper fuel puts the working stop about 1,200 cr ahead at Ceres.
  // With 32 pods from the start she brings about 3,400 cr more there than she did with 20,
  // and the two containers of machinery she begins with add about 1,650.
  expect(direct).toBeGreaterThanOrEqual(9_700);
  expect(direct).toBeLessThanOrEqual(11_200);
  expect(fleet).toBeGreaterThan(direct);
  expect(fleet).toBeGreaterThanOrEqual(10_700);
  expect(fleet).toBeLessThanOrEqual(12_700);
});
