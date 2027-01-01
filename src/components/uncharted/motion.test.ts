import { expect, it } from 'vitest';
import { sheets } from './sheet-rules';

// A ring, the fan, View and the clock open alike, and a board comes up as a
// counter does. There were fourteen curves for it, one in each sheet. The
// timings stand in motion.css now, and the others ask for them by name.

const all = sheets(__dirname);
const others = all.filter((rule) => rule.file !== 'motion.css');
/** Small things with a spring of their own: a picture under the pointer, a star, a sign on a rock, the title screen. */
const springs = /^(ring-menu|settings|prospect-desk|brand|boarding|moments)\.css$/;

it('keeps the curves of what opens and closes in one sheet', () => {
  expect(others.filter((rule) => /cubic-bezier/.test(rule.body) && !springs.test(rule.file)).map((rule) => rule.file + ' ' + rule.selector)).toEqual([]);
  expect(others.filter((rule) => /(^|[;\s])--pace-/.test(rule.body)).map((rule) => rule.file + ' ' + rule.selector)).toEqual([]);
});

it('asks only for timings that are there', () => {
  const given = new Set(all.filter((rule) => rule.file === 'motion.css').flatMap((rule) => [...rule.body.matchAll(/(--[\w-]+):/g)].map((one) => one[1])));
  const asked = new Set(all.flatMap((rule) => [...rule.body.matchAll(/var\((--pace-[\w-]+)\)/g)].map((one) => one[1])));
  expect(asked.size).toBeGreaterThan(3);
  expect([...asked].filter((name) => !given.has(name))).toEqual([]);
});

it('ends every one of them under reduced motion', () => {
  const calm = all.filter((rule) => rule.file === 'motion.css' && rule.media.some((query) => query.includes('prefers-reduced-motion')));
  expect(calm.map((rule) => rule.body.trim())).toEqual(['--pace-open-time:0s;--pace-shut:0s;--pace-panel-time:0s;--pace-lit:0s']);
});
