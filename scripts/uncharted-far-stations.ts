// Run with node --import tsx scripts/uncharted-far-stations.ts.
// Takes the small picture of every station of the five ports beyond the belt, each over its own
// world, for the course picker and the list of shuttle runs. The stations inside Jupiter have
// theirs from the encyclopedia. It builds the 3D code itself and opens a browser to draw with:
// CHROME, or a Chromium of Playwright.
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'vite';

const out = resolve('public/uncharted/ports/stations');
const made = await mkdtemp(join(process.env.TMPDIR ?? tmpdir(), 'uncharted-far-stations-'));
let browser: ChildProcess | undefined;
async function finish(code: number) {
  browser?.kill();
  server.close();
  await rm(made, { recursive: true, force: true }).catch(() => {});
  process.exit(code);
}
await build({ configFile: false, logLevel: 'error', publicDir: false, resolve: { alias: { '~': resolve('src') } }, build: { outDir: join(made, 'page'), emptyOutDir: true, lib: { entry: resolve('scripts/uncharted-far-stations-page.ts'), formats: ['es'], fileName: 'page' } } });
const code = await readFile(join(made, 'page/page.js'));
await mkdir(out, { recursive: true });
const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  if (request.method === 'POST') {
    const parts: Buffer[] = [];
    for await (const part of request) parts.push(part as Buffer);
    const body = Buffer.concat(parts), name = url.searchParams.get('name') ?? '';
    if (/^[\w-]+\.webp$/.test(name)) {
      await writeFile(join(out, name), body);
      console.log(name, Math.round(body.length / 102.4) / 10 + ' kB');
    } else if (body.length) console.log(body.toString());
    response.writeHead(204).end();
    if (url.searchParams.has('done')) void finish(body.length ? 1 : 0);
  } else if (url.pathname === '/page.js') response.writeHead(200, { 'content-type': 'text/javascript' }).end(code);
  else if (/^\/worlds\/[\w-]+\.webp$/.test(url.pathname)) response.writeHead(200, { 'content-type': 'image/webp' }).end(await readFile('public' + url.pathname));
  else response.writeHead(200, { 'content-type': 'text/html' }).end(`<!doctype html><meta charset="utf-8"><script type="module">import { take } from '/page.js'; take();</script>`);
});
/** A Chromium that Playwright keeps, the newest first. */
function chromium() {
  for (const cache of [join(homedir(), 'Library/Caches/ms-playwright'), join(homedir(), '.cache/ms-playwright')]) {
    if (!existsSync(cache)) continue;
    for (const name of readdirSync(cache).filter((n) => /^chromium-\d+$/.test(n)).sort((a, b) => Number(b.slice(9)) - Number(a.slice(9))))
      for (const program of ['chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium', 'chrome-linux/chrome', 'chrome-linux64/chrome'])
        if (existsSync(join(cache, name, program))) return join(cache, name, program);
  }
}
server.listen(0, '127.0.0.1', () => {
  const program = process.env.CHROME ?? chromium(), address = server.address();
  if (!program || !address || typeof address === 'string') { console.log('No browser to draw with.'); return void finish(1); }
  browser = spawn(program, ['--headless=new', '--user-data-dir=' + join(made, 'profile'), '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--window-size=1280,800', 'http://127.0.0.1:' + address.port + '/'], { stdio: 'ignore' });
});
setTimeout(() => { console.log('No end after 3 minutes.'); void finish(1); }, 3 * 60_000).unref();
