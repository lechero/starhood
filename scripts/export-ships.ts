// Run with node --import tsx scripts/export-ships.ts <output directory>.
// The game uses the editable source meshes directly, without a GLB download.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Color } from 'three';
import { classes, displayDesign, registry } from '../src/lib/flight/registry';
import { shipModel, type HullMesh } from '../src/lib/flight/ship-model';

function glb(name: string, model: HullMesh) {
  // Index per paint, and per normal where the hull is smooth, so each panel
  // keeps its colour and each curve its shading. Convert simulation Z-up into
  // glTF Y-up, preserving the forward axis (+X).
  const indices: number[] = [],
    positions: number[] = [],
    normals: number[] = [],
    colors: number[] = [];
  const smooth = model.normals;
  const vertices = new Map<string, number>(),
    tone = new Color();
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < model.vertices.length; i += 3) {
    const c = model.colors[Math.floor(i / 9)];
    const p = [model.vertices[i], model.vertices[i + 2], -model.vertices[i + 1]];
    const n = smooth ? [smooth[i], smooth[i + 2], -smooth[i + 1]] : [];
    const key = p.join('/') + '/' + c + '/' + n.map((v) => v.toFixed(3)).join('/');
    let index = vertices.get(key);
    if (index === undefined) {
      index = vertices.size;
      vertices.set(key, index);
      p.forEach((v, j) => {
        min[j] = Math.min(min[j], v);
        max[j] = Math.max(max[j], v);
      });
      positions.push(...p);
      if (smooth) {
        const length = Math.hypot(...n) || 1;
        normals.push(...n.map((v) => v / length));
      }
      tone.setHex(c);
      colors.push(Math.round(tone.r * 255), Math.round(tone.g * 255), Math.round(tone.b * 255), 255);
    }
    indices.push(index);
  }
  const wide = vertices.size > 65535;
  const chunks = [
    Buffer.from(new Float32Array(positions).buffer),
    Buffer.from(colors),
    ...(smooth ? [Buffer.from(new Float32Array(normals).buffer)] : []),
    Buffer.from((wide ? new Uint32Array(indices) : new Uint16Array(indices)).buffer),
  ];
  const last = chunks.length - 1;
  const data = Buffer.concat(chunks);
  const bufferViews = chunks.map((block, i) => ({
    buffer: 0,
    byteLength: block.length,
    byteOffset: chunks.slice(0, i).reduce((n, b) => n + b.length, 0),
    target: i === last ? 34963 : 34962,
  }));
  const descriptor = {
    asset: { version: '2.0', generator: 'Starhood · Sol ship registry 2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [
      { name, mesh: 0, children: model.engines.map((_, i) => i + 1) },
      ...model.engines.map((y, i) => ({ name: 'Nozzle ' + (i + 1), translation: [-118, 0, -y] })),
    ],
    meshes: [
      {
        name,
        primitives: [
          { attributes: { POSITION: 0, COLOR_0: 1, ...(smooth ? { NORMAL: 2 } : {}) }, indices: last, material: 0 },
        ],
      },
    ],
    materials: [
      { name: 'Hull panels', doubleSided: true, pbrMetallicRoughness: { metallicFactor: 0.32, roughnessFactor: 0.59 } },
    ],
    buffers: [{ byteLength: data.length }],
    bufferViews,
    accessors: [
      { bufferView: 0, componentType: 5126, count: vertices.size, type: 'VEC3', min, max },
      { bufferView: 1, componentType: 5121, normalized: true, count: vertices.size, type: 'VEC4' },
      ...(smooth ? [{ bufferView: 2, componentType: 5126, count: vertices.size, type: 'VEC3' }] : []),
      {
        bufferView: last,
        componentType: wide ? 5125 : 5123,
        count: indices.length,
        type: 'SCALAR',
        min: [0],
        max: [vertices.size - 1],
      },
    ],
  };
  const block = (type: number, buf: Buffer, fill: number) => {
    const n = Math.ceil(buf.length / 4) * 4,
      b = Buffer.alloc(n + 8, fill);
    b.writeUInt32LE(n, 0);
    b.writeUInt32LE(type, 4);
    buf.copy(b, 8);
    return b;
  };
  const json = block(0x4e4f534a, Buffer.from(JSON.stringify(descriptor)), 32);
  const binary = block(0x004e4942, data, 0);
  const header = Buffer.alloc(12);
  header.write('glTF');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + json.length + binary.length, 8);
  return Buffer.concat([header, json, binary]);
}
const dir = process.argv[2] ?? 'dist/ships';
await mkdir(dir, { recursive: true });
const manifest = [];
for (const hull of classes) {
  const spec = registry[hull];
  // Every merchant carries its hold where it shows, so each has a loaded
  // variant. A warship's hold is zero.
  for (const load of spec.hold ? [0, spec.hold] : [0]) {
    const design = displayDesign(hull, load);
    const model = shipModel(design, spec.paint, 'display');
    const file = hull.toLowerCase().replaceAll(' ', '-') + (load ? '-loaded' : '') + '.glb';
    const bytes = glb(hull, model);
    await writeFile(join(dir, file), bytes);
    manifest.push({ file, design, triangles: model.colors.length, bytes: bytes.length, ...spec });
  }
}
await writeFile(join(dir, 'registry.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(manifest.length + ' models in ' + dir);
