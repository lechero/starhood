import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { afterAll, describe, expect, it } from 'vitest';
import { figureCanvas, figureOf, fillerOf, paintings, postOf, propOf } from './port-kit';
import { misplaced, solidBox } from './port-kit-check';
import { webpHeader } from './webp-header';

type Box = [number, number, number, number];
const post = postOf('core', 'bar');
const keeper = figureOf('agent');
const boots = figureCanvas.height - figureCanvas.clear;

/** The alpha of a picture with one box in it, filled to some clearness. */
function drawn(width: number, height: number, [left, top, right, bottom]: Box, alpha = 255) {
  const pixels = new Uint8Array(width * height);
  for (let y = top; y < bottom; y++) pixels.fill(alpha, y * width + left, y * width + right);
  return pixels;
}

describe('how a painting stands on its canvas', () => {
  it('is told from its solid part, not its shadow', () => {
    expect(solidBox(drawn(20, 10, [3, 2, 9, 7]), 20)).toEqual([3, 2, 9, 7]);
    expect(solidBox(drawn(20, 10, [3, 2, 9, 7], 60), 20)).toBeUndefined();
  });

  it('is right for a post and a filler on the ground line, at any size of master', () => {
    for (const one of [post, fillerOf('core')]) {
      expect(misplaced(one, drawn(768, 768, [70, 250, 698, 700]), 768)).toBeUndefined();
      expect(misplaced(one, drawn(1536, 1536, [140, 500, 1396, 1400]), 1536)).toBeUndefined();
    }
  });

  it('is wrong for a post that floats, told in the pixels of the template', () => {
    expect(misplaced(post, drawn(768, 768, [70, 250, 698, 650]), 768)).toMatch(/floats above the ground line: solid down to 650, and the line is at 700/);
    expect(misplaced(fillerOf('core'), drawn(1536, 1536, [140, 500, 1396, 1300]), 1536)).toMatch(/solid down to 650/);
  });

  it('is right for a figure in the middle with its boots on the line, and wrong otherwise', () => {
    expect(misplaced(keeper, drawn(200, 480, [62, 4, 138, boots]), 200)).toBeUndefined();
    expect(misplaced(keeper, drawn(200, 480, [62, 4, 138, 440]), 200)).toMatch(/boots at 440, and they stand at 472/);
    expect(misplaced(keeper, drawn(200, 480, [62, 4, 138, 480]), 200)).toMatch(/boots at 480/);
    expect(misplaced(keeper, drawn(200, 480, [2, 4, 78, boots]), 200)).toMatch(/off centre: its middle is 40 of 200/);
  });

  it('is not asked of a prop', () => {
    expect(misplaced(propOf('pods'), drawn(384, 384, [0, 0, 90, 200]), 384)).toBeUndefined();
  });

  it('is right for every picture that ships', async () => {
    const wrong: string[] = [];
    for (const one of paintings().filter((p) => p.clear)) {
      const { data, info } = await sharp(join('public', one.file)).ensureAlpha().extractChannel('alpha').raw().toBuffer({ resolveWithObject: true });
      const fault = misplaced(one, data, info.width);
      if (fault) wrong.push(one.file + ' ' + fault);
    }
    expect(wrong).toEqual([]);
  });
});

describe('scripts/uncharted-kit.ts', () => {
  const folder = mkdtempSync(join(tmpdir(), 'uncharted-kit-test-'));
  afterAll(() => rmSync(folder, { recursive: true, force: true }));
  const out = (file: string) => join(folder, 'out', file);

  async function master(name: string, width: number, height: number, body: string) {
    const file = join(folder, 'masters', name + '.png');
    mkdirSync(dirname(file), { recursive: true });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width * 2}" height="${height * 2}">${body}</svg>`;
    await sharp(Buffer.from(svg)).png().toFile(file);
  }
  const kit = (only: string) => spawnSync(process.execPath,
    ['--import', 'tsx', 'scripts/uncharted-kit.ts', '--from=' + join(folder, 'masters'), '--out=' + join(folder, 'out'), '--only=' + only],
    { encoding: 'utf8' });

  it('sizes good masters and writes the same bytes twice', async () => {
    await master('posts/core-bar', 768, 768, '<rect x="70" y="250" width="628" height="449" fill="#F2E8D5"/><rect x="304" y="400" width="160" height="299" fill="#FFB765"/>');
    await master('keepers/agent', 200, 480, '<rect x="62" y="60" width="76" height="412" fill="#6FB3FF"/><circle cx="100" cy="34" r="30" fill="#E8B796"/>');
    const first = kit('posts/core-bar,keepers/agent');
    expect(first.stderr).toBe('');
    expect(first.status).toBe(0);
    const size = (file: string) => webpHeader(readFileSync(out(file)));
    expect(size('posts/core-bar.webp')).toEqual({ width: 768, height: 768, clear: true });
    expect(size('posts/core-bar-small.webp')).toEqual({ width: 384, height: 384, clear: true });
    expect(size('keepers/agent.webp')).toEqual({ width: 200, height: 480, clear: true });
    expect(size('keepers/agent-small.webp')).toEqual({ width: 100, height: 240, clear: true });
    const before = readFileSync(out('posts/core-bar.webp'));
    expect(before.length).toBeLessThanOrEqual(post.limit);
    expect(kit('posts/core-bar').status).toBe(0);
    expect(readFileSync(out('posts/core-bar.webp')).equals(before)).toBe(true);
  }, 60_000);

  it('refuses a floating post by name and writes nothing for it', async () => {
    await master('posts/core-jobs', 768, 768, '<rect x="70" y="250" width="628" height="400" fill="#F2E8D5"/>');
    const refused = kit('posts/core-jobs');
    expect(refused.status).not.toBe(0);
    expect(refused.stderr).toMatch(/core-jobs\.png: floats above the ground line: solid down to 650/);
    expect(existsSync(out('posts/core-jobs.webp'))).toBe(false);
  }, 60_000);
});
