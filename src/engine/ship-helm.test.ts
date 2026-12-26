import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { TANK_CAPACITY, availableDeltaV } from '../lib/flight/fuel';
import { DOCK_RANGE_KM, HELM_BURN_RATE, HELM_IMPACT_WARNING } from '../lib/flight/hand-helm';
import { HELM_HORIZON_KM } from '../lib/flight/nav-plot';
import { norm, stationAt } from '../lib/flight/navigation';
import { Propagator, subtract } from '../lib/flight/propagator';
import { parseShipSave, saveShip } from '../lib/flight/ship-save';
import { livingSol } from '../lib/world/system';
import { fleetPositions } from './capitals';
import { ShipSession } from './ship-session';
import { localFrame } from './ship-local';

// Aurora fresh at the Meridian Yard, the clock held as a new flight opens.
const atYard = () => new ShipSession(() => {}, J2000);
// The deck's own clock, a thirtieth of a second at a time.
function run(session: ShipSession, seconds: number) {
  for (let frame = 0; frame < Math.round(seconds * 30); frame++) session.advance(1 / 30);
}
function adrift() {
  const session = atYard();
  expect(session.castOff()).toBeUndefined();
  return session;
}
// Put her beside a numbered berth of Earth: astern of it, closing slowly.
function beside(session: ShipSession, slot: number, km: number, closing = 0.01) {
  const { ship } = session;
  const g = new Propagator(livingSol, ship.epoch);
  const { state } = stationAt(g, 'earth', ship.clock.elapsed, ship.state.position, slot);
  const earth = 3 * g.layout.indexOf('earth');
  g.seek(state.elapsed);
  const along = subtract(state.velocity, g.velocity(earth, state.elapsed));
  const speed = norm(along);
  const tangent = along.map((v) => v / speed) as Vec3;
  ship.setFlight(
    {
      elapsed: state.elapsed,
      impact: null,
      position: state.position.map((x, i) => x - tangent[i] * km) as Vec3,
      velocity: state.velocity.map((v, i) => v + tangent[i] * closing) as Vec3,
    },
    ship.fuel,
  );
}

describe('casting off', () => {
  it('leaves the yard for free flight and starts the clock', () => {
    const session = atYard();
    expect(session.snapshot().berth?.name).toBe('Meridian Yard');
    expect(session.nav.planning).toBe(true);
    expect(session.ship.clock.paused).toBe(true);
    expect(session.castOff()).toBeUndefined();
    const { ship } = session;
    expect(ship.freeFlight).toBeTruthy();
    expect(ship.clock.paused).toBe(false);
    // The course plotted from the berth went with the berth.
    expect(session.nav.planning).toBe(false);
    const status = session.snapshot();
    expect(status.berth).toBeUndefined();
    expect(status.phase).toBe('coasting');
    expect(status.freeFlight?.fromSlot).toBeNull();
    expect(session.castOff()).toBe('Aurora is already under way');
  });

  it('is held while a shuttle is out or a course is being flown', () => {
    const out = atYard();
    const [first, second] = out.fleet.shuttles;
    out.fleet = { ...out.fleet, shuttles: [{ ...first, at: 'selene' }, second] };
    expect(out.castOff()).toBe('Recover the cargo shuttles first');
    expect(out.ship.freeFlight).toBeUndefined();

    const bound = atYard();
    const quote = bound.flyTo('fleet/intrepid');
    if (!quote.ok) throw new Error(quote.reason);
    bound.advance(1 / 30);
    expect(bound.castOff()).toBe('Aurora is under way. Wait for her to arrive');
  });

  it('lets go of a ship she keeps company with', () => {
    const session = atYard();
    const quote = session.flyTo('fleet/intrepid');
    if (!quote.ok) throw new Error(quote.reason);
    session.ship.clock.elapsed = quote.legs.at(-1)!.arrival + 5;
    session.ship.sync();
    expect(session.snapshot().passage).toMatchObject({ state: 'keeping', name: 'Intrepid' });
    expect(session.castOff()).toBeUndefined();
    const status = session.snapshot();
    expect(status.passage).toBeUndefined();
    // She left no berth, so none is drawn beside her.
    expect(status.freeFlight?.fromSlot).toBeUndefined();
  });
});

