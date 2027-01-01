import { Color } from 'three';
import type { Class } from '../../lib/flight/registry';
import type { Detail, HullMesh, VisibleDesign } from '../../lib/flight/ship-model';
import { HullBuilder } from '../aurora/mesh';
import { bulkFreighter } from './bulk-freighter';
import { carrier } from './carrier';
import { courier } from './courier';
import { cruiser } from './cruiser';
import { cutter } from './cutter';
import { destroyer } from './destroyer';
import { frigate } from './frigate';
import { hauler } from './hauler';
import { liner } from './liner';
import { magpie } from './magpie';
import { prospector } from './prospector';
import { tanker } from './tanker';
import { quality, type Built, type Ctx } from './kit';

// The yard that builds each class of the registry.
const yards: Record<Class, (c: Ctx) => Built> = {
  Hauler: hauler,
  Courier: courier,
  Tanker: tanker,
  Prospector: prospector,
  'Bulk freighter': bulkFreighter,
  Liner: liner,
  Magpie: magpie,
  Cutter: cutter,
  Frigate: frigate,
  Destroyer: destroyer,
  Cruiser: cruiser,
  Carrier: carrier,
};

// One class hull as loose triangles, the form every view of the class models
// reads: a paint to the triangle, and a normal and a glow to the corner. The
// yard builds it smooth and indexed, and it is unpacked here.
export function classHull(design: VisibleDesign, paint: number, detail: Detail, load: number): HullMesh {
  const b = new HullBuilder();
  const { engines, lights } = yards[design.hull]({
    ...quality(detail),
    b,
    paint,
    battery: design.battery,
    module: design.module,
    racks: load,
    live: design.live,
  });
  const geometry = b.geometry();
  const position = geometry.attributes.position.array,
    normal = geometry.attributes.normal.array,
    tint = geometry.attributes.color.array,
    light = geometry.attributes.glow.array,
    index = geometry.index!.array;
  // Fans and tips leave triangles with no area. They would only cost fill.
  const faces: number[] = [];
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
    const ux = position[b] - position[a],
      uy = position[b + 1] - position[a + 1],
      uz = position[b + 2] - position[a + 2],
      vx = position[c] - position[a],
      vy = position[c + 1] - position[a + 1],
      vz = position[c + 2] - position[a + 2];
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) > 1e-7) faces.push(t);
  }
  const vertices = new Float32Array(faces.length * 9),
    normals = new Float32Array(faces.length * 9),
    glow = new Float32Array(faces.length * 3),
    colors = new Uint32Array(faces.length),
    color = new Color();
  faces.forEach((t, f) => {
    for (let k = 0; k < 3; k++) {
      const i = index[t + k];
      for (let axis = 0; axis < 3; axis++) {
        vertices[f * 9 + k * 3 + axis] = position[i * 3 + axis];
        normals[f * 9 + k * 3 + axis] = normal[i * 3 + axis];
      }
      glow[f * 3 + k] = light[i];
    }
    const i = index[t] * 3;
    colors[f] = color.setRGB(tint[i], tint[i + 1], tint[i + 2]).getHex();
  });
  geometry.dispose();
  return { vertices, colors, normals, glow, engines, lights };
}
