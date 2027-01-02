// Run with node --import tsx scripts/bay-views.ts <output folder> [options].
// Films the weapons bays on the test bed, or on a craft that has some: one
// sheet for each module, with a picture for each moment. It builds the 3D code
// itself and opens a browser with a graphics card, as uncharted-hulls.ts does.
//
//   --craft=super-falcon      a craft in place of the test bed
//   --only=bay-rack,bay-lance only these modules. Left out: all eight
//   --at=0,0.5,2,3.4          the moments, in seconds of the timeline. Left out: nine that tell the story
//   --doors=fold              these doors on every bay
//   --bay=bed-flank           this bay. Left out: the first that the module fits
//   --size=480x300            of each picture
//   --stand=in | out          one camera for all pictures
//   --columns=3               pictures in a row
//   --plain                   in the paint of the Tactical view
//   --calm                    for somebody who asked for less motion
//   --browser=<program>       the browser to start. Left out: CHROME, or a Chromium of Playwright
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import { craftBays } from '../src/lib/fitting/components/craft-bays';

const option = (name: string) =>
  process.argv.find((word) => word.startsWith('--' + name + '='))?.slice(name.length + 3);
const out = resolve(process.argv[2] ?? 'bay-views');
const ask = {
  craft: option('craft') ?? '',
  modules: option('only')?.split(',') ?? craftBays.map((p) => p.id),
  moments: (option('at') ?? '0,0.55,1.4,2.1,2.8,3.4,4,4.7,6.9').split(',').map(Number),
  doors: option('doors'),
  bay: option('bay'),
  size: (option('size') ?? '480x300').split('x').map(Number),
  plain: process.argv.includes('--plain'),
  calm: process.argv.includes('--calm'),
  stand: option('stand'),
  columns: option('columns') && Number(option('columns')),
};

const made = await mkdtemp(join(process.env.TMPDIR ?? tmpdir(), 'bay-views-'));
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
  build: {
    outDir: join(made, 'page'),
    emptyOutDir: true,
    minify: false,
    lib: { entry: resolve('scripts/bay-views-page.ts'), formats: ['es'], fileName: 'page' },
  },
});
const code = await readFile(join(made, 'page/page.js'));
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
  } else if (url.pathname === '/page.js') response.writeHead(200, { 'content-type': 'text/javascript' }).end(code);
  else
    response
      .writeHead(200, { 'content-type': 'text/html' })
      .end(
        `<!doctype html><meta charset="utf-8"><script type="module">import { take } from '/page.js'; take(${JSON.stringify(ask)});</script>`,
      );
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
