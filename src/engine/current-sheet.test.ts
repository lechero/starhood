import { Vector3 } from 'three';
import { afterAll, describe, expect, it } from 'vitest';

import { sol } from '../data/sol';
import { AU_KM, DEG, J2000, SUN_RADIUS_KM, TAU } from '../lib/astro/constants';
import { SystemLayout } from '../lib/astro/layout';
import { createCurrentSheet } from './current-sheet';

describe('Heliospheric current sheet', () => {
  const layout = new SystemLayout(sol);
  const omega = TAU / (layout.nodes[0].body.rotationHours! / 24);
  const sheet = createCurrentSheet(layout, omega);
  const { geometry, material } = sheet.mesh;

  afterAll(() => sheet.dispose());

  it('winds once every 5.86 AU at 400 km/s, even on the logarithmic map', () => {
    const { uv, position } = geometry.attributes;
    const stride = geometry.parameters.widthSegments + 1;
    const surface = SUN_RADIUS_KM / AU_KM;
    // Sample the zero meridian from the Sun outwards.
    const crossings: number[] = [];
    for (let i = position.count - stride; i > 0; i -= stride) {
      if (position.getZ(i) < 0 && position.getZ(i - stride) >= 0) {
        const fraction = -position.getZ(i) / (position.getZ(i - stride) - position.getZ(i));
        crossings.push(uv.getX(i) + fraction * (uv.getX(i - stride) - uv.getX(i)));
      }
    }
    expect(crossings[0] - surface).toBeCloseTo(5.86, 2);
    expect(crossings[1] - crossings[0]).toBeCloseTo(5.86, 2);
    layout.update(J2000, { distance: 1, size: 1 });
    sheet.update(0, 20, 1, 1);
    expect(material.uniforms.uBlend.value).toBe(1);
    for (const i of [0, Math.floor(position.count / 2), position.count - 1]) {
      expect(uv.getY(i)).toBeCloseTo(layout.display(uv.getX(i)), 6);
    }
  });

  it('tilts relative to the solar equator and rotates in either direction around the solar pole', () => {
    const pole = new Vector3(...layout.nodes[0].axis);
    const north = new Vector3(0, 0, 1);
    sheet.update(0, 0, 1, 1);
    expect(material.uniforms.uSlope.value).toBe(0);
    expect(north.applyQuaternion(sheet.mesh.quaternion).distanceTo(pole)).toBeLessThan(1e-10);
    const start = new Vector3(1, 0, 0).applyQuaternion(sheet.mesh.quaternion);
    for (const spin of [TAU / 4, -TAU / 4, TAU]) {
      sheet.update(spin, 20, 1, 1);
      const meridian = new Vector3(1, 0, 0).applyQuaternion(sheet.mesh.quaternion);
      expect(meridian.distanceTo(start.clone().applyAxisAngle(pole, spin))).toBeLessThan(1e-10);
      expect(Math.atan(material.uniforms.uSlope.value) / DEG).toBeCloseTo(20);
    }
  });
});