describe('burning by hand', () => {
  it('needs her to be away first', () => {
    expect(atYard().burn({ axis: 'prograde', g: 1 })).toBe('Cast off first');
  });

  it('follows the voyage clock, its rate and its pause', () => {
    const session = adrift();
    const { ship } = session;
    expect(session.burn({ axis: 'prograde', g: 1 })).toBeUndefined();
    // Held, nothing burns.
    ship.clock.paused = true;
    const tank = ship.fuel;
    run(session, 1);
    expect(ship.fuel).toBe(tank);
    expect(ship.freeFlight?.burn).toEqual({ axis: 'prograde', g: 1 });
    // Auto is real time in free flight: two seconds of clock for two of the deck's.
    ship.clock.paused = false;
    const from = ship.clock.elapsed;
    run(session, 2);
    expect(ship.clock.elapsed - from).toBeCloseTo(2, 6);
    expect(ship.fuel).toBeLessThan(tank);
    expect(session.snapshot().burn).toBeCloseTo(1, 6);
    // A fast clock is held back while the drive is lit, and let go with it.
    ship.clock.rate = 3600;
    const lit = ship.clock.elapsed;
    run(session, 1);
    expect(ship.clock.elapsed - lit).toBeCloseTo(HELM_BURN_RATE, 6);
    expect(session.effectiveRate).toBeCloseTo(HELM_BURN_RATE, 6);
    session.burn();
    expect(session.snapshot().burn).toBe(0);
    const dark = ship.clock.elapsed;
    run(session, 1);
    expect(ship.clock.elapsed - dark).toBeCloseTo(3600, 3);
    expect(ship.clock.rate).toBe(3600);
  });

  it('changes the orbit the helm reads', () => {
    const session = adrift();
    const before = session.helmPicture()!;
    expect(before.host.id).toBe('earth');
    expect(before.orbit.kind).toBe('orbit');
    expect(before.path.end).toBe('orbit');
    session.burn({ axis: 'prograde', g: 1 });
    run(session, 40);
    session.burn();
    const after = session.helmPicture(performance.now() + 1000)!;
    expect(after.orbit.apoapsis).toBeGreaterThan(before.orbit.apoapsis + 1500);
    expect(after.path).not.toBe(before.path);
    expect(after.path.marks.some((mark) => mark.kind === 'apoapsis')).toBe(true);
    expect(availableDeltaV(TANK_CAPACITY) - availableDeltaV(session.ship.fuel)).toBeGreaterThan(0.3);
  });

  it('keeps the path while she coasts and takes it again as she burns', () => {
    // The deck reads the path on every frame too, by the real clock. Give it
    // and the readings below the same one, or a slow machine tells them apart.
    const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
    onTestFinished(() => clock.mockRestore());
    const pathAt = (ms: number) => {
      clock.mockReturnValue(ms);
      return session.helmPicture()!.path;
    };
    const session = adrift();
    const first = pathAt(0);
    run(session, 2);
    // Coasting on: the same path, though the reading of the orbit is new.
    expect(pathAt(10_000)).toBe(first);
    // Under thrust it is taken again, a few times a second and no more.
    session.burn({ axis: 'prograde', g: 1 });
    run(session, 1);
    const burning = pathAt(10_050);
    expect(burning).not.toBe(first);
    run(session, 0.1);
    expect(pathAt(10_100)).toBe(burning);
    expect(pathAt(10_200)).not.toBe(burning);
    session.burn();
    run(session, 1);
    // With the drive dark it is kept again.
    const settled = pathAt(10_400);
    expect(settled).not.toBe(burning);
    run(session, 1);
    expect(pathAt(20_000)).toBe(settled);
  });

  it('is saved as a free flight with the drive dark', () => {
    const session = adrift();
    session.burn({ axis: 'prograde', g: 1 });
    run(session, 10);
    const saved = parseShipSave(saveShip(session.ship, session.nav, 1000));
    expect(saved.flight?.reference).toBe('earth');
    const resumed = new ShipSession(() => {}, saved, 1000);
    expect(resumed.ship.freeFlight).toBeTruthy();
    expect(resumed.ship.freeFlight?.burn).toBeUndefined();
    expect(resumed.ship.state.position).toEqual(session.ship.state.position);
    expect(resumed.ship.fuel).toBeCloseTo(session.ship.fuel, 6);
    expect(resumed.helmPicture()?.orbit.kind).toBe('orbit');
  });
});

