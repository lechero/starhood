import { Group, PerspectiveCamera, Quaternion, Texture, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { J2000 } from '../../lib/astro/constants';
import { massOf } from '../../lib/uncharted/game';
import { magpie } from '../../lib/uncharted/ship';
import { launchShuttle, shuttleOffers } from '../../lib/uncharted/shuttle';
import { shuttleFlight } from '../../lib/uncharted/shuttle-flight';
import { lying, ok } from '../../lib/uncharted/test-kit';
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
  const trip = launched.shuttle!.active!;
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
    const craft = scene.root.getObjectByName('Wren')!;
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
      pods: craft.children.filter((m) => m.name.startsWith('Pod') && m.visible).length,
      cabin: craft.getObjectByName('Passenger cabin')!.visible,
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
  scene.update({ ...frame, game, status: session.snapshot(), focus: false, origin: new Vector3() });
  expect(scene.root.children).toHaveLength(0);
  scene.dispose();
});
