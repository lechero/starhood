import { expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { sol } from '../data/sol';
import { J2000 } from '../lib/astro/constants';
import { FlightSimulation } from '../lib/flight/simulation';
import { Navigation } from './guidance';
import { OrbitalPorts } from './ship-ports';
import { bearing, bearingDial, navigationContacts } from './ship-navigation';
import { shipOrbit } from './ship-transit';
import { SHIP_MAX, zoomCamera } from './ship-solar';

it('projects Navigation bearings through the free camera, including below the ecliptic', () => {
  expect([Math.PI / 2, 0, -Math.PI / 2, Math.PI].map(bearing)).toEqual(['000°', '090°', '180°', '270°']);
  for (const polar of [0, 0.83, Math.PI / 2, 2.4]) {
    for (const azimuth of [0, 0.41, -2, 7]) {
      const dial = bearingDial(950, 620, azimuth, polar);
      const q = shipOrbit(azimuth, polar, new Quaternion()).invert();
      for (const yaw of [-1, 0, 1, 2, 3]) {
        const v = new Vector3(Math.cos(yaw), Math.sin(yaw), 0).applyQuaternion(q);
        const point = dial.point(yaw, 1);
        expect(point.x).toBeCloseTo(v.x, 8);
        expect(point.y).toBeCloseTo(-v.y, 8);
      }
    }
  }
});

it('keeps unsolved transfers off the dial hit list and preserves the direct overhead zoom', () => {
  const ship = new FlightSimulation(sol, 'earth', J2000);
  const s = new OrbitalPorts(J2000).snapshot(new Navigation(ship, () => {}, false).snapshot());
  const contacts = navigationContacts(s);
  expect(contacts.filter((c) => c.selectable)).toHaveLength(8);
  expect(contacts[0].id).toBe('earth');
  expect(contacts[0].range).toBeCloseTo(ship.launchRadius);
  expect(
    navigationContacts({ ...s, planning: true, options: { moon: { error: 'No fuel' } } }).some((c) => c.selectable),
  ).toBe(false);
  expect(zoomCamera('ship', SHIP_MAX * 1.1, undefined, 0.8)).toBe('navigation');
  expect(zoomCamera('ship', SHIP_MAX * 1.1, undefined, 0)).toBe('tactical');
  expect(zoomCamera('navigation', SHIP_MAX * 1.1)).toBe('tactical');
  expect(zoomCamera('navigation', 0.55)).toBe('ship');
});
