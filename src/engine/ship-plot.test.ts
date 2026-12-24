import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { J2000 } from '../lib/astro/constants';
import { passagesInReach } from '../lib/flight/reach';
import { routePlayhead } from '../lib/flight/playback';
import { solve, type Ask } from '../lib/flight/solve';
import { fleetFor } from './capitals';
import { hullInSight, stationInSight } from './ship-company';
import { localFrame } from './ship-local';
import { ShipSession } from './ship-session';
import { bodyTrack, flightLegs } from './ship-tracks';

// The planner's workers, answered here on the test's own thread. A passage
// is quick to plan and a transfer to another world is not, so the transfers
// are left unanswered unless a test asks for one.
class Planner {
  static all: Planner[] = [];
  ask?: Ask;
  onmessage!: (event: { data: ReturnType<typeof solve> }) => void;
  onerror!: () => void;
  constructor() {
    Planner.all.push(this);
  }
  postMessage(ask: Ask) {
    this.ask = ask;
  }
  terminate() {
    this.ask = undefined;
  }
  // Answer what is asked until no worker holds a question of this kind.
  static answer(kind: 'passages' | 'all' = 'passages') {
    for (let guard = 0; guard < 200; guard++) {
      const worker = Planner.all.find((w) => w.ask && (kind === 'all' || 'passage' in w.ask));
      if (!worker) return;
      const ask = worker.ask!;
      worker.ask = undefined;
      worker.onmessage({ data: solve(ask) });
    }
    throw new Error('The planner never went quiet');
  }
}
// Four cores leave two workers. Past the plotted flight one fills in the
// transfers and the other the passages.
beforeEach(() => {
  Planner.all = [];
  vi.stubGlobal('navigator', { hardwareConcurrency: 4 });
  vi.stubGlobal('Worker', Planner);
});
afterEach(() => vi.unstubAllGlobals());

function fly(session: ShipSession, until: number) {
  for (let frame = 0; frame < 20_000 && session.ship.clock.elapsed < until; frame++) session.advance(1 / 30);
}
// A session holding its orbit at the yard, with no transfer being planned.
// The real solver takes a tenth of a second a flight and there are two dozen
// round Earth, so a test that does not check the whole list names the few
// ships and stations it flies to, and the planner is asked for those alone.
function atYard(...only: string[]) {
  const session = new ShipSession(() => {}, J2000);
  session.nav.discard();
  const all = session.nav.offers!;
  if (only.length) session.nav.offers = () => all().filter((offer) => only.includes(offer.to));
  return session;
}

