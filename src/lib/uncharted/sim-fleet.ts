// A working stop between the survey run and Phobos. Only the balance script
// and tests import this file. No contacts or cargo are granted by the script.
import { fleetKey, fleetPositions } from '../../engine/capitals';
import { OrbitalPorts, type Passage } from '../../engine/ship-ports';
import { TAU } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { stationAt } from '../flight/navigation';
import { planPassage } from '../flight/passage';
import { Propagator } from '../flight/propagator';
import { livingSol } from '../world/system';
import { callers, type Captain } from './captains';
import { castOffHold, massOf, tick } from './game';
import { answerHail, finishHail, incomingHail, supplyDeal } from './hails';
import { buyFuel, fuelQuote, payBerth, payCrew } from './harbour';
import { handOver } from './jobs';
import { mission, signMission } from './shipboard';
import { launchShuttle, shuttleOffers } from './shuttle';
import { applyMove, idle, wait, type Ship } from './sim';
import { towns } from './towns';
import { HOUR, type Did, type Game } from './types';

// Plan to the captain's orbit and back to the station. The short final
// collar manoeuvre is included in the stop, without a separate docking burn.
function transfer(ship: Ship, captain: Captain, outbound: boolean): Ship {
  const { game } = ship;
  const hold = castOffHold(game);
  if (hold) throw new Error(hold);
  const world = captain.ship.id;
  const gravity = new Propagator(livingSol, game.epoch!);
  const berth = stationAt(gravity, world, game.at, [0, 0, 0], 0).state;
  const ring = new OrbitalPorts(game.epoch!).ringAt(world, game.at, berth.position);
  const contact = fleetPositions({ state: berth, merchantFleet: true }, ring).find((p) => fleetKey(p.ship) === captain.to)!;
  const bridge = {
    ...berth,
    position: ring.position.map((x, i) => x + contact.offset[i]) as Vec3,
    velocity: ring.velocity.map((x, i) => x + contact.tangent[i] * TAU / contact.period) as Vec3,
  };
  const town = towns.shackleton;
  const plan = planPassage(gravity, {
    to: outbound ? captain.to : 'station/moon/0', name: outbound ? captain.ship.name : town.name,
    body: gravity.layout.indexOf(world), start: outbound ? berth : bridge, slot: outbound ? undefined : 0,
    drive: 1, fuel: ship.fuel, mass: massOf(game),
  }, outbound ? bridge : berth);
  if ('error' in plan) throw new Error(plan.error);
  const fuel = ship.fuel - plan.legs.reduce((used, leg) => used + leg.fuelUsed, 0);
  const elapsed = plan.legs.at(-1)!.arrival;
  const facts = { world, au: town.au, fuel };
  const away = tick(game, { ...facts, elapsed: game.at + 1, phase: 'accelerating' });
  return { ...ship, fuel, game: tick(away, { ...facts, elapsed, phase: 'parked', withShip: outbound }) };
}

function visit(ship: Ship, captain: Captain, work: (game: Game, lock: Passage) => Did) {
  let next = ship.game.call!.berthPaid ? ship : applyMove(ship, payBerth(ship.game));
  next = transfer(next, captain, true);
  next = applyMove(next, work(next.game, { state: 'keeping', hardDock: true, to: captain.to, name: captain.ship.name }));
  const { busy } = next.game;
  if (busy) next.game = tick(next.game, {
    elapsed: busy.until + 1, phase: 'parked', withShip: true, world: captain.ship.id, fuel: next.fuel, au: towns.shackleton.au,
  });
  return transfer(next, captain, false);
}

export function workOrbit(arrival: Ship) {
  if (arrival.game.call?.town !== 'shackleton' || arrival.game.epoch === undefined)
    throw new Error('The fleet stop needs a dated arrival at Shackleton.');
  let ship = idle(arrival);
  const income = { shuttle: 0, mission: 0, distress: 0, urgent: 0, trade: 0, costs: 0, net: 0 };
  // One posting, with the station's fuel charge already deducted on return.
  const run = shuttleOffers(ship.game).filter((r) => r.cradle >= 0).sort((a, b) => b.net - a.net)[0];
  ship = applyMove(ship, launchShuttle(ship.game, run.id, ship.game.at));
  ship = wait(ship, run.seconds);
  income.shuttle = ship.game.purse - arrival.game.purse;

  // Take a local port delivery if one is posted. Some windows have only
  // Earth-bound contracts. Leave on schedule in that case.
  const issuer = callers.find((c) => c.ship.id === 'moon' && mission(ship.game, c).to === 'shackleton');
  if (issuer) {
    ship = visit(ship, issuer, (game) => signMission(game, issuer, mission(game, issuer).id));
    const job = ship.game.jobs.find((j) => j.issuer === issuer.to)!;
    const before = ship.game.purse;
    ship = applyMove(ship, handOver(ship.game, job.id));
    income.mission = ship.game.purse - before;

    // Listen after each hand-over. A rescue unlocks priority work, and
    // delivering that earns enough trust for a private two-pod order.
    for (let i = 0; i < 3; i++) {
      ship = wait(ship, i ? 6 * HOUR : 1);
      const call = incomingHail(ship.game);
      if (!call) break;
      ship = applyMove(ship, answerHail(ship.game, call.id, true));
      const beforePurchase = ship.game.purse;
      if (call.kind === 'trade') ship = applyMove(ship, supplyDeal(ship.game, call.id));
      const cost = beforePurchase - ship.game.purse;
      ship = idle(ship);
      ship = visit(ship, call.captain, (game, lock) => {
        const paid = call.kind === 'urgent' ? handOver(game, call.id, lock) : finishHail(game, call.id, lock);
        if (!('no' in paid)) income[call.kind] += paid.game.purse - game.purse - cost;
        return paid;
      });
    }
  }

  // Restore the fuel used locally so the next crossing doesn't hide it.
  const { kg } = fuelQuote(ship.game, 'shackleton', ship.fuel, Math.round(arrival.fuel - ship.fuel));
  if (kg) ship = { ...applyMove(ship, buyFuel(ship.game, 'shackleton', kg)), fuel: ship.fuel + kg };
  if (ship.game.owed >= 1) ship = applyMove(ship, payCrew(ship.game));
  income.net = ship.game.purse - arrival.game.purse;
  income.costs = income.mission + income.shuttle + income.distress + income.urgent + income.trade - income.net;
  const hours = (ship.game.at - arrival.game.at) / HOUR;
  ship.trail = [...ship.trail, 'Shackleton work, ' + hours.toFixed(1) + ' h, ' + kg + ' kg refuelled · ' + JSON.stringify(income)];
  return { ship, income, hours };
}
