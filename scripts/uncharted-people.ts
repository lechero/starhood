// Run with node --import tsx scripts/uncharted-people.ts
// Takes 3D studies for comparison with the painted portraits. Writes <id>.webp,
// 512 × 640, and <id>-small.webp, a round 96 × 96 with nothing outside the circle.
// The looks are in src/engine/uncharted/people/looks.ts.
//
// Start the dev server first. This passes the 3D code on from it to a page of
// its own, opens that page in a Chromium without a window, and the page sends
// every picture back here. It listens to this computer only, and stops when
// the last picture has come.
//
//   --out=<folder>             defaults to temporary storage to protect the paintings
//   --only=odile-brandt,agent   these people only
//   --site=http://127.0.0.1:3017 where the dev server is (default http://localhost:3000)
//   --review=<folder>           where the sheets to look at go (default: a folder in the temp directory)
//   --turns                     also a sheet of everybody from both sides, to look for loose parts
//   --rough=1.6                 a coarser net, for a quick look
//   --no-browser                open the address yourself, in a browser with a graphics card
//   PORT=3992                   the port of this page, BROWSER=<path> another Chromium
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';


const args = process.argv.slice(2),
  flag = (name: string) => args.find((a) => a === '--' + name || a.startsWith('--' + name + '='))?.split('=').slice(1).join('=');
const has = (name: string) => args.includes('--' + name);
const site = flag('site') ?? 'http://localhost:3000',
  folder = resolve(flag('out') ?? join(tmpdir(), 'uncharted-people', 'studies')),
  review = resolve(flag('review') ?? join(tmpdir(), 'uncharted-people')),
  port = Number(process.env.PORT ?? 3992),
  here = `http://localhost:${port}`,
  /** The card asks for less than 60 KB a picture. */
  LIMIT = 60_000;
await mkdir(folder, { recursive: true });
await mkdir(review, { recursive: true });

const asked = new URLSearchParams();
if (flag('only')) asked.set('ids', flag('only')!);
if (flag('rough')) asked.set('rough', flag('rough')!);
if (has('turns')) asked.set('turns', '1');
const address = `${here}/?${asked}`;

const page = `<!doctype html><meta charset="utf-8"><title>Taking portraits</title>
<style>body{margin:0;background:#050810;color:#cde;font:14px system-ui}canvas{display:block}</style><p id="say">Loading</p>
<script type="module">import { take } from '/scripts/uncharted-people-page.ts'; take(new URLSearchParams(location.search));</script>`;
const still = `const no = () => {};
export const createHotContext = () => new Proxy({ data: {} }, { get: (all, key) => all[key] ?? no });
export const updateStyle = no, removeStyle = no, injectQuery = (address) => address;`;

const sizes = new Map<string, number>();
let browser: ChildProcess | undefined,
  profile: string | undefined;
async function finish(failed?: string) {
  browser?.kill();
  if (profile) await rm(profile, { recursive: true, force: true }).catch(() => {});
  const large = [...sizes].filter(([, size]) => size >= LIMIT);
  for (const [name, size] of large) console.error(`${name} is ${Math.round(size / 1024)} kB: over the limit of 60`);
  if (failed) console.error(failed);
  else console.log(`${sizes.size} pictures in ${folder}. Sheets to look at in ${review}`);
  process.exit(failed || large.length ? 1 : 0);
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? '/', here);
    if (request.method === 'POST' && request.headers.origin === here) {
      const name = url.searchParams.get('name') ?? '';
      if (!/^[\w-]+\.(webp|png|json)$/.test(name)) return void response.writeHead(400).end();
      const parts: Buffer[] = [];
      for await (const part of request) parts.push(part as Buffer);
      const body = Buffer.concat(parts),
        own = url.searchParams.get('to') !== 'review';
      response.writeHead(204).end();
      if (name === 'done.json') return void finish();
      if (name === 'failed.json') return void finish('The page failed: ' + body.toString());
      await writeFile(join(own ? folder : review, name), body);
      if (own) sizes.set(name, body.length);
      console.log(name, Math.round(body.length / 1024) + ' kB');
      return;
    }
    if (url.pathname === '/') return void response.writeHead(200, { 'content-type': 'text/html' }).end(page);
    // An edit to a file must not start the pictures again.
    if (url.pathname === '/@vite/client')
      return void response.writeHead(200, { 'content-type': 'text/javascript' }).end(still);
    // Everything else comes from the dev server.
    const from = await fetch(site + url.pathname + url.search, { headers: { accept: request.headers.accept ?? '*/*' } });
    response.writeHead(from.status, { 'content-type': from.headers.get('content-type') ?? 'text/plain' });
    response.end(Buffer.from(await from.arrayBuffer()));
  } catch (error) {
    console.error(request.url, String(error));
    response.writeHead(502).end(String(error));
  }
});

/** The newest Chromium that Playwright has put on this computer. */
function chromium() {
  if (process.env.BROWSER) return process.env.BROWSER;
  const cache = [join(homedir(), 'Library/Caches/ms-playwright'), join(homedir(), '.cache/ms-playwright')].find(existsSync);
  if (!cache) return undefined;
  const builds = readdirSync(cache)
    .filter((name) => /^chromium-\d+$/.test(name))
    .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
  for (const build of builds)
    for (const path of [
      'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
      'chrome-mac/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
      'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
      'chrome-linux/chrome',
    ])
      if (existsSync(join(cache, build, path))) return join(cache, build, path);
}

server.listen(port, '127.0.0.1', async () => {
  const path = has('no-browser') ? undefined : chromium();
  if (!path) return void console.log(`Open ${address} in a browser with a graphics card. Pictures go to ${folder}`);
  profile = await mkdtemp(join(tmpdir(), 'uncharted-people-'));
  browser = spawn(
    path,
    ['--headless=new', '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars', '--window-size=900,900', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', address],
    { stdio: 'ignore' },
  );
  browser.on('exit', (code) => {
    if (code) void finish('The browser stopped with code ' + code);
  });
  console.log(`Taking portraits at ${address}`);
});
// Nobody waits for ever for a page that never answers.
setTimeout(() => void finish('No end after 30 minutes'), 30 * 60_000).unref();
