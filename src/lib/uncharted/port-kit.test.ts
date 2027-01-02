import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  atDoor,
  dressOf,
  dresses,
  fillerOf,
  figureCanvas,
  frames,
  framings,
  kitFiles,
  paintings,
  kitFolders,
  missing,
  openLots,
  painted,
  palette,
  placesOf,
  plateOn,
  postCanvas,
  postOf,
  propNames,
  solidOn,
  standing,
  streetOf,
  type KitFile,
} from './port-kit';
import { sheets } from './port-kit-sheets';
import { keepers, towns } from './towns';
import { townIds } from './types';
import { webpHeader } from './webp-header';

const onDisk = (file: string) => join(process.cwd(), 'public', file);
const apart = (a: number[], b: number[]) => a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1];

describe('the lots of a ground', () => {
  it('give every place of every port a lot of its own, in the order of its doors', () => {
    for (const id of townIds)
      for (const framing of framings) {
        const posts = standing(id, framing);
        expect(posts.map((post) => post.place), `${id} ${framing}`).toEqual(towns[id].places);
        expect(new Set(posts.map((post) => post.id)).size, `${id} ${framing}`).toBe(posts.length);
        expect(posts.length + openLots(id, framing).length, `${id} ${framing}`).toBe(frames[framing].lots.length);
      }
  });

  it('keep every post and the name under it inside the part no window cuts away', () => {
    for (const framing of framings) {
      const frame = frames[framing];
      const [left, top, right, bottom] = frame.safe;
      for (const lot of frame.lots) {
        const [l, t, r, b] = solidOn(frame, lot);
        expect(l, `${framing} ${lot.id} left`).toBeGreaterThanOrEqual(left);
        expect(t, `${framing} ${lot.id} top`).toBeGreaterThanOrEqual(top);
        expect(r, `${framing} ${lot.id} right`).toBeLessThanOrEqual(right);
        expect(b, `${framing} ${lot.id} foot`).toBe(lot.y);
        expect(plateOn(frame, lot)[3], `${framing} ${lot.id} name`).toBeLessThanOrEqual(bottom);
      }
    }
  });

  it('let no post stand in front of another or of its name, whichever lots a port takes', () => {
    for (const framing of framings) {
      const frame = frames[framing];
      for (const one of frame.lots)
        for (const other of frame.lots) {
          if (one.id === other.id) continue;
          expect(apart(solidOn(frame, one), solidOn(frame, other)), `${framing} ${one.id} ${other.id}`).toBe(true);
          expect(apart(plateOn(frame, one), solidOn(frame, other)), `${framing} name of ${one.id} under ${other.id}`).toBe(true);
        }
    }
  });

  it('leave the smallest post wide enough for a thumb on a small phone, upright and on its side', () => {
    const narrowest = (framing: 'wide' | 'tall') => Math.min(...frames[framing].lots.map((lot) => lot.size)) * frames[framing].post;
    expect((narrowest('tall') * 320) / 100).toBeGreaterThanOrEqual(90);
    expect((narrowest('wide') * 667) / 100).toBeGreaterThanOrEqual(90);
  });

  it('draw a door 1.25 adults high, inside the solid part of its canvas', () => {
    expect(postCanvas.doorHigh / postCanvas.adult).toBe(1.25);
    expect(postCanvas.ground - postCanvas.doorHigh).toBeGreaterThan(postCanvas.solid[1]);
    expect(postCanvas.solid[3]).toBe(postCanvas.ground);
    expect(postCanvas.door).toBe(postCanvas.side / 2);
    // A figure is painted at twice the size it has beside a full-size post, at the least.
    expect(figureCanvas.height).toBeGreaterThanOrEqual(postCanvas.adult * 2);
  });
});

