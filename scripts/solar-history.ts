/**
 * Generate the offline current sheet data from two local public archive files.
 * See docs/solar-history.md for sources, assumptions and refresh instructions.
 */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { AU_KM, SECONDS_PER_DAY, SUN_RADIUS_KM } from '../src/lib/astro/constants';
import { jdFromUnixMs } from '../src/lib/astro/time';

const [tiltFile, windFile] = process.argv.slice(2);
assert(tiltFile && windFile, 'Expected Tilts.html and omni_27_av.dat');
const lines = (file: string) => readFileSync(file, 'utf8').trim().split(/\r?\n/);
const stamp = (jd: number) => Number(jd.toFixed(4));

// Stanford gives start times, not sample centres. Leave the last rotation
// out because its field map may still be incomplete.
const rotations = lines(tiltFile).filter((line) => /^CR\s/.test(line)).map((line) => {
  const fields = line.trim().split(/\s+/);
  const start = Date.parse(fields[2].replaceAll(':', '-') + 'T' + fields[3].slice(0, 2) + ':00:00Z');
  const angle = Number(fields[7]); // L_av, the classic model's hemispheric average.
  assert(fields.length === 10 && Number.isFinite(start) && angle >= 0 && angle <= 90, line);
  return { start: jdFromUnixMs(start), angle };
});
assert(rotations.length > 600, 'Truncated WSO archive');
const tilt = rotations.slice(0, -1).map(({ start, angle }, i) => {
  const end = rotations[i + 1].start;
  assert(end - start > 27 && end - start < 28, 'Check WSO rotation dates');
  return [stamp((start + end) / 2), angle];
});

// OMNI fields 1–3 are the beginning of a 27-day Bartels interval. Field
// 8 counts contributing days, field 25 is near-Earth speed in km/s.
const wind: number[][] = [];
for (const line of lines(windFile)) {
  const cols = line.trim().split(/\s+/).map(Number);
  const [year, day, hour] = cols;
  const speed = cols[24];
  assert(cols.length >= 25 && day >= 1 && day <= 366 && hour === 0, line);
  if (!cols[7] || speed === 9999) continue;
  assert(speed > 100 && speed < 1500, line);
  const centre = jdFromUnixMs(Date.UTC(year, 0, day)) + 13.5;
  // Approximate the time this wind left the Sun.
  const source = centre - (AU_KM - SUN_RADIUS_KM) / speed / SECONDS_PER_DAY;
  if (source < tilt[0][0] - 30 || source > tilt.at(-1)![0] + 30) continue;
  assert(!wind.length || source > wind.at(-1)![0], 'Check OMNI dates');
  wind.push([stamp(source), speed]);
}
assert(wind.length > 600 && wind[0][0] <= tilt[0][0] && wind.at(-1)![0] >= tilt.at(-1)![0], 'Check OMNI coverage');
writeFileSync(new URL('../src/data/solar-history.json', import.meta.url), JSON.stringify({ tilt, wind }) + '\n');
console.log('WSO rotations', tilt.length, 'OMNI averages', wind.length);