it('plots a ship beside the transfers, previews the flight and executes it', () => {
  const session = atYard();
  const { nav, ship } = session;
  expect(session.plotPassage('fleet/intrepid')).toBe(true);
  expect(nav.planning).toBe(true);
  expect(nav.passage).toBe('fleet/intrepid');
  // A passage never leaves the world, so that world is its target.
  expect(nav.target).toBe('earth');
  expect(ship.clock.paused).toBe(true);
  const asked = session.snapshot();
  expect(asked.plot).toEqual({ to: 'fleet/intrepid', name: 'Intrepid', legs: [], leg: 0 });
  expect(asked.course).toBeNull();
  // The plotted flight is the first thing a worker is given.
  const first = Planner.all.find((worker) => worker.ask);
  expect(first?.ask).toMatchObject({ passage: { to: 'fleet/intrepid', name: 'Intrepid' } });

  Planner.answer();
  const plotted = session.snapshot();
  const legs = plotted.plot!.legs;
  expect(legs.length).toBeGreaterThan(0);
  expect(plotted.course).toBe(legs[0]);
  expect(nav.holds(legs.at(-1)!)).toBe(true);
  expect(plotted.error).toBe('');
  // She has not moved: the berth is the yard and the clock is held.
  expect(plotted.berth?.name).toBe('Meridian Yard');
  expect(plotted.local?.port.name).toBe('Meridian Yard');
  expect(plotted.meeting?.name).toBe('Intrepid');

  // Every ship and station round Earth is listed with a flight, but the yard she is at.
  const reach = passagesInReach(plotted.offers, plotted.flights);
  expect(reach.pending).toEqual([]);
  expect(reach.blocked).toEqual([]);
  const names = reach.reachable.map((row) => row.offer.name);
  expect(names).toEqual(expect.arrayContaining(['Meridian 01', 'Meridian 08', 'Kepler Array', 'Helix Haven', 'Vigil']));
  expect(names).not.toContain('Meridian Yard');
  expect(reach.reachable.filter((row) => row.offer.kind === 'ship')).toHaveLength(fleetFor('earth').length);
  expect(reach.reachable.map((row) => row.arrival)).toEqual(reach.reachable.map((row) => row.arrival).sort((a, b) => a - b));
  const row = reach.reachable.find((item) => item.offer.to === 'fleet/intrepid')!;
  expect(row.legs).toBe(legs);
  expect(row.fuelUsed).toBeGreaterThan(0);

  // The preview runs through every leg and ends astern of her.
  const last = legs.at(-1)!;
  session.seek(1);
  const there = session.snapshot();
  expect(there.preview).toBe('arrived');
  expect(there.state.elapsed).toBeCloseTo(last.arrival, 6);
  expect(there.plot!.leg).toBe(legs.length - 1);
  expect(there.local).toBeNull();
  expect(there.meeting!.range).toBeLessThan(1e-3);
  expect(routePlayhead(legs, there.state.elapsed)).toBe(1);
  session.seek(0.5);
  const mid = session.snapshot();
  expect(mid.state.elapsed).toBeGreaterThan(legs[0].samples[0].elapsed);
  expect(mid.state.elapsed).toBeLessThan(last.arrival);
  expect(routePlayhead(legs, mid.state.elapsed)).toBeCloseTo(0.5, 6);
  // Played, it crosses from one leg to the next and stops at the end.
  session.seek(0);
  nav.togglePreview();
  for (let frame = 0; frame < 40_000 && nav.previewPlaying; frame++) session.advance(1 / 30);
  expect(nav.previewPlaying).toBe(false);
  expect(session.snapshot().state.elapsed).toBeCloseTo(last.arrival, 6);
  expect(ship.clock.elapsed).toBe(0);

  // Executed, the same legs are flown and the plot is gone.
  nav.scrub(0);
  expect(nav.execute()).toBe(true);
  expect(nav.planning).toBe(false);
  expect(ship.route.map((leg) => leg.course)).toEqual(legs);
  expect(ship.clock.paused).toBe(false);
  expect(session.snapshot().plot).toBeNull();
  fly(session, last.arrival + 1);
  expect(session.snapshot().passage).toMatchObject({ name: 'Intrepid', state: 'keeping' });
  // This test alone solves every flight round Earth: 4 s on an idle machine.
}, 60_000);

it('plots back to the yard and berths her there again', () => {
  const session = atYard('station/earth/yard', 'fleet/vigil');
  const out = session.flyTo('fleet/vigil');
  if (!out.ok) throw new Error(out.reason);
  fly(session, out.legs.at(-1)!.arrival + 60);
  expect(session.snapshot().berth).toBeUndefined();

  expect(session.plotPassage('station/earth/yard')).toBe(true);
  Planner.answer();
  const plotted = session.snapshot();
  // In company she lists the yard, and not the ship she is with.
  const reach = passagesInReach(plotted.offers, plotted.flights);
  expect(reach.reachable.map((row) => row.offer.name)).toContain('Meridian Yard');
  expect(plotted.offers.map((offer) => offer.to)).not.toContain('fleet/vigil');
  const legs = plotted.plot!.legs;
  expect(legs.length).toBeGreaterThan(0);
  expect(session.nav.execute()).toBe(true);
  fly(session, legs.at(-1)!.arrival + 600);
  const home = session.snapshot();
  expect(session.ship.phase).toBe('parked');
  expect(home.passage).toBeUndefined();
  expect(home.keeping).toBeNull();
  expect(home.berth?.name).toBe('Meridian Yard');
  expect(home.local?.port.name).toBe('Meridian Yard');
  expect(home.local?.range).toBe(0);
  // From there a transfer leaves the yard as it did at the start.
  expect(home.departure?.port.name).toBe('Meridian Yard');
  expect(session.quotePassage('station/earth/yard')).toMatchObject({ ok: false, reason: 'Aurora is at Meridian Yard' });
});

