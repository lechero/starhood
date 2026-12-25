import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { capitals, fleetRuns } from '../../engine/capitals';
import { profile } from '../../engine/fleet-orders';
import { rings } from '../../engine/ship-tactical';
import { vesselFor } from '../../engine/vessel-roster';
import type { Unit } from '../../engine/vessel-battle';
import { heatReach } from '../vessel/signature';
import { quietRange } from '../world/forces';
import {
  ENGINES,
  hostileThrust,
  hullDrives,
  passiveRange,
  PD_RANGE,
  PULSE_RANGE,
  QUIET_RANGE,
  silentRange,
  silentRanges,
  weaponReach,
} from './ranges';
import { signatureRange, type Signal } from './sensors';
import { BATTERIES, equipment, HULLS, type Hull } from './shipyard';

const source = fileURLToPath(new URL('../../', import.meta.url));
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return files(path);
    return /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.test.ts') ? [path] : [];
  });

// A name that says how far something sees or shoots, set to a figure of a
// thousand or more: `const weaponRange = { Missiles: 16000`, `range: 48000`.
const figure =
  /\b(\w*(?:range|reach|quiet|infrared|heard)\w*)\b(?:\s*:\s*[^=;{]*?)?\s*[:=]\s*(?:\{[^}]*?\b)?(\d[\d_]{3,})\b/gi;
// What still keeps a figure of its own, and why.
const outside: Record<string, string[]> = {
  // Battles are in metres until they are fought at the scale of the orbits.
  'engine/vessel-battle.ts': ['weaponRange', 'fighterRange', 'defenseRange'],
  'engine/battle-tracks.ts': ['infraredReach', 'radarReach'],
  // Widths of a chart.
  'engine/map-scale.ts': ['MIN_RANGE', 'FLEET_RANGE'],
  'engine/scope.ts': ['defaultRange'],
  // How far a jump drive carries a ship, and how soon a threat could arrive in seconds.
  'lib/flight/aurora/grid.ts': ['range'],
  'lib/vessel/threat.ts': ['reachLimits'],
};

describe('one table for every range', () => {
  it('leaves no other file a sensor or weapon range of its own', () => {
    const found: Record<string, string[]> = {};
    for (const path of files(source)) {
      const name = relative(source, path);
      if (name === 'lib/flight/ranges.ts') continue;
      const words = new Set([...readFileSync(path, 'utf8').matchAll(figure)].map(([, word]) => word));
      if (words.size) found[name] = [...words];
    }
    expect(found).toEqual(outside);
  });

  it('draws the rings of the charts from it', () => {
    expect(Object.fromEntries(rings.map((ring) => [ring.short, ring.km]))).toEqual({
      Pulse: PULSE_RANGE,
      Missiles: weaponReach.missile,
      Passive: QUIET_RANGE,
      Railguns: weaponReach.mac,
      PD: PD_RANGE,
    });
    for (const key of ['mac', 'torpedo', 'drone'] as const) expect(BATTERIES[key].range).toBe(weaponReach[key]);
  });

  it('gives a round the life to cross its own reach', () => {
    for (const key of ['mac', 'torpedo', 'drone', 'missile'] as const)
      expect(ENGINES[key].speed * ENGINES[key].life).toBeGreaterThan(weaponReach[key]);
  });
});

describe('one hull, one signature', () => {
  const signal = (over: Partial<Signal>): Signal => ({ id: 1, position: [0, 0, 0], burn: 0, pulse: null, ...over });

  it('shows a ship as far on /vessel as in the flight sensors', () => {
    const vigil = { metres: 720, heat: 0, posture: 'link' as const, thrust: hullDrives.vigil.g };
    expect(heatReach(vigil)).toBe(signatureRange(signal({})));
    expect(heatReach({ ...vigil, heat: 1 })).toBe(signatureRange(signal({ burn: hullDrives.vigil.g })));
    const quiet = silentRange(vigil.metres);
    expect(heatReach({ ...vigil, posture: 'silent' })).toBe(signatureRange(signal({ quiet })));
    expect(passiveRange(0)).toBe(QUIET_RANGE);
  });

  it('hides each class as well in Living Sol as in the shipyard', () => {
    for (const hull of Object.keys(HULLS) as Hull[]) {
      expect(quietRange(hull)).toBe(silentRanges[hull]);
      expect(equipment({ hull, battery: HULLS[hull].mounts[0], module: 'Magazine' }).quiet).toBe(silentRanges[hull]);
    }
  });
});

describe('one hull, one drive', () => {
  it('flies every page on the same thrust', () => {
    for (const ship of capitals) {
      const { drive } = vesselFor(ship);
      if (drive) expect(drive).toBe(hullDrives[ship.hull as keyof typeof hullDrives]);
    }
    // A sister on a run between two worlds has the engines of her class.
    for (const ship of fleetRuns) expect(ship.run.drive).toBe(hullDrives[ship.hull as keyof typeof hullDrives].g);
    // Battles set a frigate's thrust for themselves. It has to be this one.
    const frigate = { kind: 'Ship', model: 'vigil' } as Unit;
    expect(profile(frigate).g).toBe(hullDrives.vigil.g);
    expect(profile(frigate).g).toBe(hullDrives.wayfarer.g);
  });

  it('knows the thrust of every hostile hull', () => {
    const hostile = capitals.filter((ship) => ship.faction === 'Jung');
    expect(hostile.length).toBeGreaterThan(0);
    for (const ship of hostile) expect(hostileThrust).toHaveProperty(ship.hull);
  });
});
