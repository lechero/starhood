import { mkdtemp, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { askFirst } from '../../scripts/keep-pictures';
import { unchanged } from '../../scripts/keep-pictures-server';

let folder = '';
beforeAll(async () => void (folder = await mkdtemp(join(tmpdir(), 'pictures-'))));
afterAll(() => rm(folder, { recursive: true }));

/** Asks for a file the way the server does, and tells what went back. */
async function ask(file: string, has?: string) {
  const headers = new Map<string, unknown>([['Content-Length', 3]]);
  const answer = {
    statusCode: 200,
    ended: false,
    setHeader: (name: string, value: unknown) => void headers.set(name, value),
    removeHeader: (name: string) => void headers.delete(name),
    end: () => void (answer.ended = true),
  };
  const sent = await unchanged({ headers: { 'if-none-match': has } }, answer, file, await stat(file));
  return { sent, status: answer.statusCode, ended: answer.ended, headers };
}

it('knows the server file of the plugin that is installed', () => {
  const plugin = new URL('../../node_modules/@solidjs/vite-plugin/dist/node-entry.mjs', import.meta.url);
  const server = askFirst(readFileSync(plugin, 'utf8'));
  expect(server).toContain('await unchanged(req, res, file, stats)');
  expect(server).not.toContain('max-age=0');
  expect(askFirst('another server')).toBeUndefined();
});

it('sends a picture once, and says it is the same one the next time', async () => {
  const file = join(folder, 'moon.webp');
  await writeFile(file, 'one');
  const first = await ask(file);
  expect(first).toMatchObject({ sent: false, status: 200, ended: false });
  expect(first.headers.get('Cache-Control')).toContain('stale-while-revalidate');
  const tag = String(first.headers.get('ETag'));

  const again = await ask(file, `"another", ${tag}`);
  expect(again).toMatchObject({ sent: true, status: 304, ended: true });
  expect(again.headers.has('Content-Length')).toBe(false);

  // A new build copies the same picture: it still counts as the same.
  await utimes(file, new Date(), new Date(Date.now() + 5000));
  expect((await ask(file, tag)).status).toBe(304);
  await writeFile(file, 'two');
  expect((await ask(file, tag)).status).toBe(200);
});

it('has every other file asked for each time', async () => {
  const file = join(folder, 'stars.bin');
  await writeFile(file, 'abc');
  const { headers } = await ask(file);
  expect(headers.get('Cache-Control')).toBe('public, max-age=0, must-revalidate');
  expect((await ask(file, String(headers.get('ETag')))).status).toBe(304);
});
