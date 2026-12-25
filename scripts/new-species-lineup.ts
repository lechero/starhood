// Run with node --import tsx scripts/new-species-lineup.ts.
// Draws every ship of The New Species from port, bows in line, to one scale in
// each of three panels, with things of known size beside them. The largest
// ship of a panel opens the next one. Mobile Prime stands beside Mars. A ship
// with a hull shows her real outline and the others show a plain box.
// Writes docs/new-species/line-up.svg.
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { auroraMetres } from '../src/engine/canon-fleet';
import { fleetNames, newSpeciesHulls, sizeOfHull, type Stock } from '../src/engine/new-species-fleet';
import type { HullSpec } from '../src/engine/new-species/spec';

type Row = { name: string; metres: number; height: number; color: string; shape?: HullSpec['outline'] };
const colors: Record<Stock, string> = {
  'united-systems': '#8fa3b8',
  republic: '#d9c9a5',
  'omni-union': '#767c88',
  'gont-insurrection': '#c98350',
  'old-human': '#9a8f80',
};
const known = '#3f6f86';
const rows: Row[] = [];
for (const hull of newSpeciesHulls) {
  if (hull === 'tns-prime') continue;
  const { name, metres, height, fleet } = sizeOfHull(hull);
  const file = `../src/engine/new-species/${hull.slice(4)}.data.ts`;
  const shape = existsSync(new URL(file, import.meta.url))
    ? ((await import(file)).spec as HullSpec).outline
    : undefined;
  rows.push({ name, metres, height, color: colors[fleet], shape });
}
rows.push(
  { name: 'A person, 1.87 m', metres: 0.5, height: 1.87, color: known },
  { name: 'Aircraft carrier of today', metres: 330, height: 60, color: known },
  { name: 'UES Aurora', metres: auroraMetres, height: auroraMetres * 0.13, color: known },
);
rows.sort((a, b) => a.metres - b.metres);

const WIDE = 1000,
  LEFT = 40,
  LABEL = 330;
const panels = [
  { title: 'Under 350 m', from: 0, to: 350, step: 50 },
  { title: '350 to 1,500 m', from: 330, to: 1500, step: 250 },
  { title: 'Over 1,500 m', from: 1477, to: 10_000, step: 1000 },
];
const out: string[] = [];
const text = (x: number, y: number, s: string, size = 13, fill = '#c9d4df', more = '') =>
  out.push(
    `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size}" fill="${fill}" ${more}>${s.replaceAll('&', '&amp;')}</text>`,
  );
let y = 40;
text(LEFT, y, 'The New Species: every ship to scale', 22, '#f2f6fa');
y += 24;
text(
  LEFT,
  y,
  'Seen from port, bows in line. The book states no length. These are Starhood’s, worked out from its comparisons.',
  13,
);
y += 14;
let x = LEFT;
y += 18;
for (const [stock, color] of [...Object.entries(colors), ['', known]]) {
  const name = stock ? fleetNames[stock as Stock] : 'For comparison';
  out.push(`<rect x="${x}" y="${y - 10}" width="14" height="10" fill="${color}"/>`);
  text(x + 20, y - 1, name);
  x += 34 + name.length * 7.4;
}
y += 34;
for (const { title, from, to, step } of panels) {
  const inside = rows.filter((r) => r.metres >= from && r.metres < to);
  const scale = WIDE / Math.max(...inside.map((r) => r.metres));
  text(LEFT, y, title, 17, '#f2f6fa');
  y += 14;
  const top = y;
  const marks = out.length;
  for (const row of inside) {
    const high = Math.max(row.height * scale, 1.2),
      long = Math.max(row.metres * scale, 0.8);
    const slot = Math.max(high, 15) + 9;
    const mid = y + slot / 2;
    if (row.shape) {
      // Crown and keel in thousandths of the length, bow at the left.
      const at = (i: number) => LEFT + (i / 10) * long;
      const crown = row.shape.map((r, i) => `${at(i).toFixed(1)},${(mid - (r[1] / 1000) * long).toFixed(1)}`);
      const keel = row.shape.map((r, i) => `${at(i).toFixed(1)},${(mid - (r[2] / 1000) * long).toFixed(1)}`);
      out.push(`<polygon points="${[...crown, ...keel.reverse()].join(' ')}" fill="${row.color}"/>`);
    } else
      out.push(
        `<rect x="${LEFT}" y="${(mid - high / 2).toFixed(1)}" width="${long.toFixed(1)}" height="${high.toFixed(1)}" rx="${Math.min(4, high / 3).toFixed(1)}" fill="${row.color}" fill-opacity="0.55"/>`,
      );
    const length = row.metres < 1 ? '' : `, ${Math.round(row.metres).toLocaleString('en-US')} m`;
    text(LEFT + long + 10, mid + 4, row.name + length);
    y += slot;
  }
  const grid: string[] = [];
  for (let m = 0; m * scale <= WIDE + 1; m += step) {
    const gx = (LEFT + m * scale).toFixed(1);
    grid.push(`<path d="M${gx} ${top}V${y + 4}" stroke="#ffffff" stroke-opacity="0.09"/>`);
    text(Number(gx), y + 18, `${m.toLocaleString('en-US')} m`, 11, '#8494a5', 'text-anchor="middle"');
  }
  out.splice(marks, 0, ...grid);
  y += 58;
}
const prime = sizeOfHull('tns-prime');
text(LEFT, y, 'And one the size of a world', 17, '#f2f6fa');
const radius = 120,
  mars = 6_779_000;
y += 20 + radius;
out.push(`<circle cx="${LEFT + radius}" cy="${y}" r="${radius}" fill="${colors['omni-union']}"/>`);
text(LEFT + radius * 2 + 16, y - 4, prime.name);
text(LEFT + radius * 2 + 16, y + 14, `${(prime.metres / 1000).toLocaleString('en-US')} km across`);
const small = (radius * mars) / prime.metres;
out.push(`<circle cx="${LEFT + 520}" cy="${y}" r="${small.toFixed(1)}" fill="#b5653a"/>`);
text(LEFT + 520 + small + 16, y - 4, 'Mars');
text(LEFT + 520 + small + 16, y + 14, `${(mars / 1000).toLocaleString('en-US')} km across`);
y += radius + 36;
const wide = LEFT + WIDE + LABEL;
await writeFile(
  'docs/new-species/line-up.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${Math.ceil(y)}" font-family="system-ui, sans-serif" role="img" aria-label="Every ship of The New Species to scale">\n<rect width="100%" height="100%" fill="#0b1119"/>\n${out.join('\n')}\n</svg>\n`,
);
console.log('docs/new-species/line-up.svg');
