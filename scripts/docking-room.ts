// Run with node --import tsx scripts/docking-room.ts [hull ...].
// Prints the room each Expeditionary Force ship needs about her docking port, in
// metres: ahead of it, behind it, to each side, how much of her stands proud of
// the collar towards the clamp, and how far she reaches away from it. Then it
// names the bays of every star carrier that can take her.
import { existsSync } from 'node:fs';
import { Vector3 } from 'three';
import { exforceFleet as rowsOf } from '../src/engine/exforce-fleet';
import { berth, portFor, portsOf } from '../src/engine/exforce/docking';
import { parked, type ShipModel } from '../src/engine/exforce/model';

const exforceFleet = rowsOf.filter((s) => existsSync(new URL(`../src/engine/exforce/hulls/${s.hull}.ts`, import.meta.url)));
const load = async (hull: string) =>
  ((await import(`../src/engine/exforce/hulls/${hull}.ts`)) as { model: ShipModel }).model;
const asked = process.argv.slice(2);
const hosts = [];
for (const ship of exforceFleet) {
  const { bays } = await load(ship.hull);
  if (bays?.some((b) => b.kind === 'clamp')) hosts.push({ ship, bays: bays.filter((b) => b.kind === 'clamp') });
}
const rows = [['hull', 'metres', 'collar at', 'ahead', 'behind', 'side', 'proud', 'away', 'bays that take her']];
for (const ship of exforceFleet) {
  if (asked.length ? !asked.includes(ship.hull) : ship.category !== 'Ships') continue;
  const mesh = parked(await load(ship.hull)),
    port = portFor(mesh, { kind: 'clamp' }),
    { position } = mesh.attributes;
  const out = new Vector3(...port.out),
    across = out.clone().cross(new Vector3(1, 0, 0)),
    at = new Vector3(...port.at),
    p = new Vector3();
  let [ahead, behind, side, proud, away] = [0, 0, 0, 0, 0];
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).sub(at).multiplyScalar(ship.metres / 400);
    ahead = Math.max(ahead, p.x);
    behind = Math.max(behind, -p.x);
    side = Math.max(side, Math.abs(p.dot(across)));
    proud = Math.max(proud, p.dot(out));
    away = Math.max(away, -p.dot(out));
  }
  const fits = hosts.map(({ ship: host, bays }) => {
    const rests = bays.map((bay) => berth(bay, { mesh, metres: ship.metres }));
    const good = rests.flatMap((r) => ('refused' in r ? [] : [r.reach]));
    const why = rests.find((r) => 'refused' in r);
    return `${host.hull} ${good.length}/${bays.length}${good.length ? ` out ${Math.round(Math.max(...good))}` : why && 'refused' in why ? ` (${why.refused})` : ''}`;
  });
  rows.push([
    ship.hull,
    ship.metres,
    `${Math.round((200 - port.at[0]) * 2.5)}${portsOf(mesh).length ? '' : ' (none drawn)'}`,
    ...[ahead, behind, side, proud, away].map(Math.round),
    fits.join(', '),
  ].map(String));
}
const wide = rows[0].map((_, i) => Math.max(...rows.map((r) => r[i].length)));
for (const r of rows) console.log(r.map((c, i) => c.padEnd(wide[i])).join('  ').trimEnd());
