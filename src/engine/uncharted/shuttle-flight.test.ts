import { Group, PerspectiveCamera, Quaternion, Texture, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { J2000 } from '../../lib/astro/constants';
import { merchantArms } from '../../lib/flight/ship-docking';
import { massOf, tick } from '../../lib/uncharted/game';
import { magpie } from '../../lib/uncharted/ship';
import { launchShuttle, liftOffers, shuttleOffers } from '../../lib/uncharted/shuttle';
import { dropOf, shuttleFlight } from '../../lib/uncharted/shuttle-flight';
import { bookRun } from '../../lib/uncharted/shuttle-plan';
import { facts, lying, ok } from '../../lib/uncharted/test-kit';
import { armContacts } from '../docking';
import { ShipSession } from '../ship-session';
import { crossing, makeShuttleFlight } from './shuttle-flight';

it('flies around the world, lands precisely at both ends and leaves the fixes unchanged', () => {
  const centre = new Vector3(1000, -2000, 100);
  const a = { position: centre.clone().add(new Vector3(7000000, 0, 0)), quaternion: new Quaternion() };
  const b = { position: centre.clone().add(new Vector3(-6000000, 3600000, 0)), quaternion: new Quaternion() };
  const start = a.position.clone();
  const end = b.position.clone();
  expect(crossing(a, b, centre, 0).position).toEqual(start);
  for (let i = 0; i <= 100; i++) {
    const fix = crossing(a, b, centre, i / 100);
    expect(fix.position.distanceTo(centre)).toBeGreaterThan(6900000);
  }
  expect(crossing(a, b, centre, 1).position).toEqual(end);
  expect(a.position).toEqual(start);
  expect(b.position).toEqual(end);
});

it.each(['Fare', 'Freight'] as const)('rebuilds the %s run from the voyage clock, including a seek back to pickup', (kind) => {
  const game = lying();
  const run = shuttleOffers(game).find((offer) => offer.kind === kind)!;
  const launched = ok(launchShuttle(game, run.id, 0));
  const trip = launched.shuttle!.runs[0];
  const session = new ShipSession(() => {}, J2000, 1000, {
    name: magpie.name, navy: false, mass: () => massOf(game), fuel: magpie.tankKg,
  });
  const scene = makeShuttleFlight(new Texture(), 0);
  scene.root.scale.setScalar(236 / (360 * 140));
  const camera = new PerspectiveCamera(38, 390 / 844, .01, 100);
  const frame = {
    game: launched, ship: new Group(), station: new Group(), camera,
    input: { azimuth: 0, polar: 1 }, width: 390, height: 844, focal: 422 * camera.projectionMatrix.elements[5], dt: 0,
  };
  const at = (progress: number, focus = true) => {
    session.ship.clock.elapsed = trip.since + progress * run.seconds;
    session.ship.sync();
    const status = session.snapshot();
    scene.update({ ...frame, status, focus, origin: new Vector3() });
    expect(scene.root.visible).toBe(true);
    const craft = scene.root.getObjectByName('Shuttle')!;
    const { phase } = shuttleFlight(trip, status.state.elapsed);
    if (focus) {
      camera.updateMatrixWorld();
      // On a passenger stop the camera tracks the boarding door and walkway.
      const boarding = kind === 'Fare' && (phase === 'pickup' || phase === 'delivery');
      const points = boarding ? [new Vector3(-6.15, -1.8, 0), new Vector3(-6.15, -10, 0)] : [new Vector3()];
      for (const point of points) {
        const view = craft.localToWorld(point).project(camera);
        expect(Math.max(Math.abs(view.x), Math.abs(view.y), Math.abs(view.z))).toBeLessThan(1);
      }
    }
    return {
      position: craft.position.clone(), phase,
      pods: craft.getObjectByName('Wren')!.children.filter((m) => m.name.startsWith('Pod') && m.visible).length,
      cabin: craft.getObjectByName('Lark')!.visible,
    };
  };
  const start = at(0);
  expect(start).toMatchObject({ phase: 'launch', pods: 0, cabin: kind === 'Fare' });
  expect(at(.19).phase).toBe('approach');
  const pickup = at(.34);
  expect(pickup.phase).toBe('pickup');
  expect(at(.51)).toMatchObject({ phase: 'loaded', pods: run.cargo?.pods ?? 0 });
  expect(at(.71).phase).toBe('delivery');
  expect(at(.8, false).phase).toBe('return');
  expect(scene.zoom(1.2)).toBe(false);
  expect(at(.34)).toEqual(pickup);
  expect(scene.zoom(1.2)).toBe(true);
  expect(at(1)).toMatchObject({ position: start.position, phase: 'recovery', pods: 0 });
  // The station end of the run hangs under the selected rail, even when
  // replaying an inbound delivery to the far side of the lower mast.
  const docked = shuttleFlight(trip, trip.since).inbound ? .71 : .34;
  for (const arm of merchantArms) {
    expect(session.reserveDock(session.berth!, arm)).toBe(true);
    const pad = at(docked, false).position.sub(new Vector3(...armContacts[arm]));
    expect(pad.toArray()).toEqual([42 + 32 * trip.cradle, -51, -65]);
  }
  scene.update({ ...frame, game, status: session.snapshot(), focus: false, origin: new Vector3() });
  expect(scene.root.children).toHaveLength(0);
  scene.dispose();
});

it('flies between two ships, two stations and a docked ship, wherever the client lies', () => {
  const kinds = new Set<string>();
  for (let seed = 1; kinds.size < 3 && seed < 40; seed++) {
    const game = lying('highport', seed);
    for (const run of liftOffers(game)) {
      const lift = run.lift!;
      const kind = [lift.from.at, lift.to.at].map((key) => key.split('/')[0]).sort().join(' and ');
      if (kinds.has(kind) || run.cradle < 0) continue;
      kinds.add(kind);
      const launched = ok(launchShuttle(game, run.id, 0));
      const trip = launched.shuttle!.runs[0];
      const session = new ShipSession(() => {}, J2000, 1000, { name: magpie.name, navy: false, mass: () => massOf(game), fuel: magpie.tankKg });
      const scene = makeShuttleFlight(new Texture(), 0);
      scene.root.scale.setScalar(236 / (360 * 140));
      const camera = new PerspectiveCamera(38, 1, .01, 100);
      const at = (progress: number) => {
        session.ship.clock.elapsed = trip.since + progress * (trip.until - trip.since);
        session.ship.sync();
        scene.update({
          // From afar: a close-up would paint the names of the stations, and a test has no canvas.
          game: launched, ship: new Group(), station: new Group(), camera, focus: false, origin: new Vector3(),
          input: { azimuth: 0, polar: 1 }, width: 600, height: 600, focal: 300 * camera.projectionMatrix.elements[5], dt: 0, status: session.snapshot(),
        });
        expect(scene.root.visible, run.route).toBe(true);
        return scene.root.getObjectByName('Shuttle')!.position.clone();
      };
      // The two stops are different places, and neither of them is home.
      const [home, pickup, delivery] = [at(0), at(.34), at(.71)];
      expect(pickup.distanceTo(delivery), run.route).toBeGreaterThan(1000);
      expect(Math.min(home.distanceTo(pickup), home.distanceTo(delivery)), run.route).toBeGreaterThan(20);
      scene.dispose();
    }
  }
  expect([...kinds].sort()).toEqual(['fleet and fleet', 'fleet and station', 'station and station']);
});

it('goes from one load to the next at the same landing stage, without a jump and without the way home', () => {
  let pair: { game: ReturnType<typeof lying>; runs: ReturnType<typeof liftOffers> } | undefined;
  for (let seed = 1; !pair && seed < 40; seed++) {
    const game = lying('highport', seed), lifts = liftOffers(game);
    const runs = lifts.flatMap((a) => lifts.filter((b) => a.slot !== b.slot && a.lift!.to.at === b.lift!.from.at && a.lift!.from.at !== b.lift!.to.at).map((b) => [a, b]))[0];
    if (runs) pair = { game, runs };
  }
  const { game, runs: [first, second] } = pair!;
  let now = ok(bookRun(ok(bookRun(game, first.id)), second.id));
  const whole = now.shuttle!.runs[0];
  const session = new ShipSession(() => {}, J2000, 1000, { name: magpie.name, navy: false, mass: () => massOf(game), fuel: magpie.tankKg });
  const scene = makeShuttleFlight(new Texture(), 0);
  const camera = new PerspectiveCamera(38, 1, .01, 100);
  const at = (second: number, game = (now = tick(now, facts(second, 'earth', 'parked')))) => {
    session.ship.clock.elapsed = second;
    session.ship.sync();
    const trip = game.shuttle!.runs[0];
    scene.update({ game, ship: new Group(), station: new Group(), camera, focus: false, origin: new Vector3(),
      input: { azimuth: 0, polar: 1 }, width: 600, height: 600, focal: 300 * camera.projectionMatrix.elements[5], dt: 0, status: session.snapshot() });
    expect(scene.root.children).toHaveLength(1);
    return { route: trip.route, phase: shuttleFlight(trip, second).phase, position: scene.root.getObjectByName('Shuttle')!.position.clone() };
  };
  const swap = dropOf(whole);
  expect(at(swap - 2)).toMatchObject({ route: first.route, phase: 'delivery' });
  // The same second, with the next run taken and without it: the boat lies at the same stage.
  const unlinked = now;
  const after = at(swap + 1), before = at(swap + 1, unlinked);
  expect(after).toMatchObject({ route: second.route, phase: 'pickup' });
  expect(before).toMatchObject({ route: first.route, phase: 'return' });
  expect(before.position.distanceTo(after.position)).toBeLessThan(1);
  const { until } = now.shuttle!.runs[0];
  expect(at(until - 30).phase).toBe('recovery');
  expect(until - whole.since).toBeLessThan(0.8 * (whole.until - whole.since + second.seconds));
  scene.dispose();
});

it('switches the camera between two live craft and retires only the returning Wren', () => {
  const game = lying();
  game.crew.push({ id: 'pavo-lindahl', name: 'Pavo Lindahl', station: 'pilot', skill: 2, wage: 9, work: 0 });
  game.craft = ['Wren One', 'Wren Two'].map((name) => ({ kind: 'wren', name }));
  const [fare, freight] = shuttleOffers(game);
  const first = ok(launchShuttle(game, fare.id, 0));
  const both = ok(launchShuttle(first, freight.id, 0));
  const session = new ShipSession(() => {}, J2000, 1000, {
    name: magpie.name, navy: false, mass: () => massOf(game), fuel: magpie.tankKg,
  });
  const scene = makeShuttleFlight(new Texture(), 0);
  scene.root.scale.setScalar(236 / (360 * 140));
  const camera = new PerspectiveCamera(38, 390 / 844, .01, 100);
  const frame = {
    ship: new Group(), station: new Group(), camera, focus: true, origin: new Vector3(),
    input: { azimuth: 0, polar: 1 }, width: 390, height: 844, focal: 422 * camera.projectionMatrix.elements[5], dt: 0,
  };
  const follow = (cradle: number, elapsed: number) => {
    session.ship.clock.elapsed = elapsed;
    session.ship.sync();
    scene.update({ ...frame, game: tick(both, facts(elapsed, 'earth')), cradle, status: session.snapshot() });
    camera.updateMatrixWorld();
    const craft = scene.root.getObjectByName('Shuttle ' + (cradle + 1))!.getObjectByName('Shuttle')!;
    const point = craft.localToWorld(new Vector3()).project(camera);
    expect(Math.abs(point.x)).toBeLessThan(.01);
    expect(Math.abs(point.y)).toBeLessThan(1);
    return camera.position.clone();
  };
  const start = follow(0, 120);
  expect(follow(1, 120)).not.toEqual(start);
  expect(follow(0, 120)).toEqual(start);
  expect(scene.root.children).toHaveLength(2);
  follow(1, both.shuttle!.runs[0].until);
  expect(scene.root.children.map((c) => c.name)).toEqual(['Shuttle 2']);
  scene.dispose();
  expect(scene.root.children).toHaveLength(0);
});
