// Run with node --import tsx scripts/exforce-views.ts <output directory> <hull ...> [view ...] [state=<id>] [dock=<bay>:<ship> ...].
// Draws Expeditionary Force hulls on one sheet each: from off the port bow and
// from under the starboard quarter, then square-on from port, from above, from
// the bow and from the stern. A hull is the name of its file in
// src/engine/exforce/hulls, such as kristang-frigate. Name a view (quarter,
// under, port, top, bow, stern, rear, close1, close2) to get that one alone and
// larger. `close1` and `close2` are the two close views the model file names.
// Clamps, and the ships a state holds, are drawn with the hull. `dock` puts any
// ship in any bay, and the view `bay` looks at the last one put there.
// Every muzzle is checked: nothing ahead of it, and a gun just behind it.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DoubleSide, Euler, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Vector3, type BufferGeometry } from 'three';
import { exforceFleet, exforceShip } from '../src/engine/exforce-fleet';
import { clampMesh, dock, joined, type Grip } from '../src/engine/exforce/docking';
import { aboard, muzzlesOf, parked, type Pose, type ShipModel, type State } from '../src/engine/exforce/model';
import { paint, png, views as square, type View } from './model-views';

const oblique = (azimuth: number, elevation: number): View => {
  const toward = new Vector3(
    Math.cos(elevation) * Math.cos(azimuth),
    Math.cos(elevation) * Math.sin(azimuth),
    Math.sin(elevation),
  );
  const right = new Vector3(0, 0, 1).cross(toward).normalize();
  return { toward, right, up: toward.clone().cross(right) };
};
const views: Record<string, View> = {
  ...square,
  quarter: oblique(0.62, 0.5),
  under: oblique(-2.5, -0.42),
  rear: oblique(2.6, 0.45),
};
// The page's camera. Azimuth 0 looks from starboard, and a quarter turn (1.57)
// from ahead of the bow. Polar is the angle down from straight above.
const posed = ([, , , azimuth, polar]: Pose) => oblique(azimuth - Math.PI / 2, Math.PI / 2 - polar);

type Picture = ReturnType<typeof paint>;
function sheet(rows: Picture[][], gap = 10) {
  const width = Math.max(...rows.map((r) => r.reduce((w, p) => w + p.width + gap, gap))),
    height = rows.reduce((h, r) => h + Math.max(...r.map((p) => p.height)) + gap, gap);
  const rgb = new Uint8Array(width * height * 3).fill(26);
  let top = gap;
  for (const row of rows) {
    let left = gap;
    for (const p of row) {
      for (let y = 0; y < p.height; y++)
        rgb.set(p.rgb.subarray(y * p.width * 3, (y + 1) * p.width * 3), ((top + y) * width + left) * 3);
      left += p.width + gap;
    }
    top += Math.max(...row.map((p) => p.height)) + gap;
  }
  return png(width, height, rgb);
}

const [folder, ...asked] = process.argv.slice(2);
const known = [...Object.keys(views), 'close1', 'close2', 'bay'];
const angles = asked.filter((a) => known.includes(a)),
  state = asked.find((a) => a.startsWith('state='))?.slice(6),
  extra = asked.filter((a) => a.startsWith('dock=')).map((a) => a.slice(5).split(':') as [string, string]),
  hulls = asked.filter((a) => !known.includes(a) && !/^(state|dock)=/.test(a));
if (!folder || !hulls.length)
  throw new Error(
    'Usage: node --import tsx scripts/exforce-views.ts <output directory> <hull ...> [view ...] [state=<id>] [dock=<bay>:<ship> ...]',
  );
await mkdir(folder, { recursive: true });
for (const name of hulls) {
  const { model } = (await import(`../src/engine/exforce/hulls/${name}.ts`)) as { model: ShipModel };
  const chosen = model.states?.find((s) => s.id === state);
  const bare: BufferGeometry = (chosen?.geometry ?? model.geometry)();
  const mesh = await manned(name, model, chosen, bare);
  const shine = model.skin?.gloss ?? 1;
  const target = new Mesh(mesh, new MeshBasicMaterial({ side: DoubleSide }));
  const guns = muzzlesOf(bare);
  const blocked = guns.filter(([gx, gy, gz]) => {
    const origin = new Vector3(gx + 0.2, gy, gz),
      ray = new Raycaster(origin, new Vector3(1, 0, 0), 0.04);
    if (ray.intersectObject(target).length) return true;
    ray.set(origin, new Vector3(-1, 0, 0));
    return !((ray.intersectObject(target)[0]?.distance ?? 9) < 4);
  });
  const take = (view: View, scale: number) => paint(mesh, view, [], scale, 10, shine, 0.008);
  const tag = chosen ? `${name}-${chosen.id}` : name;
  if (angles.length)
    for (const angle of angles) {
      const pose = angle === 'close1' ? model.close[0].pose : angle === 'close2' ? model.close[1].pose : angle === 'bay' ? beside(name, model, chosen) : undefined;
      // A close view is a cut from the whole picture, about the point it looks at.
      const view = pose ? posed(pose) : views[angle];
      const scale = pose ? Math.min(18, 2600 / pose[5]) : 7;
      const picture = take(view, scale);
      await writeFile(join(folder, `${tag}-${angle}.png`), pose ? cut(picture, mesh, view, pose, scale) : png(picture.width, picture.height, picture.rgb));
    }
  else
    await writeFile(
      join(folder, `${tag}.png`),
      sheet([
        [take(views.quarter, 3.9), take(views.under, 3.9)],
        [take(views.port, 3.9), take(views.top, 3.9)],
        [take(views.bow, 3.9), take(views.stern, 3.9), take(views.rear, 3.2)],
      ]),
    );
  mesh.computeBoundingBox();
  const { min, max } = mesh.boundingBox!;
  console.log(
    `${tag}: ${bare.index!.count / 3} triangles${mesh === bare ? '' : `, ${mesh.index!.count / 3} with clamps and guests`}, x ${min.x.toFixed(2)} to ${max.x.toFixed(2)}, y ${min.y.toFixed(2)} to ${max.y.toFixed(2)}, z ${min.z.toFixed(2)} to ${max.z.toFixed(2)}, ${guns.length - blocked.length} of ${guns.length} muzzles clear`,
  );
  for (const [x, y, z] of blocked) console.log(`  blocked muzzle at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`);
  for (const [i, [y, z, , x = -200]] of model.drives.entries())
    if (x < min.x - 6 || y > max.y || z > max.z || z < min.z) console.log(`  drive halo ${i + 1} stands off the hull`);
  mesh.dispose();
}

