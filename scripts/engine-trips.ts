// The engines beside each other on the same trips, flown by the real planner:
//   node --import tsx scripts/engine-trips.ts
// Each course is the one the Plan page plots by itself: 1 g, a full tank, 24 pods of our own aboard.
import { beltSite, flightSystem } from '../src/lib/flight/ship-belt';
import { planCourse, stationAt, type Order } from '../src/lib/flight/navigation';
import { Propagator } from '../src/lib/flight/propagator';
import { jdFromIso } from '../src/lib/astro/time';
import { livingSol } from '../src/lib/world/system';
import { engineList } from '../src/lib/uncharted/engines';
import { massOf, newGame } from '../src/lib/uncharted/game';
import { thermalProfile } from '../src/lib/uncharted/thermal';
import { icePods } from '../src/lib/uncharted/torch';
import { sheet } from '../src/lib/uncharted/upgrades';
import { DAY, HOUR, type Game } from '../src/lib/uncharted/types';

const jd = jdFromIso('2027-03-01T00:00:00Z');
const trips = [['earth', 'mars'], ['mars', 'ceres'], ['ceres', 'vesta']] as const;
for (const [from, to] of trips) {
  console.log('\n' + from + ' to ' + to);
  for (const engine of engineList) for (const plain of engine.ice ? [false, true] : [false]) {
    const game: Game = { ...newGame(1), at: 0, fuel: 12_000, hold: [{ goods: 'basalt', pods: 22, cost: 0 }, { goods: 'deuterium', pods: 2, cost: 0 }], engines: { fitted: engine.id, owned: ['twins', engine.id], ...(plain ? { plain } : {}) } };
    const slot = beltSite(from)?.slot ?? 0;
    const order = {
      epoch: jd, state: stationAt(new Propagator(livingSol, jd), from, 0, [0, 0, 0], slot).state, origin: from, target: to, drive: 1,
      longCoast: false, fuel: 12_000, mass: massOf(game), stationSlot: slot, constantDrive: true, destinationSlot: beltSite(to)?.slot,
    } as Order;
    const name = (engine.name + (plain ? ', plain' : '')).padEnd(16);
    try {
      const c = planCourse(flightSystem(order), order), heat = thermalProfile(c, sheet(game).plume);
      console.log(name, ((c.arrival - c.departure) / DAY).toFixed(1).padStart(6), 'days', (c.fuelUsed / 1000).toFixed(2).padStart(6), 't', (heat.visibleSeconds / HOUR).toFixed(1).padStart(6), 'h seen', 'ice', icePods(game, c.fuelUsed));
    } catch (error) { console.log(name, (error as Error).message); }
  }
}
