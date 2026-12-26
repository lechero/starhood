import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { figureCanvas, figureOf, fillerOf, groundOf, kitFiles, placesOf, postCanvas, postOf, propOf, roomOf } from './port-kit';
import { asked, boxOf, faults, masterOf, nameOf, pngSize, readPam, sizesOf, type Pixels } from './port-kit-export';
import { lineUp, street } from './port-kit-sheets';
import { webpHeader } from './webp-header';

const post = postOf('core', 'bar');
const keeper = figureOf('agent');

/** An empty picture, and a box of it filled to some clearness. */
const canvas = (width: number, height: number): Pixels => ({ width, height, data: new Uint8Array(width * height * 4) });
function fill(pixels: Pixels, [left, top, right, bottom]: [number, number, number, number], alpha = 255) {
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) pixels.data[(y * pixels.width + x) * 4 + 3] = alpha;
  return pixels;
}

describe('a master of the port kit', () => {
  it('is filed as its picture is, as a PNG', () => {
    expect(nameOf(post)).toBe('posts/core-bar');
    expect(masterOf(post)).toBe('posts/core-bar.png');
    expect(masterOf(groundOf('highport', 'tall'))).toBe('grounds/highport-tall.png');
    expect(new Set(kitFiles().map(masterOf)).size).toBe(kitFiles().length);
  });

  it('is picked by --only by its folder, its name or both', () => {
    expect(asked(post, [])).toBe(true);
    expect(asked(post, ['posts'])).toBe(true);
    expect(asked(post, ['core-bar'])).toBe(true);
    expect(asked(roomOf('core', 'bar'), ['core-bar'])).toBe(true);
    expect(asked(roomOf('core', 'bar'), ['posts/core-bar'])).toBe(false);
    expect(asked(post, ['keepers', 'core-yard'])).toBe(false);
  });

  it('tells its pixels in its first chunk', () => {
    const bytes = new Uint8Array(33);
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0x07, 0x80, 0, 0, 0x04, 0x38]);
    expect(pngSize(bytes)).toEqual({ width: 1920, height: 1080 });
    expect(pngSize(new Uint8Array(33))).toBeUndefined();
  });

  it('is sized down to the picture and to half of it, and never up', () => {
    expect(sizesOf(post, { width: 1536, height: 1536 })).toEqual({ full: [768, 768], small: [384, 384] });
    expect(sizesOf(post, { width: 700, height: 700 })).toMatch(/never made larger/);
    expect(sizesOf(groundOf('highport', 'wide'), { width: 3840, height: 2160 })).toEqual({ full: [1920, 1080], small: [960, 540] });
  });

  it('is refused when it has another shape than its picture', () => {
    expect(sizesOf(groundOf('highport', 'wide'), { width: 1920, height: 1200 })).toMatch(/not the shape of 1920 × 1080/);
    expect(sizesOf(groundOf('highport', 'tall'), { width: 1920, height: 1080 })).toMatch(/the picture is 1920: a master is never made larger/);
  });

  it('of a figure is as wide as the figure needs, with an even width, and no wider than the canvas', () => {
    expect(sizesOf(keeper, { width: 520, height: 960 })).toEqual({ full: [260, 480], small: [130, 240] });
    expect(sizesOf(keeper, { width: 333, height: 960 })).toEqual({ full: [166, 480], small: [83, 240] });
    expect(sizesOf(keeper, { width: 600, height: 960 })).toMatch(/a figure may be 260/);
  });
});