describe('docking by hand', () => {
  it('lists the stations of her world, the yard she left first', () => {
    const session = adrift();
    const stations = session.helmStations();
    expect(stations.length).toBeGreaterThan(8);
    expect(stations[0]).toMatchObject({
      to: 'station/earth/yard',
      name: 'Meridian Yard',
      docks: true,
      window: 'ready',
    });
    expect(stations[0].range).toBeLessThan(1);
    expect(stations.at(-1)!.window).toBe('far');
    for (let i = 1; i < stations.length; i++) expect(stations[i].range).toBeGreaterThanOrEqual(stations[i - 1].range);
    // At a berth there is nothing to take.
    expect(atYard().helmStations()).toEqual([]);
  });

  it('goes back into the yard from beside it', () => {
    const session = adrift();
    run(session, 20);
    const quote = session.dock('station/earth/yard');
    if (!quote.ok) throw new Error(quote.reason);
    expect(quote.seconds).toBeLessThanOrEqual(900);
    expect(quote.legs).toHaveLength(1);
    session.ship.clock.elapsed = quote.legs[0].arrival + 5;
    session.ship.sync();
    const status = session.snapshot();
    expect(status.berth?.name).toBe('Meridian Yard');
    expect(status.freeFlight).toBeUndefined();
    expect(session.castOffHold()).toBeUndefined();
  });

  it('takes a numbered berth she has been flown close to', () => {
    const session = adrift();
    beside(session, 2, 12);
    const [nearest] = session.helmStations();
    expect(nearest).toMatchObject({ to: 'station/earth/2', docks: true, window: 'ready' });
    expect(nearest.range).toBeCloseTo(12, 1);
    const quote = session.dock(nearest.to);
    if (!quote.ok) throw new Error(quote.reason);
    expect(quote.wait).toBe(0);
    expect(quote.deltaV).toBeLessThan(1);
    // Flown on the deck's clock to the berth.
    const { ship } = session;
    for (let frame = 0; frame < 40_000 && ship.clock.elapsed < quote.legs[0].arrival; frame++) session.advance(1 / 30);
    session.advance(1 / 30);
    expect(ship.phase).toBe('arrived');
    expect(session.berth).toMatchObject({ id: 'earth', slot: 2 });
    expect(ship.freeFlight).toBeUndefined();
    // And she can leave it again.
    expect(session.castOff()).toBeUndefined();
    expect(ship.freeFlight?.fromSlot).toBe(2);
  });

  it('says why a station cannot be taken from here', () => {
    const session = adrift();
    beside(session, 2, DOCK_RANGE_KM * 3);
    expect(session.dock('station/earth/2')).toMatchObject({
      ok: false,
      reason: 'Meridian 03 is too far off to take by hand',
    });
    beside(session, 2, 10, 0.5);
    expect(session.dock('station/earth/2')).toMatchObject({
      ok: false,
      reason: 'Too fast past Meridian 03. Slow down',
    });
    expect(session.ship.freeFlight).toBeTruthy();
  });
});

