import { expect, it } from 'vitest';
import { sheets } from './sheet-rules';

// The zoom rail has one place on a screen with room for it. It was shorter
// beside the ring of places than beside any other ring, and shorter again over
// a course and ashore, so it jumped with every step. On a small screen a sheet
// comes up from the foot, and there the rail makes way.

const all = sheets(__dirname).filter((rule) => /--rail-(top|bottom):/.test(rule.body));
/** Written for a small screen only. */
const small = (media: string[]) => media.some((query) => query.split(/,(?![^()]*\))/).every((one) => /max-(width|height):(\d+)px/.test(one)));

it('gives the rail one place on a roomy screen, aboard and ashore', () => {
  expect(all.length).toBeGreaterThan(5);
  const roomy = all.filter((rule) => !small(rule.media));
  expect(new Set(roomy.map((rule) => rule.file))).toEqual(new Set(['chart-view.css']));
  const bottoms = roomy.flatMap((rule) => [...rule.body.matchAll(/--rail-bottom:([^;]+)/g)].map((one) => one[1].trim()));
  // What hangs on the rail asks for its place with `inherit`, and gives it no other.
  expect(bottoms.filter((at) => at !== 'inherit')).toEqual(['220px']);
  // Only what hangs under Fullscreen moves its upper end.
  for (const rule of roomy) expect(rule.selector).not.toMatch(/data-(sheet|route-lens|list|board|tray)/);
});