describe('a finished picture of the port kit', () => {
  it('is read back from the PAM that dwebp writes', () => {
    const head = 'P7\nWIDTH 2\nHEIGHT 1\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n';
    const bytes = new Uint8Array([...head].map((letter) => letter.charCodeAt(0)).concat([1, 2, 3, 4, 5, 6, 7, 8]));
    expect(readPam(bytes)).toEqual({ width: 2, height: 1, data: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]) });
    expect(readPam(bytes.subarray(0, bytes.length - 1))).toBeUndefined();
    expect(readPam(new Uint8Array(80))).toBeUndefined();
  });

  it('has a box around its solid part', () => {
    expect(boxOf(fill(canvas(20, 10), [3, 2, 9, 7]), 128)).toEqual([3, 2, 9, 7]);
    expect(boxOf(fill(canvas(20, 10), [3, 2, 9, 7], 60), 128)).toBeUndefined();
  });

  it('passes as a post that stands on the ground line inside the box, with a soft shadow under it', () => {
    const drawn = fill(fill(canvas(768, 768), [70, 250, 698, 703]), [60, 703, 708, 724], 70);
    expect(faults(post, drawn)).toEqual([]);
    expect(faults(fillerOf('core'), drawn)).toEqual([]);
  });

  it('is refused as a post with a filled corner: it was not cut out', () => {
    expect(faults(post, fill(canvas(768, 768), [0, 0, 768, 768])).join(' ')).toMatch(/top left and the top right and the bottom left and the bottom right corner is filled/);
  });

  it('is refused as a post whose solid part leaves the box of the template', () => {
    const [left, top, right, bottom] = postCanvas.solid;
    expect(faults(post, fill(canvas(768, 768), [left - 6, 250, 698, 700])).join(' ')).toMatch(/leaves the box of the template/);
    expect(faults(post, fill(canvas(768, 768), [70, top - 6, 698, 700])).join(' ')).toMatch(/leaves the box of the template/);
    expect(faults(post, fill(canvas(768, 768), [70, 250, right + 6, 700])).join(' ')).toMatch(/leaves the box of the template/);
    expect(faults(post, fill(canvas(768, 768), [70, 250, 698, bottom + 9])).join(' ')).toMatch(/leaves the box of the template/);
  });

  it('is refused as a post that floats, or whose shadow runs too far down', () => {
    expect(faults(post, fill(canvas(768, 768), [70, 250, 698, 650])).join(' ')).toMatch(/does not stand on the ground line: its lowest solid row is 650/);
    expect(faults(post, fill(fill(canvas(768, 768), [70, 250, 698, 700]), [60, 700, 708, 750], 70)).join(' ')).toMatch(/its shadow may reach 730/);
  });

  it('is refused with nothing solid in it', () => {
    expect(faults(post, canvas(768, 768))).toEqual(['has nothing solid in it']);
  });

  it('passes as a figure with its boots a little above the bottom edge, in the middle', () => {
    const boots = figureCanvas.height - figureCanvas.clear;
    expect(faults(keeper, fill(canvas(200, 480), [62, 4, 138, boots + 2]))).toEqual([]);
    expect(faults(keeper, fill(canvas(200, 480), [62, 4, 138, 440])).join(' ')).toMatch(/has its boots at 440, and they stand at 472/);
    expect(faults(keeper, fill(canvas(200, 480), [2, 4, 78, boots])).join(' ')).toMatch(/does not stand in the middle/);
  });

  it('is held to its corners only as a prop, and to nothing as a ground or a room: those have no clear parts', () => {
    expect(faults(propOf('pods'), fill(canvas(384, 384), [40, 40, 340, 380]))).toEqual([]);
    expect(faults(propOf('pods'), fill(canvas(384, 384), [0, 0, 384, 384])).length).toBe(1);
    expect(faults(groundOf('highport', 'wide'), fill(canvas(40, 20), [0, 0, 40, 20]))).toEqual([]);
    expect(faults(roomOf('core', 'bar'), fill(canvas(40, 20), [0, 0, 40, 20]))).toEqual([]);
  });
});

describe('a review sheet of the port kit', () => {
  const all = (file: string) => 'picture:' + file;
  const none = () => undefined;
  const count = (text: string, part: string) => text.split(part).length - 1;

  it('puts a port together: its ground, each post with its keeper and its name, and a filler on the open lot', () => {
    const wide = street('highport', 'wide', all);
    // The ground, five posts, five keepers and one filler.
    expect(count(wide, '<image ')).toBe(12);
    for (const file of [groundOf('highport', 'wide'), postOf('core', 'yard'), figureOf('odile-brandt'), fillerOf('core')]) expect(wide).toContain(`href="picture:${file.file}"`);
    expect(wide).toContain('1 · Harbour office');
    expect(wide).toContain('5 · Job board');
    expect(street('highport', 'tall', all)).toContain(`href="picture:${groundOf('highport', 'tall').file}"`);
  });

  it('calls each post what the port calls it, and leaves the door empty where nobody stands', () => {
    expect(street('shackleton', 'wide', all)).toContain('· Canteen');
    // Six posts on six lots, so no filler; the harbour keeper keeps the yard too, so five figures.
    expect(count(street('rheasilvia', 'wide', all), '<image ')).toBe(1 + 6 + 5);
  });

  it('shows what is not painted yet as outlines', () => {
    const bare = street('highport', 'wide', none);
    expect(bare).not.toContain('<image ');
    expect(bare).toContain('no ground yet');
    expect(count(bare, 'class="canvas"')).toBe(6);
  });

  it('lines pictures of a kind up, each named, and says which are not painted', () => {
    const posts = placesOf('core').map((place) => postOf('core', place));
    const sheet = lineUp(posts, (file) => (file.includes('core-bar') ? 'picture:bar' : undefined));
    // A picture with clear parts is shown on white and on navy.
    expect(count(sheet, 'href="picture:bar"')).toBe(2);
    expect(sheet).toContain('>core-bar<');
    expect(sheet).toContain('>core-yard · not painted<');
    expect(count(lineUp([groundOf('highport', 'wide')], all), '<image ')).toBe(1);
  });
});