describe('falling to a world', () => {
  // Brake her on the spot until the way ahead ends on the ground.
  function falling() {
    const session = adrift();
    const { ship } = session;
    const g = ship.gravity;
    const earth = 3 * g.layout.indexOf('earth');
    g.seek(ship.state.elapsed);
    const about = subtract(ship.state.velocity, g.velocity(earth, ship.state.elapsed));
    const home = g.velocity(earth, ship.state.elapsed);
    ship.setFlight({ ...ship.state, velocity: home.map((v, i) => v + about[i] * 0.3) as Vec3 }, ship.fuel);
    return session;
  }

  it('holds a fast clock back so there is time to do something about it', () => {
    const session = falling();
    const { ship } = session;
    const picture = session.helmPicture()!;
    expect(picture.path.end).toBe('impact');
    const strike = picture.path.marks.find((mark) => mark.kind === 'impact')!;
    const left = strike.elapsed - ship.clock.elapsed;
    expect(left).toBeGreaterThan(600);
    // A day a second would have her down within the frame.
    ship.clock.rate = 86400;
    session.advance(1 / 30);
    expect(ship.state.impact).toBeNull();
    expect(session.effectiveRate).toBeLessThanOrEqual(left / HELM_IMPACT_WARNING + 1e-6);
    expect(session.effectiveRate).toBeGreaterThan(HELM_BURN_RATE);
    expect(ship.clock.rate).toBe(86400);
    // Left alone she still comes down, and no sooner than the warning allows.
    let frames = 0;
    while (!ship.state.impact && frames < 30 * 600) {
      session.advance(1 / 30);
      frames++;
    }
    expect(ship.state.impact).toBe('Earth');
    expect(frames / 30).toBeGreaterThan(HELM_IMPACT_WARNING);
    expect(session.castOff()).toBe('Aurora is down on Earth');
    expect(session.burn({ axis: 'prograde', g: 1 })).toBe('Aurora is down on Earth');
  });

  it('lets the clock go again once a burn has lifted the low point', () => {
    const session = falling();
    const { ship } = session;
    ship.clock.rate = 3600;
    session.advance(1 / 30);
    expect(session.effectiveRate).toBeLessThan(3600);
    // Give her back the speed of a round orbit.
    const g = ship.gravity;
    const earth = 3 * g.layout.indexOf('earth');
    g.seek(ship.state.elapsed);
    const home = g.velocity(earth, ship.state.elapsed);
    const about = subtract(ship.state.velocity, home);
    const r = norm(subtract(ship.state.position, g.position(earth)));
    const round = Math.sqrt(g.mu[earth / 3] / r) / norm(about);
    ship.setFlight({ ...ship.state, velocity: home.map((v, i) => v + about[i] * round) as Vec3 }, ship.fuel);
    // The way ahead is taken again a moment after the drive has changed it.
    expect(session.helmPicture(performance.now() + 1000)!.path.end).toBe('orbit');
    session.advance(1 / 30);
    expect(session.effectiveRate).toBeCloseTo(3600, 3);
  });
});

describe('what the helm is flown at', () => {
  it('reads a ship of her world from the berth and offers the flight', () => {
    const session = atYard();
    const target = session.helmTarget('fleet/intrepid')!;
    expect(target).toMatchObject({ to: 'fleet/intrepid', name: 'Intrepid', host: 'earth', docks: false });
    expect(target.hold).toBeUndefined();
    expect(target.range).toBeGreaterThan(100);
    // About Earth, on the ring the fleet keeps.
    expect(norm(target.at)).toBeGreaterThan(6371);
    expect(norm(target.at)).toBeLessThan(60_000);
    // At a berth the chart marks only the target: there is no way ahead to draw.
    const ink = session.helmInk('fleet/intrepid')!;
    expect(ink.path).toBeUndefined();
    expect(ink.target).toMatchObject({ to: 'fleet/intrepid', name: 'Intrepid', ready: true });
    // With nothing picked there is still everything in reach to mark.
    const bare = session.helmInk()!;
    expect(bare).toMatchObject({ host: 'earth', kind: 'orbit' });
    expect(bare.path).toBeUndefined();
    expect(bare.target).toBeUndefined();
    expect(bare.nav!.contacts.length).toBeGreaterThan(15);
  });

  it('measures a hull, a berth and a scheduled run at one epoch, independently of the flight plan', () => {
    for (const session of [atYard(), adrift()]) {
      run(session, 2);
      for (const key of ['fleet/intrepid', 'station/earth/0', 'fleet/hadley']) {
        const listed = session.navContacts().find(c => c.to === key)!;
        const aim = session.helmTarget(key)!;
        expect(aim.range).toBeCloseTo(listed.range, 6);
        expect(aim.closing).toBeCloseTo(listed.closing, 6);
        expect(session.helmInk(key)!.target!.at).toEqual(listed.at);
        if (key === 'fleet/intrepid') {
          expect(Math.abs(aim.range - aim.rendezvous!)).toBeGreaterThan(0.1);
          expect(session.quotePassage(key)).toMatchObject({ ok: true });
        } else expect(aim.rendezvous).toBeUndefined();
        if (key === 'fleet/hadley') {
          expect(aim.hold).toContain('Scheduled traffic');
          expect(aim.circle).toBeUndefined();
          expect(session.quotePassage(key).ok).toBe(false);
        }
      }
    }
  });

  it('loses and reacquires a silent ship as the escort crosses the limb', () => {
    const session = adrift();
    const { ship } = session;
    const ring = session.snapshot(true).orbitFor('neptune');
    const mark = fleetPositions({ state: ship.state }, ring).find(fix => fix.ship.hull === 'ton-emora')!;
    const place = (scale: number) => ({
      ...ship.state,
      position: mark.offset.map((x, i) => ring.position[i] + x * scale) as Vec3,
      velocity: ring.velocity,
    });
    ship.setFlight(place(1.3), ship.fuel);
    const key = 'fleet/ton-emora';
    for (const side of [1, -1, 1]) {
      ship.escort = { state: place(side * 1.01), deltaV: 0 };
      expect(!!session.helmTarget(key)).toBe(side > 0);
      expect(session.navContacts().some(item => item.to === key)).toBe(side > 0);
      expect(!!session.helmInk(key)?.target).toBe(side > 0);
      expect(session.passageOffers().some(item => item.to === key)).toBe(side > 0);
      expect(!!session.navLines(key)).toBe(side > 0);
      const chart = localFrame(session.snapshot(true), 390, 844, 1, 0, 'neptune', 0, undefined, { admiral: true });
      expect(chart.fleet.some(p => p.ship.hull === 'ton-emora')).toBe(side > 0);
    }
  });

  it('knows nothing of a ship of another world, or of no ship at all', () => {
    const session = atYard();
    expect(session.helmTarget('station/mars/0')).toBeUndefined();
    expect(session.helmTarget('fleet/nobody')).toBeUndefined();
  });

  it('reads the yard she has just left as close, slow and ready to take', () => {
    const session = adrift();
    run(session, 2);
    const yard = session.helmStations()[0];
    const target = session.helmTarget(yard.to)!;
    expect(target).toMatchObject({ docks: true, window: 'ready' });
    expect(target.range).toBeLessThan(1);
    // She drifts away from it at the push of the cast off: opening, slowly.
    expect(target.speed).toBeLessThan(0.01);
    expect(target.closing).toBeLessThan(0);
  });
});

