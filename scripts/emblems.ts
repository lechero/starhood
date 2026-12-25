// Run with node --import tsx scripts/emblems.ts <output.svg> <data file ...>.
// Lays every emblem in the given data files on one sheet, large, at 32 pixels
// and at 16, in its own colour. Turn it into a picture with
// rsvg-convert -o sheet.png <output.svg>.
import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import type { Emblem } from '../src/data/encyclopedia/emblem';

const [out, ...files] = process.argv.slice(2);
if (!out || !files.length) throw new Error('Usage: node --import tsx scripts/emblems.ts <output.svg> <data file ...>');
type Owner = { name: string; color: number; emblem: Emblem };
const found: Owner[] = [];
const walk = (value: unknown, name = '') => {
  if (!value || typeof value !== 'object') return;
  const o = value as Partial<Owner>;
  if (Array.isArray(o.emblem)) found.push({ name: o.name ?? name, color: o.color ?? 0x8be4ff, emblem: o.emblem });
  else for (const [key, inner] of Object.entries(value)) walk(inner, key);
};
for (const file of files) walk(await import(pathToFileURL(file).href));
const page = '#0d131e',
  columns = 6,
  w = 190,
  h = 190;
const mark = ({ emblem, color }: Owner, size: number, x: number, y: number) => {
  const ink = '#' + color.toString(16).padStart(6, '0');
  return `<g transform="translate(${x} ${y}) scale(${size / 64})">${emblem
    .map(([d, shade]) => `<path d="${d}" fill="${shade === 'cut' ? page : ink}" fill-rule="evenodd" ${shade === 'half' ? 'opacity=".45"' : ''}/>`)
    .join('')}</g>`;
};
const cells = found.map((o, i) => {
  const x = (i % columns) * w,
    y = Math.floor(i / columns) * h;
  const label = o.name.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  return `${mark(o, 112, x + 14, y + 14)}${mark(o, 32, x + 138, y + 30)}${mark(o, 16, x + 138, y + 80)}<text x="${x + 14}" y="${y + 150}" fill="#b0bfd1" font-family="Helvetica" font-size="12">${label.slice(0, 28)}</text>`;
});
const W = columns * w,
  H = Math.ceil(found.length / columns) * h;
await writeFile(out, `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="${page}"/>${cells.join('')}</svg>`);
console.log(`${found.length} emblems on ${out}`);
