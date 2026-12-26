import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { LANDMARKS } from '../../data/galaxy-landmarks';
import { PORTRAITS } from '../../data/galaxy-portraits';
import { BEFORE_EARTH, LIGHT_PAST, pastAt } from '../../data/light-past';
import { UNIVERSE_PLACES, UNIVERSE_SOURCES, universePlaceById } from '../../data/universe-places';
import { LY_AU } from './constants';
import { AGE_GYR, LAST_SCATTERING_MPC, comovingMpc } from './cosmology';
import { formatBig, formatDistance, formatLightDuration } from './format';
import { galacticLonLat } from './galaxy';
import { FLOW_STEPS, readFlows, readGalaxies, readNear, readQuasars } from './universe-pack';

const load = (name: string) => {
  const file = readFileSync(new URL(`../../../public/universe/${name}`, import.meta.url));
  return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
};
/** How many points lie within `mpc` of a spot, and how far the closest is. */
const around = ({ count, positions }: { count: number; positions: Float32Array }, at: number[], mpc: number) => {
  let within = 0;
  let closest = Infinity;
  for (let i = 0; i < count; i++) {
    const d = Math.hypot(positions[i * 3] - at[0], positions[i * 3 + 1] - at[1], positions[i * 3 + 2] - at[2]);
    closest = Math.min(closest, d);
    if (d < mpc) within++;
  }
  return { within, closest };
};
const spot = (id: string) => {
  const place = universePlaceById(id)!;
  return galacticLonLat(place.l, place.b, place.mpc);
};

describe('The packed surveys', () => {
  const near = readNear(load('near.bin'));
  const far = readGalaxies(load('galaxies.bin'));

  it('hold as many galaxies and quasars as the map says', () => {
    expect(Math.round((near.count + far.count) / 1000)).toBe(44);
    expect(Math.round(readQuasars(load('quasars.bin')).count / 1000)).toBe(44);
  });

  it('have every named nearby galaxy where its name is put', () => {
    const named = UNIVERSE_PLACES.filter((place) => place.kind === 'galaxy');
    expect(named.length).toBeGreaterThan(15);
    for (const place of named) expect(around(near, spot(place.id), 1).closest, place.name).toBeLessThan(0.01);
  });

  it('crowd where the clusters are named, and thin out in the voids', () => {
    const typical = around(far, galacticLonLat(200, 60, 75), 8).within;
    for (const id of ['virgo', 'perseus', 'coma-cluster', 'centaurus']) {
      expect(around(far, spot(id), 8).within, id).toBeGreaterThan(typical * 3 + 40);
    }
  });

  it('keep quasars inside the sphere of the first light, at the distance of their redshift', () => {
    const { count, positions, redshifts } = readQuasars(load('quasars.bin'));
    for (let i = 0; i < count; i += 97) {
      const mpc = Math.hypot(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
      expect(mpc).toBeLessThan(LAST_SCATTERING_MPC);
      expect(mpc).toBeGreaterThanOrEqual(comovingMpc(redshifts[i] - 0.03) - 1);
      expect(mpc).toBeLessThanOrEqual(comovingMpc(redshifts[i] + 0.03) + 1);
    }
  });

  it('start the first drift line here, and never jump along one', () => {
    const { count, positions } = readFlows(load('flows.bin'));
    expect(count).toBeGreaterThan(500);
    expect(Math.hypot(positions[0], positions[1], positions[2])).toBeLessThan(1);
    for (let line = 0; line < count; line++) {
      for (let step = 1; step < FLOW_STEPS; step++) {
        const at = (line * FLOW_STEPS + step) * 3;
        const jump = Math.hypot(...[0, 1, 2].map((c) => positions[at + c] - positions[at + c - 3]));
        if (jump > 6) throw new Error(`Line ${line} jumps ${jump} Mpc at step ${step}`);
      }
    }
  });
});

describe('Places in the universe', () => {
  it('have names of their own, a source, and a view that takes them in', () => {
    const ids = [...LANDMARKS, ...UNIVERSE_PLACES].map((place) => place.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const place of UNIVERSE_PLACES) {
      expect(UNIVERSE_SOURCES[place.source], place.id).toBeTruthy();
      expect(place.mpc, place.id).toBeLessThanOrEqual(LAST_SCATTERING_MPC);
      expect(place.viewLy, place.id).toBeGreaterThan(0);
      if (place.z && place.z > 0.1) expect(place.mpc / comovingMpc(place.z), place.id).toBeCloseTo(1, 1);
    }
  });

  it('put each portrait on the galaxy it is of, so that one gives way to the other', () => {
    const near = readNear(load('near.bin'));
    expect(PORTRAITS.length).toBeGreaterThan(10);
    for (const { name, l, b, mpc, incl } of PORTRAITS) {
      expect(around(near, galacticLonLat(l, b, mpc), 1).closest, name).toBeLessThan(mpc * 0.01);
      expect(incl).toBeGreaterThanOrEqual(0);
      expect(incl).toBeLessThanOrEqual(90);
    }
  });
});

describe('Light from long ago', () => {
  it('has something true to say about every age, in order', () => {
    for (let i = 1; i < LIGHT_PAST.length; i++) expect(LIGHT_PAST[i].from).toBeGreaterThan(LIGHT_PAST[i - 1].from);
    expect(LIGHT_PAST.at(-1)!.from).toBeLessThan(AGE_GYR * 1e9);
    expect(pastAt(8)).toBeNull();
    expect(pastAt(2.5e6)).toBe('On Earth then: our ancestors chipping the first stone tools.');
    expect(pastAt(85e6)).toContain('dinosaurs');
    // There was no Earth to say it of.
    expect(pastAt(BEFORE_EARTH + 1)).not.toContain('Earth');
  });

  it('reads in words a person would use', () => {
    expect(formatBig(2_510_000)).toBe('2.51 million');
    expect(formatBig(45.3e9)).toBe('45.3 billion');
    expect(formatDistance(2_510_000 * LY_AU)).toBe('2.51 million ly');
    // Farther off in light years than its light has been travelling.
    expect(formatLightDuration(45.3e9 * LY_AU)).toMatch(/^13\.8 billion/);
  });
});
