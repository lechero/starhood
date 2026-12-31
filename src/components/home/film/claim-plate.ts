import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace } from 'three';

import { magpie } from '~/lib/uncharted/ship';

/** The part of the cut face the words may take, in units of the film. */
export const PLAQUE: [wide: number, high: number] = [14.6, 5.2];
/** What the rock says until somebody gives it a name. */
export const UNNAMED = 'YOUR NAME';
export const LONGEST = 14;

/** What can be cut into rock: capitals, figures and a few marks, on one line. */
export const engraved = (name: string) =>
  name.replace(/\s+/g, ' ').trim().toLocaleUpperCase('en-US').slice(0, LONGEST).trim() || UNNAMED;

/** The words for the rock, white on black, as a texture. */
export function claimPlate() {
  const canvas = document.createElement('canvas');
  canvas.width = 1460;
  canvas.height = 520;
  const ctx = canvas.getContext('2d')!;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = NoColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 8;
  const family = getComputedStyle(document.body).fontFamily || 'sans-serif';
  const write = (name: string) => {
    const words = engraved(name);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    let size = 300;
    ctx.font = `800 ${size}px ${family}`;
    size = Math.min(size, (size * 1370) / Math.max(1, ctx.measureText(words).width));
    ctx.font = `800 ${size}px ${family}`;
    ctx.fillText(words, canvas.width / 2, 214 + size * 0.36);
    ctx.fillRect(210, 372, 1040, 7);
    ctx.font = `650 62px ${family}`;
    ctx.fillText(`${magpie.name.toUpperCase()} · ${magpie.registry}`, canvas.width / 2, 458);
    texture.needsUpdate = true;
  };
  write('');
  return { texture, write };
}
