import {
  CanvasTexture,
  LinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
  type Mesh,
  type Object3D,
  type ShaderMaterial,
} from 'three';

import { fbm } from './noise';
import type { Body } from '../lib/astro/types';

/**
 * Procedural surfaces. These are stand-ins that make rotation and banding
 * readable without shipping any image assets; they are not maps of the real
 * bodies. Each is generated the first time its body is large enough on screen.
 */

type Rgb = [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function seedFrom(text: string): number {
  let h = 2166136261;
  for (let k = 0; k < text.length; k++) h = Math.imul(h ^ text.charCodeAt(k), 16777619);
  return h >>> 0;
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const darken = (c: Rgb, f: number): Rgb => [c[0] * f, c[1] * f, c[2] * f];

const WIDTH = 512;
const HEIGHT = 256;

export function makeSurfaceTexture(body: Body, width = WIDTH): Texture {
  const height = width / 2;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(width, height);
  const data = image.data;

  const seed = seedFrom(body.id);
  const base = hexToRgb(body.color);
  const second = body.color2 ? hexToRgb(body.color2) : darken(base, 0.62);
  const white: Rgb = [245, 247, 250];

  for (let py = 0; py < height; py++) {
    const v = py / height;
    const lat = Math.abs(v - 0.5) * 2; // 0 at the equator, 1 at a pole
    for (let px = 0; px < width; px++) {
      const u = px / width;
      let c: Rgb;
      switch (body.look) {
        case 'star': {
          const heat = fbm(u, v, 18, 9, seed, 6);
          const granules = fbm(u, v, 152, 74, seed + 3, 3);
          c = mix([255, 110, 10], [255, 255, 205], clamp01(heat * 1.1 + granules - 0.42));
          break;
        }
        case 'banded': {
          const wobble = fbm(u, v, 6, 5, seed, 4) - 0.5;
          const band = 0.5 + 0.5 * Math.sin(v * 48 + wobble * 2.1 + (seed % 7));
          const fine = fbm(u, v, 24, 40, seed + 77, 3) - 0.5;
          c = mix(base, second, clamp01(band * band * 0.95 + fine * 0.65));
          break;
        }
        case 'cloudy': {
          const swirl = fbm(u + fbm(u, v, 3, 3, seed + 5, 3) * 0.12, v, 4, 9, seed, 5);
          c = mix(second, base, clamp01(swirl * 1.5 - 0.2));
          break;
        }
        case 'icy': {
          const cracks = fbm(u, v, 10, 22, seed, 5);
          const patch = fbm(u, v, 3, 3, seed + 31, 3);
          c = mix(base, second, clamp01((cracks - 0.5) * 1.4 + (patch - 0.5) * 0.9 + 0.2));
          break;
        }
        case 'terra': {
          const land = fbm(u, v, 5, 4, seed, 6);
          const height = clamp01((land - 0.52) * 9);
          const dry = fbm(u, v, 8, 7, seed + 11, 3);
          const ground = mix(second, [156, 132, 92], clamp01(dry * 1.6 - 0.5 + (1 - lat) * 0.2));
          c = mix(base, ground, height);
          const ice = clamp01((lat - 0.8 + (fbm(u, v, 9, 6, seed + 3, 3) - 0.5) * 0.15) * 14);
          c = mix(c, white, ice);
          const cloud = fbm(u + 0.37, v, 7, 9, seed + 99, 5);
          c = mix(c, white, clamp01((cloud - 0.56) * 5) * 0.75);
          break;
        }
        default: {
          // 'rocky': mottled highlands and maria with a scatter of craters.
          const terrain = fbm(u, v, 7, 5, seed, 6);
          const pits = fbm(u, v, 40, 26, seed + 53, 2);
          c = mix(second, base, clamp01(terrain * 1.7 - 0.35));
          c = darken(c, 0.82 + 0.3 * pits);
        }
      }
      const o = (py * width + px) * 4;
      data[o] = c[0];
      data[o + 1] = c[1];
      data[o + 2] = c[2];
      data[o + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

/** Radial brightness and opacity of a ring system, inner edge at u = 0. */
export function makeRingTexture(color: string): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(512, 1);
  const [r, g, b] = hexToRgb(color);
  for (let px = 0; px < 512; px++) {
    const u = px / 511;
    // Loosely Saturn: a faint inner ring, a dense bright middle, a gap, an outer ring.
    let density = u < 0.28 ? 0.22 : u < 0.69 ? 0.92 : u < 0.76 ? 0.04 : 0.62;
    density *= 0.78 + 0.22 * Math.sin(u * 190) * Math.sin(u * 53 + 1.3);
    density *= clamp01(u * 40) * clamp01((1 - u) * 40);
    const o = px * 4;
    const shade = 0.72 + 0.28 * density;
    image.data[o] = r * shade;
    image.data[o + 1] = g * shade;
    image.data[o + 2] = b * shade;
    image.data[o + 3] = 255 * clamp01(density);
  }
  ctx.putImageData(image, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  return texture;
}

/** Rings like those of Uranus: coal-dark threads with nothing between them, and the last one the widest. `at` is where each lies, from the inner edge to the outer. */
export function makeThinRings(at: number[]): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(1024, 1);
  for (let px = 0; px < 1024; px++) {
    let density = 0.07;
    at.forEach((place, i) => {
      const last = i === at.length - 1, middle = 8 + place * 1000;
      density = Math.max(density, (last ? 0.95 : 0.6) * clamp01((last ? 16 : 7) - Math.abs(px - middle)));
    });
    image.data.set([186, 198, 208, 255 * clamp01(density)], px * 4);
  }
  ctx.putImageData(image, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  return texture;
}

/** Soft round dot, used for particles and star glow. `core` is the fully opaque fraction of the radius. */
export function makeGlowTexture(core = 0.1): Texture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(core, 'rgba(255,255,255,0.95)');
  g.addColorStop(Math.min(0.99, core + 0.25), 'rgba(255,255,255,0.28)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Pictures that come out the same every time are painted once and kept. */
const kept = new Map<string, ImageData>();
function once(name: string, paint: () => ImageData) {
  let image = kept.get(name);
  if (!image) kept.set(name, (image = paint()));
  return image;
}
/** A picture of plain pixels. Safari now and then hands over an empty one from a canvas that was painted a while ago. */
export function pictureOf(image: ImageData): Texture {
  const picture = new Texture(image);
  picture.needsUpdate = true;
  return picture;
}

/** Limb darkening and a ragged corona, painted in the plane facing the observer. */
export const makeCorona = (size = 768): Texture => pictureOf(paintCorona(size));
export const paintCorona = (size = 768) => once('corona/' + size, () => corona(size));
function corona(size: number) {
  const image = new ImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - size / 2;
      const dy = y - size / 2;
      const r = Math.hypot(dx, dy) * 12 / size;
      const u = Math.atan2(dy, dx) / (Math.PI * 2);
      const ray = fbm(u, r, 96, 7, 17, 4);
      const t = Math.max(0, r - 1);
      const strength = 1.6 * Math.exp(-t * 13) * ray + 0.37 * Math.exp(-t * 2.6) + 0.16 * Math.exp(-t * 0.84);
      const i = (y * size + x) * 4;
      image.data[i] = 255;
      image.data[i + 1] = 95 + 108 * Math.exp(-t * 6);
      image.data[i + 2] = 24 + 55 * Math.exp(-t * 20);
      image.data[i + 3] = 255 * strength * clamp01(6 - r);
    }
  }
  return image;
}

/** A translucent illustrative cloud deck above the static Blue Marble surface. */
export const makeCloudTexture = (): Texture => pictureOf(paintClouds());
export const paintClouds = () => once('clouds', clouds);
function clouds() {
  const image = new ImageData(WIDTH, HEIGHT);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const u = x / WIDTH;
      const v = y / HEIGHT;
      const wind = fbm(u, v, 12, 6, 82, 4) - 0.5;
      const cover = fbm(u + wind * 0.1, v + wind * 0.17, 18, 19, 203, 5);
      const alpha = clamp01((cover - 0.49) * 3.8) * clamp01(Math.sin(Math.PI * v) * 2);
      const i = (y * WIDTH + x) * 4;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
      image.data[i + 3] = 180 * alpha;
    }
  }
  return image;
}

/** Every picture that something in the scene wears. */
export function picturesIn(scene: Object3D) {
  const pictures = new Set<Texture>();
  scene.traverse((part) => {
    const worn = (part as Mesh).material ?? [];
    for (const material of Array.isArray(worn) ? worn : [worn]) {
      const uniforms = (material as ShaderMaterial).uniforms ?? {};
      for (const value of [...Object.values(material), ...Object.values(uniforms).map((u) => u.value)])
        if (value instanceof Texture && value.image) pictures.add(value);
    }
  });
  return pictures;
}
