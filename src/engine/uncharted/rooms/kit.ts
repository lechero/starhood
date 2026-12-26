import {
  CanvasTexture,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type Material,
  type Texture,
} from 'three';
import type { Emblem } from '../../../data/encyclopedia/emblem';
import { Parts } from '../../outposts/parts';

// What every room of a port town is built with. A room is a small set: one
// wall, one counter and a few things that say what the place is. Metres, Z
// up, as the outposts are built. The wall stands at Y = DEPTH and the camera
// looks at it along +Y from the open side.
//
// The lower left of the picture is kept clear: the keeper's portrait is laid
// over the counter there.

export const DEPTH = 6;
export const HEIGHT = 4.4;
/** Where the camera stands, and what it looks at. */
export const EYE = { at: [0, -4, 1.7], look: [0, DEPTH, 1.72], fov: 40 } as const;

export const hex = (ink: string) => parseInt(ink.slice(1), 16);
export const css = (tone: number) => '#' + tone.toString(16).padStart(6, '0');
/** A tone made darker or lighter: 0.5 is half as bright, 1.5 half again. */
export function shade(tone: number, by: number) {
  const part = (shift: number) => Math.max(0, Math.min(255, Math.round(((tone >> shift) & 255) * by)));
  return (part(16) << 16) | (part(8) << 8) | part(0);
}

/** Numbers that come out the same each time, so a room is drawn the same each time. */
export function dice(seed: number) {
  let state = seed >>> 0;
  return () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
}

/** A window in the wall: where its middle is, and how wide and high it is. */
export interface Opening {
  x: number;
  z: number;
  wide: number;
  high: number;
}

export type Pen = CanvasRenderingContext2D;
/** A picture drawn by hand on a canvas, `grain` pixels to the metre. */
export function painted(wide: number, high: number, draw: (pen: Pen, w: number, h: number) => void, grain = 240) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(wide * grain);
  canvas.height = Math.round(high * grain);
  const pen = canvas.getContext('2d')!;
  draw(pen, canvas.width, canvas.height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** An owner's emblem in its own colour, on a dark plate. */
export function emblemPlate(emblem: Emblem, ink: string, plate = '#0b131d') {
  return painted(1, 1, (pen, w) => {
    pen.fillStyle = plate;
    pen.fillRect(0, 0, w, w);
    pen.strokeStyle = ink;
    pen.globalAlpha = 0.55;
    pen.lineWidth = w * 0.018;
    pen.strokeRect(w * 0.05, w * 0.05, w * 0.9, w * 0.9);
    pen.globalAlpha = 1;
    // The emblem is drawn in a box of 64.
    pen.translate(w * 0.16, w * 0.16);
    pen.scale((w * 0.68) / 64, (w * 0.68) / 64);
    for (const [d, tone = 'full'] of emblem) {
      const path = new Path2D(d);
      if (tone === 'line') {
        pen.strokeStyle = ink;
        pen.lineWidth = 4.3;
        pen.lineCap = pen.lineJoin = 'round';
        pen.stroke(path);
        continue;
      }
      pen.fillStyle = tone === 'cut' ? plate : ink;
      pen.globalAlpha = tone === 'half' ? 0.45 : 1;
      pen.fill(path, 'evenodd');
      pen.globalAlpha = 1;
    }
  });
}

/** The set as it is built: what stands in the room, what is seen through the window, and the pictures on the walls. */
export class Stage {
  /** The room. */
  readonly p = new Parts();
  /** What stands outside the window, in its own light. */
  readonly out = new Parts();
  readonly room = new Group();
  private readonly owned: (Texture | Material | PlaneGeometry)[] = [];

  /**
   * A flat picture on the wall, its middle at `x` and `z`, `off` metres in
   * front of the wall. A lit one glows like a screen. Another is paper, and
   * takes the light of the room.
   */
  hang(texture: Texture, x: number, z: number, wide: number, high: number, lit = false, off = 0.03, y = DEPTH) {
    const material = lit
      ? new MeshBasicMaterial({ map: texture })
      : new MeshStandardMaterial({ map: texture, roughness: 0.82, metalness: 0.02 });
    const geometry = new PlaneGeometry(wide, high);
    const mesh = new Mesh(geometry, material);
    // A plane faces +Z. Stood up, it faces the camera.
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, y - off, z);
    mesh.receiveShadow = !lit;
    this.room.add(mesh);
    this.owned.push(texture, material, geometry);
    return mesh;
  }
  /** A flat picture lying on something, facing up. */
  lay(texture: Texture, x: number, y: number, z: number, wide: number, deep: number, lit = false) {
    const material = lit ? new MeshBasicMaterial({ map: texture }) : new MeshStandardMaterial({ map: texture, roughness: 0.8 });
    const geometry = new PlaneGeometry(wide, deep);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = !lit;
    this.room.add(mesh);
    this.owned.push(texture, material, geometry);
    return mesh;
  }
  /** The pane of a window: a breath of colour and nothing more. */
  glaze({ x, z, wide, high }: Opening, tint: number) {
    const material = new MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.07, side: DoubleSide, depthWrite: false });
    const geometry = new PlaneGeometry(wide, high);
    const mesh = new Mesh(geometry, material);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, DEPTH + 0.1, z);
    this.room.add(mesh);
    this.owned.push(material, geometry);
  }
  dispose() {
    for (const thing of this.owned) thing.dispose();
  }
}
