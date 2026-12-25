import {
  Box3,
  Data3DTexture,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  RedFormat,
  UnsignedByteType,
  Vector3,
  type Material,
  type Object3D,
} from 'three';

// A coarse solid map of a hull. The finish reads it to darken trenches, the
// feet of towers and the space between two wings, which no lamp gets into.

export type Hollows = {
  map: Data3DTexture;
  /** The corner of the map and its size, in the units of the root, and one cell of it. */
  lo: Vector3;
  size: Vector3;
  cell: number;
  /** Whether space lies open at so many cells above a place on the hull. */
  open: (at: Vector3, up: Vector3, cells: number) => boolean;
};
const LONG = 256;

/** Maps what a model wears of one material, in the space of its root. */
export function hollows(root: Object3D, skin: Material): Hollows {
  root.updateMatrixWorld(true);
  const home = root.matrixWorld.clone().invert(),
    pieces: { p: ArrayLike<number>; index?: ArrayLike<number>; at: Matrix4 }[] = [];
  const lo = new Vector3(Infinity, Infinity, Infinity),
    hi = new Vector3(-Infinity, -Infinity, -Infinity),
    box = new Box3();
  root.traverse((mesh) => {
    if (!(mesh instanceof Mesh) || mesh.material !== skin) return;
    const here = home.clone().multiply(mesh.matrixWorld);
    for (let i = 0; i < (mesh instanceof InstancedMesh ? mesh.count : 1); i++) {
      const at = here.clone();
      if (mesh instanceof InstancedMesh) {
        const own = new Matrix4();
        mesh.getMatrixAt(i, own);
        at.multiply(own);
      }
      pieces.push({ p: mesh.geometry.getAttribute('position').array, index: mesh.geometry.index?.array, at });
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      box.copy(mesh.geometry.boundingBox!).applyMatrix4(at);
      lo.min(box.min);
      hi.max(box.max);
    }
  });
  const room = 0.035 * Math.max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z);
  lo.subScalar(room);
  hi.addScalar(room);
  const cell = Math.max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z) / LONG;
  // Every side halves evenly a few times, so that the coarser maps line up.
  const [nx, ny, nz] = (['x', 'y', 'z'] as const).map((a) =>
    Math.min(LONG, Math.ceil((hi[a] - lo[a]) / cell / 16) * 16),
  );
  const solid = new Uint8Array(nx * ny * nz);
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (const { p, index, at } of pieces) {
    const count = index ? index.length : p.length / 3;
    for (let t = 0; t < count; t += 3) {
      const [i, j, k] = [0, 1, 2].map((n) => 3 * (index ? index[t + n] : t + n));
      a.set(p[i], p[i + 1], p[i + 2])
        .applyMatrix4(at)
        .sub(lo)
        .divideScalar(cell);
      b.set(p[j], p[j + 1], p[j + 2])
        .applyMatrix4(at)
        .sub(lo)
        .divideScalar(cell)
        .sub(a);
      c.set(p[k], p[k + 1], p[k + 2])
        .applyMatrix4(at)
        .sub(lo)
        .divideScalar(cell)
        .sub(a);
      const m = Math.max(1, Math.ceil(b.length() / 0.7)),
        n = Math.max(1, Math.ceil(c.length() / 0.7));
      for (let i = 0; i <= m; i++)
        for (let j = 0; j <= n; j++) {
          const u = i / m,
            v = j / n;
          if (u + v > 1.0001) break;
          const x = Math.floor(a.x + b.x * u + c.x * v),
            y = Math.floor(a.y + b.y * u + c.y * v),
            z = Math.floor(a.z + b.z * u + c.z * v);
          solid[x + nx * (y + ny * z)] = 255;
        }
    }
  }
  // Space runs in from the edges of the map. What it cannot reach is inside the hull.
  const open = new Uint8Array(solid.length),
    line = new Int32Array(solid.length);
  let end = 0;
  const reach = (i: number) => {
    if (open[i] || solid[i]) return;
    open[i] = 1;
    line[end++] = i;
  };
  reach(0);
  for (let next = 0; next < end; next++) {
    const i = line[next],
      x = i % nx,
      y = Math.floor(i / nx) % ny,
      z = Math.floor(i / nx / ny);
    if (x) reach(i - 1);
    if (x < nx - 1) reach(i + 1);
    if (y) reach(i - nx);
    if (y < ny - 1) reach(i + nx);
    if (z) reach(i - nx * ny);
    if (z < nz - 1) reach(i + nx * ny);
  }
  for (let i = 0; i < solid.length; i++) solid[i] = open[i] ? 0 : 255;
  const map = new Data3DTexture(solid, nx, ny, nz);
  map.format = RedFormat;
  map.type = UnsignedByteType;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.generateMipmaps = true;
  map.unpackAlignment = 1;
  map.needsUpdate = true;
  const free = (at: Vector3, up: Vector3, cells: number) => {
    const [x, y, z] = (['x', 'y', 'z'] as const).map((a) => Math.floor((at[a] - lo[a]) / cell + up[a] * cells));
    return x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz || !solid[x + nx * (y + ny * z)];
  };
  return { map, lo, size: new Vector3(nx, ny, nz).multiplyScalar(cell), cell, open: free };
}
