import { expect, it } from 'vitest';
import { AU_KM, J2000 } from '../lib/astro/constants';
import { parseShipSave, saveShip } from '../lib/flight/ship-save';
import { fleetBook } from '../lib/vessel/fleet-book';
import { ADMIRAL_THEATER, admiralZoom } from './admiral-zoom';
import { localFrame, orbitScale } from './ship-local';
import { ShipSession } from './ship-session';
import { solarFrame } from './ship-solar';
import { chartZoom } from './ship-zoom';

const fresh = () => new ShipSession(() => {}, J2000, 1000);
const selected = 'fleet/intrepid';
const focus = { admiral: true, picked: selected };
const freeze = (s: ShipSession) => ({
  ship: saveShip(s.ship, s.nav, 1000),
  state: structuredClone(s.ship.state),
  orders: fleetBook.save(),
  fuel: s.ship.fuel,
  contact: s.helmTarget(selected)?.to,
  target: s.nav.target,
  call: s.nav.call,
});

it('keeps a frozen fix and draft on the same clock through Orbit, Grid, the seam and Sol', () => {
  const session = fresh();
  const status = session.snapshot(true);
  const before = freeze(session);
  const quote = session.quotePassage(selected);
  expect(quote.ok).toBe(true);
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1440, 900]]) {
    for (const world of ['earth', 'moon', 'ceres']) {
      const orbit = orbitScale(status, world);
      const zoom = admiralZoom(orbit, status.orbitFor(world).radius, 384400);
      for (const km of [ADMIRAL_THEATER - 1, ADMIRAL_THEATER, ADMIRAL_THEATER + 1, orbit.stations, 384400, 1e6, 1.8e6]) {
        const pose = zoom.lens(zoom.at({ km }));
        expect(zoom.read(pose.mode, pose.distance).place.km).toBeCloseTo(km, 4);
        if (pose.mode === 'navigation' && zoom.localAt(zoom.at({ km }), status.orbitFor(world).host.radiusKm)) {
          const args = [status, width, height, chartZoom(orbit, km), 0.34, world, 0.7, orbit, focus] as const;
          const plain = localFrame(...args);
          const grid = localFrame(...args, undefined, { pin: { key: 'aurora', host: world }, mix: 1 });
          expect(grid.reach).toBeCloseTo(plain.reach, 5);
          expect(grid.view.centre).toEqual(plain.view.centre);
          expect(grid.fix).toEqual(plain.fix);
          expect(grid.facilities).toEqual(plain.facilities);
          if (world === 'earth' && km === orbit.stations) {
            expect(plain.resolved).toBe(true);
            expect(plain.facilities.length).toBeGreaterThan(8);
          }
        }
        expect(freeze(session)).toEqual(before);
      }
    }
    solarFrame(status, width, height, 12 * AU_KM, 1.5, true, 0.8, focus);
    expect(session.helmInk(selected, 0, quote)?.nav?.course).toBeDefined();
    expect(freeze(session)).toEqual(before);
  }
});

it('flies identically with a solar camera and a moving local chart, including a mid-flight reload', () => {
  const fly = (solar: boolean) => {
    const session = fresh();
    expect(session.flyTo(selected).ok).toBe(true);
    session.ship.clock.rate = 60;
    for (let frame = 0; frame < 20; frame++) {
      session.advance(1 / 30);
      const s = session.snapshot(true);
      if (solar) solarFrame(s, 390, 844, 12 * AU_KM, frame * 0.02, true, 0.8, focus);
      else localFrame(s, 844, 390, 1, frame * 0.02, 'earth', 0.7, orbitScale(s, 'earth'), focus);
      const target = session.helmTarget(selected)!;
      expect(target.hold).toContain('under way');
      expect(session.helmInk(selected)?.target?.to).toBe(selected);
    }
    session.ship.clock.paused = true;
    const saved = saveShip(session.ship, session.nav, 3000);
    const restored = new ShipSession(() => {}, parseShipSave(saved), 3000);
    expect(restored.ship.clock.elapsed).toBeCloseTo(session.ship.clock.elapsed, 6);
    expect(restored.helmTarget(selected)?.range).toBeCloseTo(session.helmTarget(selected)!.range, 3);
    return freeze(restored);
  };
  expect(fly(true)).toEqual(fly(false));
});
