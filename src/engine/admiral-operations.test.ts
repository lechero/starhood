import { expect, it } from 'vitest';
import { AU_KM } from '../lib/astro/constants';
import { gather, openIndustry } from '../lib/flight/ship-industry';
import type { Waypoint } from '../lib/flight/navigation';
import { legWatch, musterLine, resourceReport } from './admiral-operations';

it('reserves bunker room and excludes the craft already gathering ore', () => {
  const initial = openIndustry();
  const run = gather(initial, { craft: 'harvester', site: 'earth/0' }, 0);
  const report = resourceReport(run);
  expect(report.inbound).toBeGreaterThan(0);
  expect(report.aboard + report.inbound + report.free).toBe(report.capacity);
  expect(report.scouts).toBe(1);
  expect(report.harvesters).toBe(0);
  expect(report.arrivalFuel).toBeUndefined();
});

const fix = (au: number, elapsed: number): Waypoint => ({ position: [au * AU_KM, 0, 0], elapsed, velocity: [0, 0, 0] });
const leg = {
  arrival: 60,
  samples: [fix(18, 0), fix(5.2, 20), fix(2.2, 40), fix(1, 60)],
  targetPath: [fix(1, 60).position],
};

it('reads the peak still ahead independently of port protection, including between samples', () => {
  const safe = { name: 'Earth', muster: { police: 3 } };
  expect(legWatch(leg, 0, 18, safe)?.peak).toBe('deep');
  expect(legWatch(leg, 25, 5, safe)).toMatchObject({ peak: 'reaches', arrival: { threat: 0 } });
  expect(legWatch(leg, 34, 3, safe)?.peak).toBe('frontier');
  expect(legWatch(leg, 56, 1.1, safe)?.peak).toBe('core');
  expect(legWatch(leg, 60, 1, safe)).toBeUndefined();
});

it('keeps a contested or hostile arrival visible even on a quiet approach', () => {
  const contested = { pirate: 1, police: 2 };
  expect(legWatch(leg, 56, 1.1, { name: 'Port', muster: contested })).toMatchObject({
    peak: 'core',
    arrival: { threat: 2 },
  });
  expect(musterLine(contested)).toBe('1 raider · 2 police cutters');
  expect(musterLine({ hostile: 3 })).toBe('3 Jung warships');
  expect(musterLine({})).toBe('No patrols or raiders reported');
});
