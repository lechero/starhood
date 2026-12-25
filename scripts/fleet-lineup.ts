// Run with node --import tsx scripts/fleet-lineup.ts <new-species | black-ship>.
// Draws every ship of a borrowed universe from port, bows in line, with things
// of known size beside them. Each panel has a scale of its own, and the
// largest ship of a panel opens the next one. A ship with a hull shows her
// real outline and the others show a plain box. Writes line-up.svg in the
// notes of the universe.
import { writeFile } from 'node:fs/promises';
import { auroraMetres } from '../src/engine/canon-fleet';
import type { HullSpec } from '../src/engine/new-species/spec';
import { hullOf, universes, type Universe } from './fleets';

type Row = {
  name: string;
  metres: number;
  beam?: number;
  height: number;
  color: string;
  shape?: HullSpec['outline'];
  /** Bow to stern over the length, 1 on all but a hull that stands upright. */
  deep?: number;
};
type Plan = {
  note: string;
  colors: Record<string, string>;
  panels: { title: string; from: number; to: number; step: number }[];
  /** What stands beside them, with its height in metres. */
  beside: Omit<Row, 'color'>[];
  /** Many ships: from above and from port, several beside each other. */
  packed?: true;
  /** A ship too large for any panel. She stands beside a world. */
  world?: string;
};
const aurora = { name: 'UES Aurora', metres: auroraMetres, beam: auroraMetres * 0.42, height: auroraMetres * 0.13 };
const plans: Record<keyof typeof universes, Plan> = {
  'new-species': {
    note: 'Seen from port, bows in line. The book states no length. These are Starhood’s, worked out from its comparisons.',
    colors: {
      'united-systems': '#8fa3b8',
      republic: '#d9c9a5',
      'omni-union': '#767c88',
      'gont-insurrection': '#c98350',
      'old-human': '#9a8f80',
    },
    panels: [
      { title: 'Under 350 m', from: 0, to: 350, step: 50 },
      { title: '350 to 1,500 m', from: 330, to: 1500, step: 250 },
      { title: 'Over 1,500 m', from: 1477, to: 10_000, step: 1000 },
    ],
    beside: [
      { name: 'A person, 1.87 m', metres: 0.5, height: 1.87 },
      { name: 'Aircraft carrier of today', metres: 330, height: 60 },
      aurora,
    ],
    world: 'tns-prime',
  },
  'black-ship': {
    note: 'Each ship from above in the darker tone, and from port under it. An outline is a finished model and a box is a size alone.',
    colors: {
      black: '#7d7f96',
      astor: '#c7b27a',
      navy: '#7f97b0',
      cayston: '#a8705e',
      drazzan: '#9a9a55',
      ykanti: '#7fb0e8',
      pirate: '#b07a4a',
      'wood-shaft': '#b59a72',
      civil: '#d3b04c',
      others: '#b9c4c9',
    },
    panels: [
      { title: 'Up to 60 m', from: 0, to: 61, step: 10 },
      { title: '60 to 830 m', from: 56, to: 830, step: 100 },
      { title: '830 to 4,600 m', from: 820, to: 4600, step: 500 },
      { title: 'Over 4,600 m', from: 3960, to: 10_000, step: 1000 },
    ],
    beside: [
      { name: 'A person, 1.8 m', metres: 0.5, beam: 0.5, height: 1.8 },
      { name: 'City bus', metres: 12, beam: 2.55, height: 3.2 },
      { name: 'Jet fighter of today', metres: 19, beam: 13.5, height: 5 },
      { name: 'Aircraft carrier of today', metres: 330, beam: 78, height: 60 },
      { ...aurora, name: 'UES Aurora' },
    ],
    packed: true,
  },
};

const asked = process.argv[2];
if (!asked || !(asked in universes))
  throw new Error(`Usage: node --import tsx scripts/fleet-lineup.ts <${Object.keys(universes).join(' | ')}>`);
const universe: Universe = universes[asked as keyof typeof universes],
  { note, colors, panels, beside, packed, world } = plans[asked as keyof typeof universes];
const known = '#3f6f86';
const rows: Row[] = beside.map((thing) => ({ ...thing, color: known }));
for (const id of Object.keys(universe.sizes)) {
  if (id === world) continue;
  const { size, spec } = hullOf(id);
  const { name, metres, beam, height, deep, fleet } = size;
  rows.push({
    name,
    metres,
    beam,
    height,
    deep: (deep ?? metres) / metres,
    color: colors[fleet],
    shape: (await spec())?.outline,
  });
}
rows.sort((a, b) => a.metres - b.metres);

const WIDE = 1000,
  LEFT = 40,
  LABEL = 330;
const out: string[] = [];
const text = (x: number, y: number, s: string, size = 13, fill = '#c9d4df', more = '') =>
  out.push(
    `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size}" fill="${fill}" ${more}>${s.replaceAll('&', '&amp;')}</text>`,
  );