// The whole way, with the tools: stand-in masters in, files and sheets out.
const env = { ...process.env, PATH: `${process.env.PATH ?? ''}:/opt/homebrew/bin:/usr/local/bin` };
const tools = ['cwebp', 'dwebp', 'rsvg-convert'].every((tool) => spawnSync(tool, ['-version'], { env, stdio: 'ignore' }).error === undefined);

describe.skipIf(!tools)('scripts/uncharted-kit.ts', () => {
  const folder = mkdtempSync(join(tmpdir(), 'uncharted-kit-test-'));
  afterAll(() => rmSync(folder, { recursive: true, force: true }));

  const master = (name: string, width: number, height: number, body: string) => {
    const svg = join(folder, 'drawing.svg');
    mkdirSync(join(folder, 'masters', name, '..'), { recursive: true });
    writeFileSync(svg, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width * 2}" height="${height * 2}">${body}</svg>`);
    expect(spawnSync('rsvg-convert', ['-o', join(folder, 'masters', name + '.png'), svg], { env }).status).toBe(0);
  };
  const kit = (...words: string[]) => spawnSync(process.execPath, ['--import', 'tsx', 'scripts/uncharted-kit.ts', ...words, '--to=' + join(folder, 'out')], { env, encoding: 'utf8' });
  const out = (file: string) => join(folder, 'out', file);

  it('sizes good masters, refuses a bad one by name, writes the same bytes twice and draws the sheets', () => {
    const building = '<rect x="70" y="250" width="628" height="450" fill="#F2E8D5" stroke="#050A14" stroke-width="6"/><rect x="304" y="400" width="160" height="300" fill="#FFB765"/>';
    master('posts/core-bar', 768, 768, building);
    // Not cut out: the ground it was painted on is still there.
    master('posts/core-jobs', 768, 768, '<rect width="768" height="768" fill="#6fb3ff"/>' + building);
    master('keepers/agent', 200, 480, '<rect x="62" y="60" width="76" height="412" rx="24" fill="#6FB3FF" stroke="#050A14" stroke-width="4"/><circle cx="100" cy="34" r="30" fill="#E8B796"/>');

    const first = kit('--from=' + join(folder, 'masters'));
    expect(first.status).toBe(1);
    expect(first.stderr).toContain('Refused: posts/core-jobs is not clear around its subject');
    expect(first.stdout).toContain('2 paintings written');
    expect(first.stdout).toContain('1 refused');
    expect(existsSync(out('posts/core-jobs.webp'))).toBe(false);

    expect(webpHeader(readFileSync(out('posts/core-bar.webp')))).toEqual({ width: 768, height: 768, clear: true });
    expect(webpHeader(readFileSync(out('posts/core-bar-small.webp')))).toEqual({ width: 384, height: 384, clear: true });
    expect(webpHeader(readFileSync(out('keepers/agent.webp')))).toEqual({ width: 200, height: 480, clear: true });
    expect(webpHeader(readFileSync(out('keepers/agent-small.webp')))).toEqual({ width: 100, height: 240, clear: true });
    expect(readFileSync(out('posts/core-bar.webp')).length).toBeLessThanOrEqual(post.limit);

    const before = readFileSync(out('posts/core-bar.webp'));
    expect(kit('--from=' + join(folder, 'masters'), '--only=posts/core-bar').status).toBe(0);
    expect(readFileSync(out('posts/core-bar.webp')).equals(before)).toBe(true);

    const sheets = kit('--review=' + join(folder, 'review'));
    expect(sheets.status).toBe(0);
    expect(pngSize(readFileSync(join(folder, 'review', 'posts.png')))).toBeDefined();
    expect(pngSize(readFileSync(join(folder, 'review', 'keepers.png')))).toBeDefined();
    // No ground is painted, so no port is put together.
    expect(existsSync(join(folder, 'review', 'highport-wide.png'))).toBe(false);
  }, 180_000);
});
