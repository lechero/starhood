import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  type Texture,
} from 'three';
import { pictureOf } from './textures';

interface Painted {
  dust: ImageData;
  stars: { size: number; positions: Float32Array; colors: Float32Array }[];
}
let painted: Painted | undefined;
let painting: Generator<void> | undefined;

/** The sky is one picture, whoever looks at it. It is painted once and kept, in
 * parts, so that a page which is still opening can answer in between. */
export function* paintSky(): Generator<void> {
  painting ??= paint();
  // Another view may finish it while this one waits its turn.
  while (!painted) {
    try {
      painting.next();
    } catch (error) {
      painting = undefined;
      throw error;
    }
    yield;
  }
}

function* paint(): Generator<void> {
  let seed = 793;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#03050d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Overlapping wisps along a tilted dust band. Generate once, outside the frame loop.
  for (let i = 0; i < 5400; i++) {
    if (i && i % 1350 === 0) yield;
    const x = random() * canvas.width;
    const t = (x * Math.PI) / 1024;
    const band = 480 + 162 * Math.sin(t * 2) + 40 * Math.sin(6 * t);
    const y = band + (random() + random() + random() - 1.5) * 114;
    const r = 3 + random() ** 3 * 130;
    const color = i % 3 ? (Math.sin(t * 5) > 0 ? '45,81,144' : '90,63,148') : '0,1,7';
    const paint = (centre: number) => {
      const halo = ctx.createRadialGradient(centre, y, 0, centre, y, r);
      halo.addColorStop(0, 'rgba(' + color + ',0.055)');
      halo.addColorStop(1, 'rgba(' + color + ',0)');
      ctx.fillStyle = halo;
      ctx.fillRect(centre - r, y - r, 2 * r, 2 * r);
    };
    paint(x);
    if (x < r) paint(x + canvas.width);
    if (x + r > canvas.width) paint(x - canvas.width);
  }
  yield;
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < image.data.length; i += 4) {
    const grain = 0.18 + random() * 0.1;
    image.data[i] = 2 + image.data[i] * grain;
    image.data[i + 1] = 3 + image.data[i + 1] * grain;
    image.data[i + 2] = 7 + image.data[i + 2] * grain;
  }
  yield;

  const palette = ['#e1edff', '#adc6ff', '#fff0d9', '#b6dfff'].map((hex) => new Color(hex));
  const stars = [1.65, 2.9, 5].map((size, layer) => {
    const count = [22000, 5100, 600][layer];
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const tint = new Color();
    for (let i = 0; i < count; i++) {
      const z = random() * 2 - 1;
      const a = random() * 2 * Math.PI;
      const r = Math.sqrt(1 - z * z);
      positions.set([r * Math.cos(a) * 60, z * 60, r * Math.sin(a) * 60], i * 3);
      tint
        .copy(palette[i % palette.length])
        .multiplyScalar(0.18 + 0.82 * random())
        .toArray(colors, i * 3);
    }
    return { size, positions, colors };
  });
  painted = { dust: image, stars };
}

/**
 * An illustrative distant sky. It turns with the camera, with no parallax,
 * and fades out as the real, selectable neighbourhood comes into view.
 */
export function createSky(dot: Texture, pixelRatio: number) {
  if (!painted) for (const _ of paintSky());
  const { dust, stars } = painted!;
  const group = new Group();
  const texture = pictureOf(dust);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  const dome = new Mesh(
    new SphereGeometry(80, 48, 32),
    new MeshBasicMaterial({ map: texture, side: BackSide, depthWrite: false, depthTest: false }),
  );
  dome.renderOrder = -10;
  group.add(dome);

  const fields = stars.map(({ size, positions, colors }) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    const points = new Points(
      geometry,
      new PointsMaterial({
        map: dot,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        size: size * (pixelRatio > 1 ? 0.9 : 1),
        sizeAttenuation: false,
      }),
    );
    points.renderOrder = -9;
    group.add(points);
    return points;
  });
  return {
    group,
    setOpacity(value: number) {
      dome.material.color.setScalar(0.1 + 0.9 * value);
      fields.forEach((f, i) => {
        f.material.opacity = value * [0.48, 0.7, 0.96][i];
      });
    },
    dispose() {
      texture.dispose();
      for (const mesh of [dome, ...fields]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