describe('the dresses', () => {
  it('give every port one of three, and every dress its share', () => {
    expect(Object.keys(dressOf).sort()).toEqual([...townIds].sort());
    expect(dresses.map((dress) => townIds.filter((id) => dressOf[id] === dress).length)).toEqual([4, 5, 5]);
  });

  it('need a post for every place a port of that dress has, and no other', () => {
    expect(placesOf('core')).toEqual(['harbour', 'exchange', 'yard', 'bar', 'jobs']);
    expect(placesOf('works')).toHaveLength(6);
    expect(placesOf('frontier')).toHaveLength(6);
    for (const id of townIds) for (const place of towns[id].places) expect(placesOf(dressOf[id]), `${id} ${place}`).toContain(place);
  });

  it('leave the yard’s door empty where the harbour keeper keeps the yard too', () => {
    for (const id of ['occator', 'rheasilvia', 'pallas-freehold'] as const) {
      expect(atDoor(id, 'yard'), id).toBeUndefined();
      expect(atDoor(id, 'harbour'), id).toBe(towns[id].keepers.harbour);
    }
    expect(atDoor('highport', 'yard')).toBe('halvard-nkemelu');
    expect(atDoor('ishtar', 'yard')).toBeUndefined();
  });
});

describe('the files of the kit', () => {
  const all = kitFiles();
  const names = all.flatMap((one) => [one.file, one.small]);

  it('are 120 paintings in two sizes, each named once in lower case with hyphens', () => {
    const count = (kind: string) => all.filter((one) => one.kind === kind).length;
    expect([count('ground'), count('post'), count('keeper'), count('prop'), count('room')]).toEqual([28, 17, 43, 15, 17]);
    expect(all).toHaveLength(120);
    expect(new Set(names).size).toBe(240);
    for (const name of names) expect(name).toMatch(/^\/uncharted\/[a-z]+\/[a-z0-9]+(-[a-z0-9]+)*\.webp$/);
    expect(all.filter((one) => one.kind === 'keeper').map((one) => one.file).sort()).toEqual(
      Object.keys(keepers).map((id) => `/uncharted/keepers/${id}.webp`).sort(),
    );
  });

  it('keep a port’s street on a phone under 500 kB, and on a big screen under 1.4 MB', () => {
    for (const id of townIds) {
      const phone = streetOf(id, 'tall').reduce((sum, one) => sum + one.smallLimit, 0);
      const desk = streetOf(id, 'wide').reduce((sum, one) => sum + one.limit, 0);
      expect(phone, `${id} tall`).toBeLessThanOrEqual(500_000);
      expect(desk, `${id} wide`).toBeLessThanOrEqual(1_400_000);
    }
  });

  it('name each file a street lacks, so a port is not called painted too soon', () => {
    const lacking = missing('occator', (file) => !file.includes('frontier-claims'));
    expect(lacking).toEqual([postOf('frontier', 'claims').file, postOf('frontier', 'claims').small]);
    expect(missing('occator', () => true)).toEqual([]);
    // Ishtar has two lots open, so its street needs the filler of its dress as well.
    expect(missing('ishtar', (file) => !file.includes('filler'))).toEqual([fillerOf('frontier').file, fillerOf('frontier').small]);
    expect(missing('occator', (file) => !file.includes('filler'))).toEqual([]);
  });

  it('have every picture of a painted port on disk', () => {
    for (const id of painted) expect(missing(id, (file) => existsSync(onDisk(file))), id).toEqual([]);
  });

  it('hold every picture in the kit’s folders to its row: a name, its pixels, clear or solid, and its weight', () => {
    // Each file with its row, and whether it is the full picture (1) or the small one (2).
    const rows = new Map<string, KitFile & { half: number }>();
    for (const one of paintings()) rows.set(one.file, { ...one, half: 1 }).set(one.small, { ...one, half: 2 });
    expect(rows.size).toBe(346);
    for (const file of rows.keys()) expect(existsSync(onDisk(file)), file).toBe(true);
    for (const folder of kitFolders) {
      const where = onDisk('/uncharted/' + folder);
      for (const name of readdirSync(where)) {
        const file = `/uncharted/${folder}/${name}`;
        const row = rows.get(file);
        expect(row, `${file} has no row in port-kit.ts`).toBeDefined();
        const header = webpHeader(readFileSync(onDisk(file)));
        expect(header, `${file} is not a WebP`).toBeDefined();
        expect(header!.height, `${file} height`).toBe(row!.height / row!.half);
        if (row!.width) expect(header!.width, `${file} width`).toBe(row!.width / row!.half);
        else expect(header!.width, `${file} width`).toBeLessThanOrEqual(figureCanvas.wide / row!.half);
        expect(header!.clear, `${file} clear`).toBe(row!.clear);
        expect(statSync(onDisk(file)).size, `${file} weight`).toBeLessThanOrEqual(row!.half === 1 ? row!.limit : row!.smallLimit);
      }
    }
  });
});