let y = 40;
text(LEFT, y, `${universe.name}: every ship to scale`, 22, '#f2f6fa');
y += 24;
text(LEFT, y, note, 13);
y += 32;
let x = LEFT;
for (const [fleet, color] of [...Object.entries(colors), ['', known]]) {
  const name = fleet ? universe.fleets[fleet] : 'For comparison';
  if (x + name.length * 7.4 > LEFT + WIDE + LABEL - 40) {
    x = LEFT;
    y += 20;
  }
  out.push(`<rect x="${x}" y="${y - 10}" width="14" height="10" fill="${color}"/>`);
  text(x + 20, y - 1, name);
  x += 34 + name.length * 7.4;
}
y += 34;
/** One view of a ship: her outline once she is built, and a box before. */
function draw(
  row: Row,
  mid: number,
  long: number,
  high: number,
  sides: [number, number],
  { tone = 1, left = LEFT }: { tone?: number; left?: number } = {},
) {
  const across = long * (row.deep ?? 1);
  if (row.shape) {
    const at = (i: number) => left + (i / 10) * across;
    // Rows are in thousandths of the length, bow at the left.
    const edge = (k: number, sign: number) =>
      row.shape!.map((r, i) => `${at(i).toFixed(1)},${(mid - ((sign * r[k]) / 1000) * long).toFixed(1)}`);
    const points = [...edge(sides[0], 1), ...edge(sides[1], sides[0] === sides[1] ? -1 : 1).reverse()];
    out.push(`<polygon points="${points.join(' ')}" fill="${row.color}"${tone < 1 ? ` fill-opacity="${tone}"` : ''}/>`);
  } else
    out.push(
      `<rect x="${+left.toFixed(1)}" y="${(mid - high / 2).toFixed(1)}" width="${across.toFixed(1)}" height="${high.toFixed(1)}" rx="${Math.min(4, high / 3).toFixed(1)}" fill="${row.color}" fill-opacity="${(0.55 * tone).toFixed(2)}"/>`,
    );
}
const label = (row: Row) => row.name + (row.metres < 1 ? '' : `, ${Math.round(row.metres).toLocaleString('en-US')} m`);
for (const { title, from, to, step } of panels) {
  const inside = rows.filter((r) => r.metres >= from && r.metres < to);
  const longest = Math.max(...inside.map((r) => r.metres));
  text(LEFT, y, title, 17, '#f2f6fa');
  y += 14;
  if (packed) {
    // From above over from port, as many beside each other as fit.
    const scale = (WIDE * 0.4) / longest;
    let left = LEFT,
      shelf: { row: Row; left: number }[] = [];
    const put = () => {
      const wide = Math.max(...shelf.map(({ row }) => (row.beam ?? 0) * scale)),
        high = Math.max(...shelf.map(({ row }) => row.height * scale));
      for (const { row, left } of shelf) {
        const long = Math.max(row.metres * scale, 0.8);
        draw(row, y + 8 + wide / 2, long, Math.max((row.beam ?? 0) * scale, 1), [0, 0], { tone: 0.6, left });
        draw(row, y + 14 + wide + high / 2, long, Math.max(row.height * scale, 1), [1, 2], { left });
        text(left, y + 32 + wide + high, label(row), 12);
      }
      y += wide + high + 50;
      shelf = [];
      left = LEFT;
    };
    for (const row of inside) {
      const cell = Math.max(row.metres * scale, label(row).length * 6.7) + 26;
      if (shelf.length && left + cell > LEFT + WIDE + LABEL - 20) put();
      shelf.push({ row, left });
      left += cell;
    }
    put();
    out.push(`<path d="M${LEFT} ${y - 3}V${y + 3}M${LEFT} ${y}H${(LEFT + step * scale).toFixed(1)}M${(LEFT + step * scale).toFixed(1)} ${y - 3}V${y + 3}" stroke="#8494a5"/>`); // prettier-ignore
    text(LEFT + step * scale + 8, y + 4, `${step.toLocaleString('en-US')} m`, 11, '#8494a5');
    y += 52;
    continue;
  }
  const scale = WIDE / longest,
    top = y,
    marks = out.length;
  for (const row of inside) {
    const high = Math.max(row.height * scale, 1.2),
      long = Math.max(row.metres * scale, 0.8);
    const slot = Math.max(high, 15) + 9;
    const mid = y + slot / 2;
    draw(row, mid, long, high, [1, 2]);
    text(LEFT + long + 10, mid + 4, label(row));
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
if (world) {
  const prime = universe.sizes[world];
  text(LEFT, y, 'And one the size of a world', 17, '#f2f6fa');
  const radius = 120,
    mars = 6_779_000;
  y += 20 + radius;
  out.push(`<circle cx="${LEFT + radius}" cy="${y}" r="${radius}" fill="${colors[prime.fleet]}"/>`);
  text(LEFT + radius * 2 + 16, y - 4, prime.name);
  text(LEFT + radius * 2 + 16, y + 14, `${(prime.metres / 1000).toLocaleString('en-US')} km across`);
  const small = (radius * mars) / prime.metres;
  out.push(`<circle cx="${LEFT + 520}" cy="${y}" r="${small.toFixed(1)}" fill="#b5653a"/>`);
  text(LEFT + 520 + small + 16, y - 4, 'Mars');
  text(LEFT + 520 + small + 16, y + 14, `${(mars / 1000).toLocaleString('en-US')} km across`);
  y += radius + 36;
}
const wide = LEFT + WIDE + LABEL,
  path = `docs/${universe.folder}/line-up.svg`;
await writeFile(
  path,
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${Math.ceil(y)}" font-family="system-ui, sans-serif" role="img" aria-label="Every ship of ${universe.name} to scale">\n<rect width="100%" height="100%" fill="#0b1119"/>\n${out.join('\n')}\n</svg>\n`,
);
console.log(path);
