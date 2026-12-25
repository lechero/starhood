// Run with node --import tsx scripts/pictures.ts <output directory> [dev server].
// Takes pictures of ships and peoples as the encyclopedia shows them. Start the
// dev server first, then this, then open the page it names in a browser with a
// graphics card. It passes the 3D code on from the dev server, and the page
// sends every picture back here. It listens to this computer only.
//
// The address says what to take:
//   ?ids=tns-valor,tns-thanatos&w=960&h=600        one file for each
//   ?ids=all-ships&w=480&h=300&sheet=5             one sheet, five across
//   ?ids=all-people&cut=200                       cut out, 200 pixels to the meter
//   ?ids=all-people&cut=400&turn=3.5              the same from behind, to look at
//   ?ids=index&w=720&h=480&small=180              the small pictures of the list
//   &shot=1 picks the first close look, &detail=Scale the scale view, and
//   &pose=0,0,0,0.6,1,200 looks at a place from an azimuth, polar and distance.
//   &awake=0 lets a ship go dark, and &look picks one of her other looks: hurt
//   after a battle, company-1 her first company, look-1 her first other shape.
//   &detail=Docking shows her usual guest, &beside=tns-valor another one, and
//   &approach says how far in the guest is: 0 is far out and 1 is docked.
import { createServer } from 'node:http';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const [folder, site = 'http://localhost:3002'] = process.argv.slice(2);
if (!folder) throw new Error('Usage: node --import tsx scripts/pictures.ts <output directory> [dev server]');
await mkdir(folder, { recursive: true });
const port = Number(process.env.PORT ?? 3999),
  here = `http://localhost:${port}`;
const page = `<!doctype html><meta charset="utf-8"><title>Taking pictures</title>
<style>body{margin:0;background:#05080d;color:#cde;font:14px system-ui}canvas{display:block}</style><p id="say">Loading</p>
<script type="module">import { take } from '/scripts/pictures-page.ts'; take(new URLSearchParams(location.search));</script>`;

const still = `const no = () => {};
export const createHotContext = () => new Proxy({ data: {} }, { get: (all, key) => all[key] ?? no });
export const updateStyle = no, removeStyle = no, injectQuery = (address) => address;`;
createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', here);
  if (request.method === 'POST' && request.headers.origin === here) {
    const name = url.searchParams.get('name') ?? '';
    if (!/^[\w-]+\.(webp|png|json)$/.test(name)) return void response.writeHead(400).end();
    const parts: Buffer[] = [];
    for await (const part of request) parts.push(part as Buffer);
    await writeFile(join(folder, name), Buffer.concat(parts));
    console.log(name, Math.round(Buffer.concat(parts).length / 1024) + ' kB');
    return void response.writeHead(204).end();
  }
  if (url.pathname === '/') return void response.writeHead(200, { 'content-type': 'text/html' }).end(page);
  // An edit to a file must not start the pictures again.
  if (url.pathname === '/@vite/client')
    return void response.writeHead(200, { 'content-type': 'text/javascript' }).end(still);
  // Everything else comes from the dev server, so that the page may start its workers.
  const from = await fetch(site + url.pathname + url.search, { headers: { accept: request.headers.accept ?? '*/*' } });
  response.writeHead(from.status, { 'content-type': from.headers.get('content-type') ?? 'text/plain' });
  response.end(Buffer.from(await from.arrayBuffer()));
}).listen(port, '127.0.0.1', () =>
  console.log(`Open ${here}/?ids=all-ships&sheet=5 . Pictures go to ${resolve(folder)}`),
);
