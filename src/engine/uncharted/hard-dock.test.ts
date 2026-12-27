import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { J2000 } from '../../lib/astro/constants';
import { planCourse } from '../../lib/flight/navigation';
import { parseShipSave, saveShip } from '../../lib/flight/ship-save';
import { livingSol } from '../../lib/world/system';
import { callers, captainOf } from '../../lib/uncharted/captains';
import { massOf, newGame, tick } from '../../lib/uncharted/game';
import { magpie } from '../../lib/uncharted/ship';
import { fleetFor, fleetKey, fleetRuns } from '../capital-table';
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
    const targets = [...fleetFor('earth'), ...fleetFor('moon')].map(fleetKey);
    expect(callers.map((person) => person.to)).toEqual(targets);
    expect(new Set(callers.map((person) => person.portrait)).size).toBe(targets.length);
    expect(new Set(callers.map((person) => person.background)).size).toBe(8);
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
    if (captainOf(to)!.ship.id === 'moon') {
      const course = planCourse(livingSol, { ...session.ship.order('moon', 1), constantDrive: true });
      expect(session.ship.execute(course)).toBe(true);
      arrive(session);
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
    const port = 'station/' + aboard.ship.reference.id + '/0';
    expect(aboard.flyTo(port).ok).toBe(false);
    expect(aboard.castOffHold()).toBeTruthy();
    expect(aboard.undock(other)).toBe(false);
    expect(aboard.undock(to)).toBe(true);
    expect(resume(aboard).snapshot().passage?.hardDock).toBeUndefined();
    expect(aboard.flyTo(port).ok).toBe(true);
    arrive(aboard);
    expect(aboard.snapshot().berth?.slot).toBe(0);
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
