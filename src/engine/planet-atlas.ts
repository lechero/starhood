import { RepeatWrapping, SRGBColorSpace, Texture, type SphereGeometry } from 'three';
import type { Body } from '../lib/astro/types';
import { globeMap, planetMap } from '../lib/astro/planet-map';
import { unpack, type Picture } from './picture';

/** An unpacked picture as a texture. It is let go with the texture. */
function textureOf(picture: Picture) {
  const texture = new Texture(picture);
  if ('close' in picture) {
    // It was turned while it was unpacked.
    texture.flipY = false;
    texture.addEventListener('dispose', () => picture.close());
  }
  texture.needsUpdate = true;
  return texture;
}

export function prepareMap(texture: Texture, color = true) {
  if (color) texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// Fetch detail only when the globe is resolved. Keep an overview on hand
// for zooming back out. Late loads must never overwrite a later approach.
export function surfaceMaps(id: string, fallback: Texture, wake: () => void, terrain = true) {
  const mapOf = terrain ? globeMap : planetMap;
  const overview = mapOf(id, true);
  const large = mapOf(id);
  const slopes = !terrain
    ? null
    : id === 'moon'
      ? '/moon-slopes.webp'
      : ['mars', 'psyche', 'pallas', 'callisto', 'titania', 'triton', 'pluto', 'charon'].includes(id)
        ? '/worlds/' + id + '-slopes.webp'
        : null;
  // A map that does not come leaves the one before it in place.
  const load = (url: string, come: (texture: Texture) => void) => void unpack(url).then((picture) => come(textureOf(picture)), () => {});
  const surface = { value: prepareMap(fallback) };
  const slopeMap = { value: null as Texture | null };
  const relief = { value: false };
  let detail = false,
    disposed = false,
    version = 0;
  let base = fallback;
  if (overview)
    load(overview, (texture) => {
      if (disposed) return texture.dispose();
      if (surface.value === base) surface.value = texture;
      base.dispose();
      base = prepareMap(texture);
      wake();
    });
  function release() {
    version++;
    if (surface.value !== base) surface.value.dispose();
    surface.value = base;
    slopeMap.value?.dispose();
    slopeMap.value = null;
    relief.value = false;
  }
  return {
    surface,
    slopeMap,
    relief,
    resolve(visible: boolean) {
      if (detail === visible || !large || large === overview) return;
      detail = visible;
      if (!visible) return release();
      const request = ++version;
      load(large, (texture) => {
        if (disposed || request !== version) return texture.dispose();
        surface.value = prepareMap(texture);
        wake();
      });
      if (slopes)
        load(slopes, (texture) => {
          if (disposed || request !== version) return texture.dispose();
          slopeMap.value = prepareMap(texture, false);
          relief.value = true;
          wake();
        });
    },
    dispose() {
      disposed = true;
      release();
      base.dispose();
    },
  };
}

// Preserve the nominal radius in the propagator. Only the displayed
// terrain departs from a sphere. Coordinates use Three's Y polar axis.
const shapes: Record<string, [number, number, number, number]> = {
  ceres: [1.025, 0.95, 1.025, 0.003],
  vesta: [1.1, 0.87, 1.06, 0.023],
  pallas: [1.08, 0.91, 1.02, 0.024],
  psyche: [1.26, 0.78, 1.045, 0.055],
};
export function shapeSurface(body: Body, geometry: SphereGeometry) {
  const shape = shapes[body.id];
  if (!shape) return;
  const [a, b, c, amplitude] = shape;
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const basin = body.id === 'vesta' ? 0.08 * Math.exp(-14 * (1 + y)) : 0;
    const r =
      1 -
      basin +
      amplitude *
        (Math.sin(7 * x + 3 * z) * Math.cos(5 * y - 3 * x) +
          0.45 * Math.sin(16 * y + 7 * x) * Math.sin(11 * z) +
          0.16 * Math.sin(35 * z + 13 * x));
    p.setXYZ(i, a * r * x, b * r * y, c * r * z);
  }
  geometry.computeVertexNormals();
  // UVs split the meridian into two rows of vertices. Join their normals.
  const normals = geometry.getAttribute('normal');
  const { widthSegments: w, heightSegments: h } = geometry.parameters;
  for (let i = 0; i <= w; i++) {
    normals.setXYZ(i, 0, 1, 0);
    normals.setXYZ(h * (w + 1) + i, 0, -1, 0);
  }
  for (let j = 1; j < h; j++) {
    const left = j * (w + 1),
      right = left + w;
    const x = normals.getX(left) + normals.getX(right),
      y = normals.getY(left) + normals.getY(right),
      z = normals.getZ(left) + normals.getZ(right);
    const length = Math.hypot(x, y, z) || 1;
    for (const i of [left, right]) normals.setXYZ(i, x / length, y / length, z / length);
  }
}
