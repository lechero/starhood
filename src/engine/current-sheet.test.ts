import { Vector3 } from 'three';
import { afterAll, describe, expect, it } from 'vitest';

import { sol } from '../data/sol';
import { DEG, J2000, TAU } from '../lib/astro/constants';
import { SystemLayout } from '../lib/astro/layout';
import { jdFromIso } from '../lib/astro/time';
import { createCurrentSheet } from './current-sheet';

describe('Heliospheric current sheet', () => {
  const layout = new SystemLayout(sol);
  const omega = TAU / (layout.nodes[0].body.rotationHours! / 24);
  const sheet = createCurrentSheet(layout, omega);
  const { geometry, material } = sheet.mesh;
  const profile: Float32Array = material.uniforms.uProfile.value.image.data;

  afterAll(() => sheet.dispose());

  it('keeps the same wind lag in true and logarithmic distances', () => {
    const { uv } = geometry.attributes;
    layout.update(J2000, { distance: 0, size: 0 });
    sheet.update(0, 20, 1, 1, false);
    const linear = profile.slice();
    layout.update(J2000, { distance: 1, size: 1 });
    sheet.update(0, 20, 1, 1, false);
    expect(profile).toEqual(linear);
    expect(material.uniforms.uBlend.value).toBe(1);
    for (const i of [0, Math.floor(uv.count / 2), uv.count - 1]) {
      expect(uv.getY(i)).toBeCloseTo(layout.display(uv.getX(i)), 6);
    }
  });

  it('tilts relative to the solar equator and rotates in either direction around the solar pole', () => {
    const pole = new Vector3(...layout.nodes[0].axis);
    const north = new Vector3(0, 0, 1);
    sheet.update(0, 0, 1, 1, false);
    expect(profile[1]).toBe(0);
    expect(north.applyQuaternion(sheet.mesh.quaternion).distanceTo(pole)).toBeLessThan(1e-10);
    const start = new Vector3(1, 0, 0).applyQuaternion(sheet.mesh.quaternion);
    for (const spin of [TAU / 4, -TAU / 4, TAU]) {
      sheet.update(spin, 20, 1, 1, false);
      const meridian = new Vector3(1, 0, 0).applyQuaternion(sheet.mesh.quaternion);
      expect(meridian.distanceTo(start.clone().applyAxisAngle(pole, spin))).toBeLessThan(1e-10);
      expect(Math.atan(profile[1]) / DEG).toBeCloseTo(20);
    }
  });

  it('replays the same folds after a date jump and preserves the manual override', () => {
    const seek = (date: string) => {
      layout.update(jdFromIso(date), { distance: 1, size: 0 });
      sheet.update(0, 33, 1, 1, true);
    };
    seek('2019-12-15T12:00Z');
    const minimum = profile.slice();
    seek('2024-05-15T12:00Z');
    expect(profile[1]).toBeGreaterThan(minimum[1]);
    expect(profile[400]).not.toBe(minimum[400]);
    seek('2019-12-15T12:00Z');
    expect(profile).toEqual(minimum);
    sheet.update(0, 33, 1, 1, false);
    expect(Math.atan(profile[1]) / DEG).toBeCloseTo(33);
  });
});