describe('the WebP header', () => {
  it('reads the pixels of the pictures of today, solid and clear', () => {
    const read = (file: string) => webpHeader(readFileSync(onDisk(file)));
    expect(read('/uncharted/ports/highport.webp')).toEqual({ width: 1920, height: 1080, clear: false });
    expect(read('/uncharted/rooms/core-bar-small.webp')).toEqual({ width: 640, height: 360, clear: false });
    expect(read('/uncharted/people/agent-small.webp')).toMatchObject({ width: 96, height: 96, clear: true });
    expect(webpHeader(new Uint8Array(40))).toBeUndefined();
  });
});

describe('the templates in docs/uncharted-art', () => {
  it('are the ones drawn from this table: run scripts/uncharted-kit.ts --templates after a change', () => {
    for (const [name, draw] of Object.entries(sheets)) {
      const file = join(process.cwd(), 'docs/uncharted-art', name + '.svg');
      expect(existsSync(file), file).toBe(true);
      expect(readFileSync(file, 'utf8'), name).toBe(draw());
      expect(existsSync(file.replace(/\.svg$/, '.png')), name + '.png').toBe(true);
    }
  });

  it('mark every lot on the grounds and every number on the post', () => {
    for (const framing of framings) for (const lot of frames[framing].lots) expect(sheets['template-' + framing]()).toContain(`id="${lot.id}"`);
    expect(sheets['template-post']()).toContain(`ground line ${postCanvas.ground}`);
    for (const id of townIds) expect(sheets.sheet()).toContain(towns[id].ink);
  });
});

describe('the page docs/UNCHARTED-ART.md', () => {
  const page = readFileSync(join(process.cwd(), 'docs/UNCHARTED-ART.md'), 'utf8');

  it('gives every lot the numbers of this table', () => {
    for (const framing of framings)
      for (const lot of frames[framing].lots) expect(page).toContain(`| ${framing} | ${lot.id} | ${lot.x} | ${lot.y} | ${lot.size} |`);
    for (const framing of framings) expect(page).toContain(`${frames[framing].width} × ${frames[framing].height}`);
  });

  it('names every colour of the palette, in the rules and in the words every request carries', () => {
    const block = page.split('\n').find((line) => line.startsWith('> Anime background art'));
    expect(block).toBeDefined();
    for (const colour of Object.values(palette)) {
      expect(page).toContain('`' + colour + '`');
      expect(block).toContain(colour);
    }
  });

  it('gives every port its world, its dress and the number of its posts', () => {
    for (const id of townIds) expect(page).toContain(`| ${towns[id].name} | ${towns[id].worldName} | ${dressOf[id]} | ${towns[id].places.length} |`);
  });

  it('names every prop and counts the paintings as the table does', () => {
    for (const name of propNames) expect(page).toContain('`' + name + '`');
    expect(page).toContain(`${kitFiles().length} paintings in ${kitFiles().length * 2} files`);
  });
});
