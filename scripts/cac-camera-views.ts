// Run with node --import tsx scripts/cac-camera-views.ts <output folder> [options].
// Films the flight camera of the CAC view in a fight that is played out: one
// contact sheet for each camera, with the shot, the craft and the seconds on each
// picture. It builds the 3D code itself and opens a browser with a graphics card,
// as bay-views.ts does.
//
//   --exercise=scramble       the fight, by its id in battle-scenarios.ts
//   --camera=Auto,Gun         only these cameras. Left out: all five
//   --from=0 --every=1 --count=24   the moments, in seconds of the fight
//   --flight=Eagle 1          the flight in hand. Left out: the whole wing
//   --launch=eagles           launches this squadron at the start
//   --recall=14               calls everybody home after so many seconds
//   --missile=3               the first of ours with a target lets a missile go after so many seconds
//   --flares=5                and throws flares
//   --craft=super-falcon      this hull for every fighter of ours
//   --guess=3                 no hostile is told yet, and each is somewhere within so many km
//   --size=480x300            of each picture
//   --columns=4               pictures in a row
//   --phone                   with the details of a phone
//   --calm                    for somebody who asked for less motion
//   --speed=1                 seconds of the fight for a second of the camera
//   --browser=<program>       the browser to start. Left out: CHROME, or a Chromium of Playwright
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { build } from 'vite';

const option = (name: string) =>
  process.argv.find((word) => word.startsWith('--' + name + '='))?.slice(name.length + 3);
const number = (name: string, other: number) => Number(option(name) ?? other);
const out = resolve(process.argv[2] ?? 'cac-camera-views');
const ask = {
  exercise: option('exercise') ?? 'scramble',
  cameras: option('camera')?.split(',') ?? ['Auto', 'Beside', 'Gun', 'Target', 'Deck'],
  from: number('from', 0),
  every: number('every', 1),
  count: number('count', 24),
  flight: option('flight'),
  launch: option('launch'),
  recall: option('recall') ? number('recall', 0) : undefined,
  missile: option('missile') ? number('missile', 0) : undefined,
  flares: option('flares') ? number('flares', 0) : undefined,
  craft: option('craft'),
  guess: option('guess') ? number('guess', 0) : undefined,
  size: (option('size') ?? '480x300').split('x').map(Number),
  columns: number('columns', 4),
  phone: process.argv.includes('--phone'),
  calm: process.argv.includes('--calm'),
  speed: number('speed', 1),
};

const made = await mkdtemp(join(process.env.TMPDIR ?? tmpdir(), 'cac-camera-'));
let browser: ChildProcess | undefined;
async function finish(code: number) {
  browser?.kill();
  server.close();
  await rm(made, { recursive: true, force: true }).catch(() => {});
  process.exit(code);
}
await build({
  configFile: false,
  logLevel: 'error',
  publicDir: false,
  resolve: { alias: { '~': resolve('src') } },
  build: {
    outDir: join(made, 'page'),
    emptyOutDir: true,
    minify: false,
    lib: { entry: resolve('scripts/cac-camera-views-page.ts'), formats: ['es'], fileName: 'page' },
  },
});
const types: Record<string, string> = {
  '.js': 'text/javascript',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};
const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  if (request.method === 'POST') {
    const parts: Buffer[] = [];
    for await (const part of request) parts.push(part as Buffer);
    const body = Buffer.concat(parts),
      name = url.searchParams.get('name') ?? '';
    if (/^[\w-]+\.jpg$/.test(name)) {
      await mkdir(out, { recursive: true });
      await writeFile(join(out, name), body);
      console.log(join(out, name));
    } else if (body.length) console.log(body.toString());
    response.writeHead(204).end();
    if (url.searchParams.has('done')) void finish(body.length ? 1 : 0);
    return;
  }
  if (url.pathname === '/')
    return void response
      .writeHead(200, { 'content-type': 'text/html' })
      .end(
        `<!doctype html><meta charset="utf-8"><script type="module">import { take } from '/page.js'; take(${JSON.stringify(ask)});</script>`,
      );
  // The code that was built, or a picture of a world.
  for (const folder of [join(made, 'page'), resolve('public')]) {
    const file = join(folder, url.pathname);
    if (!file.startsWith(folder) || !existsSync(file)) continue;
    return void response
      .writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' })
      .end(await readFile(file));
  }
  response.writeHead(404).end();
});
/** A Chromium that Playwright keeps, the newest first. */
function chromium() {
  for (const cache of [join(homedir(), 'Library/Caches/ms-playwright'), join(homedir(), '.cache/ms-playwright')]) {
    if (!existsSync(cache)) continue;
    const kept = readdirSync(cache).filter((n) => /^chromium-\d+$/.test(n));
    for (const name of kept.sort((a, b) => Number(b.slice(9)) - Number(a.slice(9))))
      for (const program of [
        'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
        'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
        'chrome-linux/chrome',
        'chrome-linux64/chrome',
      ])
        if (existsSync(join(cache, name, program))) return join(cache, name, program);
  }
}
server.listen(0, '127.0.0.1', () => {
  const program = option('browser') ?? process.env.CHROME ?? chromium(),
    address = server.address();
  if (!program || !address || typeof address === 'string') {
    console.log('No browser to draw with.');
    return void finish(1);
  }
  browser = spawn(
    program,
    [
      '--headless=new',
      '--user-data-dir=' + join(made, 'profile'),
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--ignore-gpu-blocklist',
      '--enable-unsafe-swiftshader',
      '--window-size=1280,800',
      'http://127.0.0.1:' + address.port + '/',
    ],
    { stdio: 'ignore' },
  );
});
setTimeout(() => {
  console.log('No end after 3 minutes.');
  void finish(1);
}, 3 * 60_000).unref();