describe('the ink of the helm on the chart', () => {
  it('draws the way ahead about the world that holds her, and the push of the drive', () => {
    const session = adrift();
    const { ship } = session;
    const coasting = session.helmInk()!;
    expect(coasting).toMatchObject({ host: 'earth', kind: 'orbit', round: true });
    expect(coasting.path!.end).toBe('orbit');
    expect(coasting.thrust).toBeUndefined();
    session.burn({ axis: 'retrograde', g: 1 });
    // The bow comes round first: the drive is set, and dark.
    session.advance(1 / 30);
    const turning = session.helmInk()!;
    expect(turning.thrust).toMatchObject({ lit: false });
    expect(norm(turning.thrust!.direction)).toBeCloseTo(1, 9);
    run(session, 40);
    expect(session.helmInk()!.thrust).toMatchObject({ lit: true });
    // Held, it is set and not lit.
    ship.clock.paused = true;
    expect(session.helmInk()!.thrust).toMatchObject({ lit: false });
  });

  it('names the world a path that leaves passes on to', () => {
    const session = adrift();
    const { ship } = session;
    const g = ship.gravity;
    const earth = 3 * g.layout.indexOf('earth');
    g.seek(ship.state.elapsed);
    const home = g.velocity(earth, ship.state.elapsed);
    const about = subtract(ship.state.velocity, home);
    ship.setFlight({ ...ship.state, velocity: home.map((v, i) => v + about[i] * 1.6) as Vec3 }, ship.fuel);
    const ink = session.helmInk()!;
    expect(ink.kind).toBe('escape');
    expect(ink.onward).toBe('Sun');
    expect(ink.path!.marks.at(-1)).toMatchObject({ kind: 'escape', into: 0 });
  });
});