it('stands off a named station and docks at a numbered one', () => {
  const session = atYard('station/earth/9', 'station/earth/2');
  expect(session.plotPassage('station/earth/9')).toBe(true);
  Planner.answer();
  const legs = session.snapshot().plot!.legs;
  expect(session.snapshot().plot!.name).toBe('Kepler Array');
  expect(session.nav.execute()).toBe(true);
  fly(session, legs.at(-1)!.arrival + 1);
  const off = session.snapshot();
  expect(off.passage).toMatchObject({ to: 'station/earth/9', name: 'Kepler Array', state: 'keeping' });
  expect(off.passage!.range).toBeCloseTo(3, 1);
  expect(off.berth).toBeUndefined();
  // An hour on she is still there.
  fly(session, legs.at(-1)!.arrival + 3600);
  expect(session.snapshot().passage!.range).toBeCloseTo(3, 1);

  expect(session.plotPassage('station/earth/2')).toBe(true);
  Planner.answer();
  const back = session.snapshot().plot!.legs;
  expect(session.snapshot().destination?.port.name).toBe('Meridian 03');
  expect(session.nav.execute()).toBe(true);
  fly(session, back.at(-1)!.arrival + 1);
  expect(session.ship.phase).toBe('arrived');
  expect(session.snapshot().berth?.name).toBe('Meridian 03');
});

it('plots again at another drive setting, and goes back to a world', () => {
  const session = atYard('fleet/wayfarer', 'fleet/vigil');
  const { nav } = session;
  session.plotPassage('fleet/wayfarer');
  Planner.answer();
  const full = session.snapshot().plot!.legs;
  expect(full[0].drive).toBe(1);
  session.plotPassage('fleet/wayfarer', 2);
  expect(session.snapshot().plot!.legs).toEqual([]);
  expect(session.snapshot().drive).toBe(2);
  Planner.answer();
  const harder = session.snapshot().plot!.legs;
  expect(harder[0].drive).toBe(2);
  // A harder burn gets her there sooner.
  expect(harder.at(-1)!.arrival).toBeLessThan(full.at(-1)!.arrival);
  // Another ship is taken from the same pass, without asking again.
  const asks = Planner.all.length;
  session.plotPassage('fleet/vigil');
  expect(session.snapshot().plot!.legs.length).toBeGreaterThan(0);
  expect(Planner.all).toHaveLength(asks);
  // A world replaces the passage, and nothing of it is left.
  nav.plan('moon', 2);
  expect(nav.passage).toBe('');
  expect(nav.target).toBe('moon');
  expect(session.snapshot().plot).toBeNull();
  nav.discard();
  expect(session.snapshot().offers).toEqual([]);
});

it('refuses a plot she cannot fly and says why', () => {
  const session = atYard();
  session.plotPassage('fleet/nobody');
  expect(session.snapshot().error).toBe('Nothing there to fly to.');
  expect(session.snapshot().course).toBeNull();
  expect(session.nav.execute()).toBe(false);
  session.nav.discard();
  // Under way nothing round the world is offered.
  const out = session.flyTo('fleet/intrepid');
  if (!out.ok) throw new Error(out.reason);
  session.advance(1 / 30);
  expect(session.plotPassage('fleet/vigil')).toBe(false);
  expect(session.passageOffers()).toEqual([]);
});

