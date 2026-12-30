// Run with node --import tsx scripts/uncharted-pictures.ts [dev server] [options].
// Sends studies of illustrated locations to a temporary directory. By default
// only rooms that still use a 3D render go into the game.
// Start the dev server first. This passes the 3D code on from it to a page, opens
// that page in a browser with a graphics card, and the page sends every picture
// back here. It listens to this computer only.
//
//   --only=highport,occator-bar   only these: a port's arrival view, or one room; `ports` or `rooms` for all of a kind
//   --ports=highport,occator      everything of these ports
//   --review=<folder>             also one sheet for each port and each kind of room, to look at
//   --out=<folder>                override the output root for both rooms and studies
//   --browser=<program>           the browser to start. Left out: CHROME, or a Chromium of Playwright
//   --no-browser                  start none, and say which page to open yourself
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { paintedRooms } from '../src/lib/uncharted/pictures';

const words = process.argv.slice(2);
const option = (name: string) => words.find((word) => word.startsWith('--' + name + '='))?.slice(name.length + 3);
const site = words.find((word) => !word.startsWith('--')) ?? 'http://localhost:3002';
const out = resolve(option('out') ?? 'public/uncharted'),
  studies = option('out') ? out : join(tmpdir(), 'uncharted-studies'),
  review = option('review') && resolve(option('review')!);
const port = Number(process.env.PORT ?? 3991),
  here = `http://localhost:${port}`;

/** The largest a picture may be, in bytes, by the folder it goes to and whether it is the small one. */
const limits: Record<string, number> = { ports: 250_000, rooms: 180_000 };
const sizes = new Map<string, number>();

const page = `<!doctype html><meta charset="utf-8"><title>Taking pictures</title>
<style>body{margin:0;background:#05080d;color:#cde;font:14px system-ui}canvas{display:block}</style><p id="say">Loading</p>
<script type="module">import { take } from '/scripts/uncharted-pictures-page.ts'; take(new URLSearchParams(location.search));</script>`;
const still = `const no = () => {};
export const createHotContext = () => new Proxy({ data: {} }, { get: (all, key) => all[key] ?? no });
export const updateStyle = no, removeStyle = no, injectQuery = (address) => address;`;

let browser: ChildProcess | undefined,
  profile: string | undefined;
async function finish(code: number) {
  browser?.kill();
  server.close();
  if (profile) await rm(profile, { recursive: true, force: true }).catch(() => {});
  process.exit(code);
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? '/', here);
    if (request.method === 'POST' && request.headers.origin === here) {
      const parts: Buffer[] = [];
      for await (const part of request) parts.push(part as Buffer);
      const body = Buffer.concat(parts);
      if (url.searchParams.has('said')) {
        response.writeHead(204).end();
        return void console.log(body.toString());
      }
      if (url.searchParams.has('done')) {
        response.writeHead(204).end();
        const failed = body.toString();
        let heavy = 0,
          all = 0;
        for (const [name, size] of sizes) {
          all += size;
          const limit = name.includes('-small.') ? undefined : limits[name.split('/')[0]];
          if (limit && size > limit) {
            heavy++;
            console.log(`Too heavy: ${name} is ${Math.round(size / 1024)} kB, over ${Math.round(limit / 1024)} kB`);
          }
        }
        console.log(`${sizes.size} files, ${Math.round(all / 1024)} kB in all. Rooms in ${out}/rooms, studies of illustrated locations in ${studies}`);
        if (failed) console.log('Failed: ' + failed);
        return void finish(failed || heavy ? 1 : 0);
      }
      // The page is answered when the file is written, so the last one is on disk before the end.
      const name = url.searchParams.get('name') ?? '';
      const sheet = name.startsWith('review/');
      if (!/^(ports|rooms|review)\/[\w-]+\.webp$/.test(name) || (sheet && !review)) return void response.writeHead(400).end();
      const key = name.slice('rooms/'.length).replace(/(-small)?\.webp$/, '');
      const study = name.startsWith('ports/') || Object.hasOwn(paintedRooms, key);
      const file = sheet ? join(review!, name.slice(7)) : join(study ? studies : out, name);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, body);
      if (!sheet) sizes.set(name, body.length);
      response.writeHead(204).end();
      return void console.log(name, Math.round(body.length / 1024) + ' kB');
    }
    if (url.pathname === '/') return void response.writeHead(200, { 'content-type': 'text/html' }).end(page);
    // An edit to a file must not start the pictures again.
    if (url.pathname === '/@vite/client')
      return void response.writeHead(200, { 'content-type': 'text/javascript' }).end(still);
    // Everything else comes from the dev server: the 3D code, the maps of the worlds.
    const from = await fetch(site + url.pathname + url.search, { headers: { accept: request.headers.accept ?? '*/*' } });
    response.writeHead(from.status, { 'content-type': from.headers.get('content-type') ?? 'text/plain' });
    response.end(Buffer.from(await from.arrayBuffer()));
  } catch (error) {
    console.log('No answer for', request.url, String(error));
    response.writeHead(502).end(String(error));
  }
});

/** A Chromium that Playwright keeps, the newest first. */
function chromium() {
  const caches = [join(homedir(), 'Library/Caches/ms-playwright'), join(homedir(), '.cache/ms-playwright')];
  for (const cache of caches) {
    if (!existsSync(cache)) continue;
    const kept = readdirSync(cache)
      .filter((name) => /^chromium-\d+$/.test(name))
      .sort((a, b) => Number(b.slice(9)) - Number(a.slice(9)));
    for (const name of kept)
      for (const program of [
        'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
        'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
        'chrome-linux/chrome',
        'chrome-linux64/chrome',
      ])
        if (existsSync(join(cache, name, program))) return join(cache, name, program);
  }
}

server.listen(port, '127.0.0.1', async () => {
  const asked = new URLSearchParams();
  for (const name of ['only', 'ports', 'cams']) if (option(name)) asked.set(name, option(name)!);
  if (review) asked.set('review', '1');
  const address = `${here}/?${asked}`;
  const program = words.includes('--no-browser') ? undefined : (option('browser') ?? process.env.CHROME ?? chromium());
  if (!program) return console.log(`Open ${address} in a browser with a graphics card. Pictures go to ${out}`);
  profile = await mkdtemp(join(process.env.TMPDIR ?? tmpdir(), 'uncharted-pictures-'));
  console.log(`Taking pictures from ${site} with ${program}`);
  browser = spawn(
    program,
    [
      '--headless=new',
      '--user-data-dir=' + profile,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--ignore-gpu-blocklist',
      '--enable-unsafe-swiftshader',
      '--window-size=1280,800',
      address,
    ],
    { stdio: 'ignore' },
  );
  browser.on('exit', (code) => {
    if (code) console.log('The browser stopped with ' + code);
  });
});
// Nobody waits for ever: a page that never answers is a failure.
setTimeout(() => {
  console.log('No end after 20 minutes.');
  void finish(1);
}, 20 * 60_000).unref();
process.on('SIGINT', () => void finish(130));
process.on('SIGTERM', () => void finish(143));
