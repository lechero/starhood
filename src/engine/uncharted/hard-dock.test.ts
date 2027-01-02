import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { J2000 } from '../../lib/astro/constants';
import { planCourse } from '../../lib/flight/navigation';
import { beltSite, flightSystem } from '../../lib/flight/ship-belt';
import { parseShipSave, saveShip } from '../../lib/flight/ship-save';
import { facilityKey } from '../../lib/flight/ship-stations';
import { callers, captainOf, returnPort } from '../../lib/uncharted/captains';
import { massOf, newGame, tick } from '../../lib/uncharted/game';
import { magpie } from '../../lib/uncharted/ship';
import { towns } from '../../lib/uncharted/towns';
import { townIds } from '../../lib/uncharted/types';
import { fleetFor, fleetKey, fleetRuns, merchantShips } from '../capital-table';
import { ShipSession } from '../ship-session';

const flight = { name: magpie.name, navy: false, mass: () => massOf(newGame(11)), fuel: magpie.tankKg };
const launch = () => new ShipSession(() => {}, J2000, 1000, flight);
function arrive({ ship }: ShipSession) {
  ship.clock.elapsed = ship.route.at(-1)!.course.arrival;
  ship.sync();
  ship.clock.paused = true;
}
function resume(session: ShipSession) {
  const saved = parseShipSave(saveShip(session.ship, session.nav, 1000));
  return new ShipSession(() => {}, saved, 1000, flight);
}