it('charts every leg of a plotted passage and names where each one ends', () => {
  const session = atYard('fleet/vigil', 'station/earth/9', 'station/earth/2');
  session.plotPassage('fleet/vigil');
  Planner.answer();
  const plotted = session.snapshot();
  const legs = plotted.plot!.legs;
  // From the yard she goes round Earth once before she meets Vigil.
  expect(legs.length).toBeGreaterThan(1);
  expect(flightLegs(plotted)).toBe(legs);
  const track = bodyTrack(plotted, 'earth');
  expect(track.past).toHaveLength(1);
  // The track to fly starts at her fix and runs through every sample of every leg but the one she is on.
  expect(track.future).toHaveLength(legs.reduce((sum, leg) => sum + leg.samples.length, 0));
  const frame = localFrame(plotted, 800, 540, 1, 0.3, 'earth');
  expect(frame.stops.map((stop) => stop.name)).toEqual([...legs.slice(1).map(() => 'Turn'), 'Meet Vigil']);
  // Past the first turn only what is left is marked, and the track behind her is flown.
  session.seek(0.999);
  const late = session.snapshot();
  expect(flightLegs(late)).toBe(legs);
  expect(localFrame(late, 800, 540, 1, 0.3, 'earth').stops.map((stop) => stop.name)).toEqual(['Meet Vigil']);
  expect(bodyTrack(late, 'earth').past.length).toBeGreaterThan(legs[0].samples.length);
  // A station she will stand off is named as one, and a berth is a dock fix.
  session.plotPassage('station/earth/9');
  expect(localFrame(session.snapshot(), 800, 540, 1, 0.3, 'earth').stops.at(-1)!.name).toBe('Off Kepler Array');
  session.plotPassage('station/earth/2');
  expect(localFrame(session.snapshot(), 800, 540, 1, 0.3, 'earth').stops.at(-1)!.name).toBe('Dock fix');
  // A flight under way is charted whole as well.
  session.plotPassage('fleet/vigil');
  expect(session.nav.execute()).toBe(true);
  session.advance(1 / 30);
  const flying = session.snapshot();
  expect(flying.plot).toBeNull();
  expect(flightLegs(flying)).toEqual(legs);
  expect(localFrame(flying, 800, 540, 1, 0.3, 'earth').stops.map((stop) => stop.name)).toEqual([
    ...legs.slice(1).map(() => 'Turn'),
    'Meet Vigil',
  ]);
});

it('has the ship she meets and the station she stands off in sight at the end', () => {
  const session = atYard('fleet/vigil', 'station/earth/9', 'station/earth/2');
  const berthed = session.snapshot();
  // At her own berth the yard is drawn as her berth, and no ship is near.
  expect(stationInSight(berthed)).toBeNull();
  expect(hullInSight(berthed)).toBeUndefined();

  session.plotPassage('fleet/vigil');
  Planner.answer();
  session.seek(1);
  const met = session.snapshot();
  const hull = hullInSight(met)!;
  expect(hull.ship.name).toBe('Vigil');
  expect(hull.range).toBeCloseTo(5, 1);
  // She lies astern, so Vigil is ahead on the way they both go.
  const ahead = hull.offset.reduce((sum, x, i) => sum + x * hull.tangent[i], 0);
  expect(ahead / (hull.range * Math.hypot(...hull.tangent))).toBeGreaterThan(0.99);
  expect(stationInSight(met)).toBeNull();

  session.plotPassage('station/earth/9');
  session.seek(1);
  const off = session.snapshot();
  expect(off.local).toBeNull();
  const station = stationInSight(off)!;
  expect(station.port.name).toBe('Kepler Array');
  expect(station.range).toBeCloseTo(3, 1);
  const along = station.offset.reduce((sum, x, i) => sum + x * station.tangent[i], 0);
  expect(along / (station.range * Math.hypot(...station.tangent))).toBeGreaterThan(0.99);
  // The station goes round the world it faces.
  const dot = station.tangent.reduce((sum, x, i) => sum + x * station.towardBody[i], 0);
  expect(Math.abs(dot) / (Math.hypot(...station.tangent) * Math.hypot(...station.towardBody))).toBeLessThan(1e-9);
  // A numbered berth she docks at is her berth, and is not found a second time.
  session.plotPassage('station/earth/2');
  session.seek(1);
  expect(session.snapshot().local?.port.name).toBe('Meridian 03');
  expect(stationInSight(session.snapshot())).toBeNull();
});
