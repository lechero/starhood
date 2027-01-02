// The engines beside each other on the same trips, flown by the real planner:
//   node --import tsx scripts/engine-trips.ts
// Each course is the one the Plan page plots by itself: 1 g, a full tank, 24 pods of our own aboard.
// Behind them stand the same engines worked up as far as they go, and then the worlds beyond the belt,
// reckoned as the yard reckons them: a ship refitted for it, 30 t of fuel, the best and the worst date of ten years.
import { beltSite, flightSystem } from '../src/lib/flight/ship-belt';
import { planCourse, stationAt, type Order } from '../src/lib/flight/navigation';
import { Propagator } from '../src/lib/flight/propagator';
import { jdFromIso } from '../src/lib/astro/time';
import { livingSol } from '../src/lib/world/system';
import { stepsOf } from '../src/lib/uncharted/engine-marks';
import { engineList, type Engine } from '../src/lib/uncharted/engines';
import { massOf, newGame } from '../src/lib/uncharted/game';
import { burnOf, charted, leg } from '../src/lib/uncharted/legs';
import { thermalProfile } from '../src/lib/uncharted/thermal';
import { icePods } from '../src/lib/uncharted/torch';
import { sheet } from '../src/lib/uncharted/upgrades';
import { DAY, HOUR, type EngineShed, type Game, type Lot } from '../src/lib/uncharted/types';

const jd = jdFromIso('2027-03-01T00:00:00Z');
const trips = [['earth', 'mars'], ['mars', 'ceres'], ['ceres', 'vesta']] as const;
const ways = engineList.flatMap((engine) => (engine.feed ? [false, true] : [false]).flatMap((plain) => [...new Set([0, plain ? 0 : stepsOf(engine.id)])].map((steps) => ({ engine, plain, steps }))));
type Way = (typeof ways)[number];
const shed = ({ engine, plain, steps }: Way): EngineShed => ({ fitted: engine.id, owned: ['twins', engine.id], marks: { [engine.id]: steps }, ...(plain ? { plain } : {}) });
const named = ({ engine, plain, steps }: Way) => (engine.name + (plain ? ', plain' : steps ? ', ' + steps + ' steps' : '')).padEnd(24);
const fed = (engine: Engine, pods: number): Lot[] => [{ goods: 'basalt', pods: pods - 2, cost: 0 }, { goods: engine.feed?.goods ?? 'deuterium', pods: 2, cost: 0 }];
for (const [from, to] of trips) {
  console.log('\n' + from + ' to ' + to);
  for (const way of ways) {
    const game: Game = { ...newGame(1), at: 0, fuel: 12_000, hold: fed(way.engine, 24), engines: shed(way) };
    const slot = beltSite(from)?.slot ?? 0;
    const order = {
      epoch: jd, state: stationAt(new Propagator(livingSol, jd), from, 0, [0, 0, 0], slot).state, origin: from, target: to, drive: 1,
      longCoast: false, fuel: 12_000, mass: massOf(game), stationSlot: slot, constantDrive: true, destinationSlot: beltSite(to)?.slot,
    } as Order;
    try {
      const c = planCourse(flightSystem(order), order), heat = thermalProfile(c, sheet(game).plume);
      console.log(named(way), ((c.arrival - c.departure) / DAY).toFixed(1).padStart(6), 'days', (c.fuelUsed / 1000).toFixed(1).padStart(5), 't', (heat.visibleSeconds / HOUR).toFixed(1).padStart(5), 'h seen', 'pods', icePods(game, c.fuelUsed));
    } catch (error) { console.log(named(way), (error as Error).message); }
  }
}
const upgrades = { tanks: 4, provisions: 3, hold: 2, frame: 2, computer: 2 } as const;
const far = ['callisto', 'titan', 'titania', 'triton', 'pluto'].filter(charted);
console.log('\nfrom ceres, days and tonnes ' + far.map((id) => id.padStart(17)).join(''));
for (const way of ways) {
  const game: Game = { ...newGame(1), at: 0, upgrades, fuel: 30_000, hold: fed(way.engine, 42), engines: shed(way) }, mass = massOf(game);
  console.log(named(way), far.map((id) => {
    const legs = Array.from({ length: 73 }, (_, i) => leg('ceres', id, jd + 50 * i, 1, mass.pace)), days = legs.map((l) => l.days);
    return (Math.round(Math.min(...days)) + '–' + Math.round(Math.max(...days)) + ', ' + Math.round(Math.max(...legs.map((l) => burnOf(l.deltaV, mass, 30_000))) / 1000) + ' t').padStart(17);
  }).join(''));
}