describe('Windfall at a fleet collar', () => {
  it('uses a distinct captain for each local hull and independent bridge art', () => {
    // The Simurgh has no captain yet, so no course leads to her.
    const targets = townIds.flatMap((id) => fleetFor(towns[id].world, true)).map(fleetKey).filter((to) => to !== 'fleet/simurgh');
    expect(captainOf('fleet/simurgh')).toBeUndefined();
    expect(new Set(targets).size).toBe(28);
    expect(new Set(callers.map((person) => person.name)).size).toBe(targets.length);
    for (const ship of merchantShips) expect(fleetFor(ship.id)).not.toContain(ship);
    expect(callers.map((person) => person.to)).toEqual(targets);
    expect(new Set(callers.map((person) => person.portrait)).size).toBe(targets.length);
    expect(new Set(callers.map((person) => person.background)).size).toBe(16);
    for (const { portrait, background } of callers) {
      for (const path of [portrait, background]) {
        const image = readFileSync(join('public', path));
        expect(image.toString('ascii', 8, 12)).toBe('WEBP');
        if (path === portrait) expect(image.includes(Buffer.from('ALPH'))).toBe(true);
      }
    }
    for (const hull of fleetRuns) expect(captainOf(fleetKey(hull))).toBeUndefined();
    expect(captainOf('fleet/ton-emora')).toBeUndefined();
  });

  it.each(callers.map((captain) => captain.to))('requires a separate approach to %s and retains the clamps on reload', (to) => {
    const session = launch();
    const other = to === 'fleet/vigil' ? 'fleet/wayfarer' : 'fleet/vigil';
    const world = captainOf(to)!.ship.id;
    const destinationSlot = beltSite(world)?.slot ?? 0;
    if (world !== 'earth') {
      const order = { ...session.ship.order(world, 1), constantDrive: true, destinationSlot };
      const course = planCourse(flightSystem(order), order);
      expect(session.ship.execute(course)).toBe(true);
      arrive(session);
      session.ship.bunker(magpie.tankKg);
    }
    expect(session.hardDock(to, magpie.metres)).toBeTruthy();
    expect(session.flyTo(to).ok).toBe(true);
    expect(session.hardDock(to, magpie.metres)).toBeTruthy();
    arrive(session);
    const met = session.snapshot();
    expect(met.passage?.hardDock).toBeUndefined();
    expect(met.passage?.state).toBe('keeping');
    expect(session.hardDock(other, magpie.metres)).toBeTruthy();
    expect(session.hardDock('station/earth/0', magpie.metres)).toBeTruthy();
    expect(session.hardDock(to, magpie.metres)).toBeUndefined();
    const approaching = resume(session);
    expect(approaching.snapshot().passage).toMatchObject({ to, state: 'underway', hardDock: true });
    expect(approaching.undock(to)).toBe(false);
    arrive(approaching);
    const aboard = resume(approaching);
    const locked = aboard.snapshot();
    expect(locked.passage).toMatchObject({ to, state: 'keeping', hardDock: true });
    expect(locked.passage!.range).toBeCloseTo((captainOf(to)!.ship.span + magpie.metres) / 2000, 3);
    expect(locked.liveFuel).toBeLessThan(met.liveFuel);
    expect(locked.berth).toBeUndefined();
    const taken = aboard.ship.bunker(1000);
    expect(taken).toBeGreaterThan(0);
    expect(resume(aboard).ship.fuel).toBeCloseTo(locked.liveFuel + taken);
    const port = facilityKey(returnPort(world));
    expect(aboard.flyTo(port).ok).toBe(false);
    expect(aboard.castOffHold()).toBeTruthy();
    expect(aboard.undock(other)).toBe(false);
    expect(aboard.undock(to)).toBe(true);
    expect(resume(aboard).snapshot().passage?.hardDock).toBeUndefined();
    expect(aboard.flyTo(port).ok).toBe(true);
    arrive(aboard);
    expect(aboard.snapshot().berth).toMatchObject({ id: world, slot: destinationSlot });
  });

  it.each(callers.filter((c) => ['earth', 'moon'].includes(c.ship.id)).map((c) => c.to))('plans a crossing from the orbit of %s without losing the departure', (from) => {
    const session = launch();
    const world = captainOf(from)!.ship.id;
    if (world === 'moon') {
      expect(session.ship.execute(planCourse(flightSystem({ origin: 'earth', target: world }), { ...session.ship.order(world, 1), constantDrive: true }))).toBe(true);
      arrive(session);
    }
    expect(session.flyTo(from).ok).toBe(true);
    arrive(session);
    expect(session.hardDock(from, magpie.metres)).toBeUndefined();
    arrive(session);
    const ready = resume(session);
    expect(ready.undock(from)).toBe(true);
    const ship = ready.ship;
    const to = world === 'earth' ? 'moon' : 'earth';
    const order = ship.order(to, 1);
    expect(order.holding).toBeDefined();
    const crossing = planCourse(flightSystem(order), { ...order, constantDrive: true });
    const departure = ship.stateAt(crossing.departure, ship.gravity);
    const release = crossing.samples.find((s) => s.elapsed === crossing.departure)!;
    expect(release.position).toEqual(departure.position);
    expect(ship.execute(crossing)).toBe(true);
    const enRoute = resume(ready);
    arrive(enRoute);
    expect(enRoute.ship.reference.id).toBe(to);
    expect(enRoute.ship.order(world, 1).holding).toBeUndefined();
    const recipient = to === 'moon' ? 'fleet/shackleton' : 'fleet/wayfarer';
    expect(enRoute.flyTo(recipient).ok).toBe(true);
    arrive(enRoute);
    expect(enRoute.hardDock(recipient, magpie.metres)).toBeUndefined();
    arrive(enRoute);
    expect(enRoute.snapshot().passage).toMatchObject({ to: recipient, state: 'keeping', hardDock: true });
  });

  it('opens a port call only at a real berth', () => {
    const facts = { phase: 'parked', world: 'earth', elapsed: 0, au: 1, fuel: 400 };
    const home = tick(newGame(7), facts);
    const held = tick(home, { ...facts, elapsed: 60, withShip: true });
    expect(held.call).toBeUndefined();
    expect(held.inPort).toBe(false);
    expect(held.purse).toBe(home.purse);
    const coupled = tick(held, { ...facts, elapsed: 80, fuel: 393.8, withShip: true });
    expect(coupled.fuel).toBe(394);
    expect(coupled.call).toBeUndefined();
    expect(coupled.purse).toBe(home.purse);
    const port = tick(coupled, { ...facts, elapsed: 120, phase: 'arrived' });
    expect(port.call?.town).toBe('highport');
  });
});
