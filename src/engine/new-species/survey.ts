import { Quaternion, Vector3, type BufferGeometry } from 'three';
import { partById } from '../../lib/fitting/components';
import { faults, frameOf } from '../../lib/fitting/hardpoints';
import { barrels, drawn, seat, unitsPerMetre } from '../fitting/mount';
import { partModel } from '../fitting/parts';
import type { SizeRow } from '../fleet-table';
import { rayTree } from '../ray-tree';
import { shipOrbit } from '../ship-transit';
import { slice } from '../station-slice';
import { orbitOf, type HullSpec } from './spec';

// The checks every hull passes, for the views script and for the tests: her
// size against the ladder, her mounts on her plating, her muzzles clear and
// her loadout inside the rule. Each problem comes back as one sentence.
// `bow` is where she begins, 200 units ahead of the middle on all but the
// rare hull that is taller than she is long.
export function outlineOf(mesh: BufferGeometry, bow = 200): HullSpec['outline'] {
  return Array.from({ length: 11 }, (_, i) => {
    const x = i === 0 ? bow - 0.8 : i === 10 ? 0.8 - bow : bow - (i * bow) / 5 + 0.03;
    return slice(mesh, x).map((v) => Math.round(v / 0.4)) as [number, number, number];
  });
}

export function survey(size: SizeRow<string>, mesh: BufferGeometry, spec: HullSpec) {
  const { frame, standard } = frameOf(size.name, size.metres, spec.mounts, partById);
  const problems = faults(frame, standard, partById);
  const scale = unitsPerMetre(size.metres);

  mesh.computeBoundingBox();
  const { min, max } = mesh.boundingBox!;
  const bow = (200 * (size.deep ?? size.metres)) / size.metres;
  if (Math.abs(max.x - bow) > 0.05 || Math.abs(min.x + bow) > 0.05)
    problems.push(`The hull runs from ${min.x.toFixed(2)} to ${max.x.toFixed(2)} and not from ${-bow} to ${bow}.`);
  const across = { beam: (max.y - min.y) / scale, height: (max.z - min.z) / scale };
  for (const key of ['beam', 'height'] as const)
    if (Math.abs(across[key] / size[key] - 1) > 0.06)
      problems.push(`The ${key} is ${across[key].toFixed(1)} m and the table says ${size[key]} m.`);

  const hit = rayTree(mesh);
  const seen = frame.hardpoints.filter(drawn);
  for (const point of seen) {
    const at = new Vector3(...point.at),
      up = new Vector3(...point.up),
      side = new Vector3(...point.facing).cross(up);
    // From just above the mount, straight down to the plating.
    const lift = Math.max(2, 6 * scale);
    const depth = hit(at.clone().addScaledVector(up, lift), up.clone().negate(), lift * 3);
    const slack = Math.max(0.3, 0.9 * scale);
    const off = depth === undefined ? undefined : depth - lift;
    // A fixed gun may lie sunk in a trench or stand in its cradle.
    const loose = point.mount === 'fixed' ? Math.max(3, 9 * scale) : slack;
    // A gun along the spine lies inside the hull, with plating on every side of it.
    const buried =
      point.mount === 'fixed' &&
      [up, up.clone().negate(), side, side.clone().negate()].every((way) => hit(at, way, 200) !== undefined);
    if (off === undefined && buried) continue;
    if (off === undefined) problems.push(`${point.id}: no plating under the mount.`);
    else if (Math.abs(off) > loose)
      problems.push(`${point.id}: ${Math.abs(off).toFixed(2)} units ${off > 0 ? 'above' : 'below'} the plating.`);
  }
  for (const { point, part, at, facing } of barrels(frame, standard)) {
    // A turret that is part of the hull was shaped with her.
    if (point.builtIn && point.mount === 'turret') continue;
    const muzzle = new Vector3(...at),
      ahead = new Vector3(...facing);
    if (hit(muzzle.clone().addScaledVector(ahead, 0.02), ahead) !== undefined)
      problems.push(`${point.id}: the hull is in front of the muzzle.`);
    if (point.mount !== 'turret') continue;
    // Swing the barrel through its arc, level with its deck.
    const base = seat(point, scale);
    for (const local of partModel(part, point.mount).muzzles) {
      const reach = Math.hypot(local[0], local[1]);
      const arc = Math.min(180, point.arc ?? 120),
        lead = Math.atan2(local[1], local[0]);
      const fouled: number[] = [];
      for (let step = -6; step <= 6; step++) {
        const a = ((step / 6) * arc * Math.PI) / 180 + lead;
        const from = new Vector3(0, 0, local[2]).applyMatrix4(base),
          to = new Vector3(reach * Math.cos(a), reach * Math.sin(a), local[2]).applyMatrix4(base);
        const way = to.clone().sub(from),
          far = way.length();
        if (hit(from, way.normalize(), far) !== undefined) fouled.push(Math.round((step / 6) * arc));
      }
      if (fouled.length) {
        problems.push(`${point.id}: the barrel meets the hull at ${fouled.join(', ')} degrees of its arc.`);
        break;
      }
    }
  }
  const outline = outlineOf(mesh, bow);
  if (spec.outline.length !== 11) problems.push('The outline needs 11 rows.');
  spec.outline.forEach((row, i) => {
    if (row.some((v, k) => Math.abs(v - outline[i][k]) > 4))
      problems.push(`Outline row ${i} is [${row.join(', ')}] and the mesh gives [${outline[i].join(', ')}].`);
  });
  for (const [y, z, , x = spec.lips] of spec.drives) {
    // Looking forward from astern, every drive has to be on the ship.
    const from = new Vector3(-240, y, z);
    if (hit(from, new Vector3(1, 0, 0)) === undefined) problems.push(`No hull ahead of the drive at y ${y}, z ${z}.`);
    if (x < -bow - 1) problems.push(`The drive at y ${y}, z ${z} is behind the hull.`);
  }
  for (const { label, pose } of spec.views) {
    // From where the page puts the camera, nothing of hers may stand before
    // what the view is named after. A little may, where it lies in a recess.
    const [x, y, z, azimuth, polar, distance] = orbitOf(pose);
    const back = new Vector3(0, 0, 1).applyQuaternion(shipOrbit(azimuth, polar, new Quaternion()));
    const far = hit(new Vector3(x, y, z).addScaledVector(back, distance), back.negate(), distance * 0.65);
    if (far !== undefined) problems.push(`"${label}": the hull hides it.`);
  }
  const { position, normal, glow } = mesh.attributes;
  for (const [name, { array }] of Object.entries({ position, normal, glow }))
    if (!array.every(Number.isFinite)) problems.push(`The ${name} of the mesh has broken numbers.`);
  if (!(glow.array as Float32Array).some((v) => v > 0)) problems.push('Nothing on the hull is lit.');
  return { problems, frame, standard, outline, triangles: mesh.index!.count / 3, across };
}
