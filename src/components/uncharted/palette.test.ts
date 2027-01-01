import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

// The deck wears the two metals of the star: gold for what is chosen, what
// goes on and what it pays, silver for the rest, on a dark without a hue. It
// was blue before, and a sheet begun on an older branch still brings that blue
// along. What stays blue is a reading, and it is named here.
const readings = [
  /data-layer=/, // the key of a battle chart
  /\.uc-heat i/, // how far a ship is seen
  /\.uh-brief li i/, // the raider's orbit
  /\.am-field-inbound/, // a field on the way in
  /^\s*--leg:/, // the leg now flown
  /data-axis=radial/, // one of the helm's three axes
  /--component:/, // one of three kinds of goods
  /--point:/, // a balance point's own color, as a world has one
];

/** Lightness aside, how much color and which, in OKLCH. */
function tint(hex: string) {
  const full = hex.length < 5 ? [...hex].map((c) => c + c).join('') : hex;
  const [r, g, b] = [0, 2, 4].map((at) => {
    const c = parseInt(full.slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { chroma: Math.hypot(x, y), hue: ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360 };
}
const blue = (hex: string) => {
  const { chroma, hue } = tint(hex);
  return chroma > 0.03 && hue > 195 && hue < 283;
};

it('knows a blue from the two metals', () => {
  expect(['8be4ff', '061322', '3987e5'].every(blue)).toBe(true);
  expect(['ffbe5c', 'e9eaec', '17181d', '91f5ca', 'c3abff'].some(blue)).toBe(false);
});

it.each(['uncharted', 'ship'])('keeps the sheets of %s in gold and silver', (folder) => {
  const at = join(__dirname, '..', folder);
  const found = readdirSync(at)
    .filter((name) => name.endsWith('.css'))
    .flatMap((name) =>
      readFileSync(join(at, name), 'utf8')
        .split('\n')
        .flatMap((line, i) =>
          readings.some((reading) => reading.test(line))
            ? []
            : [...line.matchAll(/#((?:[0-9a-f]{3,4}){1,2})\b/gi)].filter(([, hex]) => blue(hex)).map(([hex]) => `${name}:${i + 1} ${hex}`),
        ),
    );
  expect(found).toEqual([]);
});