describe('everything within the horizon of the helm', () => {
  it('lists the ships and stations of her world and of the Moon, nearest first', () => {
    const session = atYard();
    const contacts = session.navContacts();
    expect(contacts.length).toBeGreaterThan(15);
    for (let i = 1; i < contacts.length; i++) expect(contacts[i].range).toBeGreaterThanOrEqual(contacts[i - 1].range);
    expect(contacts.every((c) => c.range <= HELM_HORIZON_KM)).toBe(true);
    expect(new Set(contacts.map((c) => c.world))).toEqual(new Set(['earth', 'moon']));
    // Where she lies is nowhere to go.
    expect(contacts.some((c) => c.to === 'station/earth/yard')).toBe(false);
    const near = contacts.find((c) => c.to === 'fleet/intrepid')!;
    expect(near).toMatchObject({ name: 'Intrepid', kind: 'ship', near: true, worldName: 'Earth' });
    expect(near.color).toMatch(/^#[0-9a-f]{6}$/);
    const far = contacts.find((c) => c.world === 'moon' && c.kind === 'station')!;
    expect(far).toMatchObject({ near: false, worldName: 'Moon' });
    expect(far.range).toBeGreaterThan(300_000);
    // Placed from Earth, where the chart is.
    expect(norm(far.at)).toBeGreaterThan(300_000);
  });

  it('reads one of the Moon as far: a course to plot, not a flight of the helm', () => {
    const session = atYard();
    const far = session.navContacts().find((c) => c.world === 'moon' && c.kind === 'station')!;
    const target = session.helmTarget(far.to)!;
    expect(target).toMatchObject({ host: 'moon', hostName: 'Moon', far: true, docks: false });
    expect(target.hold).toContain('circles the Moon');
    expect(target.range).toBeCloseTo(far.range, 3);
    // Its mark is placed about Earth, the world the ink is about.
    const ink = session.helmInk(far.to)!;
    expect(ink.host).toBe('earth');
    expect(norm(ink.target!.at)).toBeGreaterThan(300_000);
    expect(ink.target!.ready).toBe(false);
    // The two do not circle one world, so there are no planes to compare.
    const lines = session.navLines(far.to)!;
    expect(lines.inclination).toBeUndefined();
    expect(lines.ink.circle).toBeUndefined();
    expect(Math.abs(lines.elevation!)).toBeLessThan(45);
  });

  it('reads how a ship of her world lies to her', () => {
    const session = atYard();
    const target = session.helmTarget('fleet/intrepid')!;
    expect(target.far).toBe(false);
    const lines = session.navLines('fleet/intrepid')!;
    expect(lines.inclination).toBeGreaterThan(1);
    expect(lines.inclination).toBeLessThan(90);
    // The line where the two planes cross runs through Earth.
    const { up, down } = lines.ink.nodes!;
    expect(norm(up.map((x, i) => x + down[i]) as Vec3)).toBeLessThan(1e-6);
    expect(lines.ink.circle!.length).toBeGreaterThan(30);
    expect(Math.abs(lines.height!)).toBeGreaterThan(1);
    expect(lines.ink.drop!.height).toBe(lines.height);
    // Left alone the two come nearer than they are now, later on.
    expect(lines.approach!.range).toBeLessThan(target.range);
    expect(lines.approach!.seconds).toBeGreaterThan(30);
    // The same reading is kept until she or the clock moves.
    expect(session.navLines('fleet/intrepid')).toBe(lines);
  });

  it('draws the course the helm would fly before it is taken', () => {
    const session = atYard();
    const { ship } = session;
    const quote = session.quotePassage('fleet/intrepid');
    if (!quote.ok) throw new Error(quote.reason);
    const { course } = session.helmInk('fleet/intrepid', undefined, quote)!.nav!;
    expect(course!.points.length).toBeGreaterThan(10);
    expect(course!.seconds).toBe(quote.seconds);
    // It starts where she is, about Earth.
    const g = ship.gravity;
    g.seek(ship.state.elapsed);
    const here = subtract(ship.state.position, g.position(3 * g.layout.indexOf('earth')));
    expect(norm(subtract(course!.points[0], here))).toBeLessThan(50);
    // Without a flight quoted there is no course to draw, and nothing was taken.
    expect(session.helmInk('fleet/intrepid')!.nav!.course).toBeUndefined();
    expect(session.snapshot().berth?.name).toBe('Meridian Yard');
  });

  it('keeps listing what is in reach while she is flown by hand', () => {
    const session = adrift();
    run(session, 2);
    const contacts = session.navContacts();
    // The yard she left is the nearest thing there is.
    expect(contacts[0]).toMatchObject({ to: 'station/earth/yard', near: true });
    expect(contacts[0].range).toBeLessThan(1);
    expect(contacts.some((c) => c.world === 'moon')).toBe(true);
    const ink = session.helmInk()!;
    expect(ink.path).toBeDefined();
    expect(ink.nav!.horizon).toBe(HELM_HORIZON_KM);
  });
});