// Off the bow of the guest and a little above her bay, close enough to see the
// clamp on her collar.
function beside(name: string, model: ShipModel, state: State | undefined): Pose {
  const [id, ship] = extra.at(-1) ?? Object.entries(aboard(model, state).docked)[0] ?? [];
  const bay = aboard(model, state).bays.find((b) => b.id === id);
  if (!bay || !ship) throw new Error('The view `bay` needs dock=<bay>:<ship>.');
  const out = new Vector3(...bay.out),
    ahead = new Vector3(...bay.ahead),
    long = (400 * exforceShip(ship)!.metres) / exforceFleet.find((s) => s.hull === name)!.metres;
  const from = out.clone().cross(ahead);
  if (from.z < 0) from.negate();
  from.addScaledVector(ahead, 0.9).addScaledVector(out, 0.12).normalize();
  return [...bay.at, Math.atan2(from.y, from.x) + Math.PI / 2, Math.acos(from.z), 1.5 * long] as Pose;
}

// The hull with her clamps on, and with every ship and craft this state holds.
async function manned(name: string, model: ShipModel, state: State | undefined, bare: BufferGeometry) {
  const host = exforceFleet.find((s) => s.hull === name)!,
    { bays, docked } = aboard(model, state),
    pieces = [{ mesh: bare, matrix: new Matrix4() }],
    grips = new Map<string, Grip>();
  const guest = async (id: string) => {
    const row = exforceShip(id)!;
    const theirs = (await import(`../src/engine/exforce/hulls/${row.hull}.ts`)) as { model: ShipModel };
    return { mesh: parked(theirs.model), metres: row.metres };
  };
  for (const [id, ship] of [...Object.entries(docked).filter(([id]) => !extra.some(([e]) => e === id)), ...extra]) {
    const bay = bays.find((b) => b.id === id);
    if (!bay) throw new Error(`${name} has no bay ${id}.`);
    const other = await guest(ship),
      rest = dock(bay, host.metres, other);
    if ('refused' in rest) console.log(`  ${ship} does not fit ${id}: ${rest.refused}`);
    else {
      grips.set(id, rest);
      pieces.push({ mesh: other.mesh, matrix: rest.matrix });
    }
  }
  for (const { ship, at, roll = 0, yaw = 0 } of state?.cargo ?? []) {
    const other = await guest(ship),
      scale = other.metres / host.metres;
    pieces.push({
      mesh: other.mesh,
      matrix: new Matrix4()
        .makeTranslation(...at)
        .multiply(new Matrix4().makeRotationFromEuler(new Euler(roll, 0, yaw, 'ZYX')))
        .multiply(new Matrix4().makeScale(scale, scale, scale)),
    });
  }
  if (model.clamp && bays.some((b) => b.kind === 'clamp'))
    pieces.push({ mesh: clampMesh(model.clamp, bays, host.metres, grips), matrix: new Matrix4() });
  return pieces.length > 1 ? joined(pieces) : bare;
}

function cut(p: Picture, hull: BufferGeometry, view: View, [x, y, z, , , distance]: Pose, scale: number) {
  const { position } = hull.attributes;
  const point = new Vector3();
  let left = Infinity,
    top = -Infinity;
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    left = Math.min(left, point.dot(view.right));
    top = Math.max(top, point.dot(view.up));
  }
  point.set(x, y, z);
  // The camera sees 0.69 of its distance from top to bottom.
  const half = Math.round((0.345 * distance * scale) / 2),
    wide = Math.round(half * 1.6);
  const cx = Math.round(((point.dot(view.right) - left + 10) * scale) / 2),
    cy = Math.round(((top + 10 - point.dot(view.up)) * scale) / 2);
  const rgb = new Uint8Array(wide * 2 * half * 2 * 3).fill(23);
  for (let v = 0; v < half * 2; v++)
    for (let u = 0; u < wide * 2; u++) {
      const px = cx - wide + u,
        py = cy - half + v;
      if (px < 0 || py < 0 || px >= p.width || py >= p.height) continue;
      rgb.set(p.rgb.subarray((py * p.width + px) * 3, (py * p.width + px) * 3 + 3), (v * wide * 2 + u) * 3);
    }
  return png(wide * 2, half * 2, rgb);
}
