import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace } from 'three';

import { magpie } from '~/lib/uncharted/ship';
import { type Line } from './carving';
import { LONGEST, UNNAMED } from './chapters';

/** The part of the cut face the words may take, in units of the film. */
export const PLAQUE: [wide: number, high: number] = [14.6, 5.2];
/** The size of the drawing of it. */
const WIDE = 1460,
  HIGH = 520;
/** The middle of the capitals of the name, and where the small print under it begins, from the bottom up. */
export const MIDDLE = 1 - 214 / HIGH,
  FOOT = 1 - 356 / HIGH;

/** What can be cut into rock: capitals, figures and a few marks, on one line. */
export const engraved = (name: string) =>
  [...name.replace(/\s+/g, ' ').trim().toLocaleUpperCase('en-US')].slice(0, LONGEST).join('').trim() || UNNAMED;

/** Two drawings of the words, white on black: what is on the rock, and what was there before. */
export function claimPlates(coarse: boolean) {
  const sharp = coarse ? 0.6 : 1;
  const family = getComputedStyle(document.body).fontFamily || 'sans-serif';
  const type = (size: number) => `800 ${size}px ${family}`;
  // A very small drawing says where the letters are, so that the beam finds them.
  const map = document.createElement('canvas');
  map.width = WIDE / 10;
  map.height = 32;
  const small = map.getContext('2d', { willReadFrequently: true })!;

  const plates = [0, 1].map(() => {
    const canvas = document.createElement('canvas');
    canvas.width = WIDE * sharp;
    canvas.height = HIGH * sharp;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(sharp, sharp);
    ctx.fillRect(0, 0, WIDE, HIGH);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = NoColorSpace;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.magFilter = LinearFilter;
    texture.anisotropy = 8;
    return { ctx, texture };
  });

  function layOut(name: string): Line {
    const words = engraved(name),
      letters = [...words];
    small.font = type(300);
    const wide = (n: number) => small.measureText(letters.slice(0, n).join('')).width / 300;
    const size = Math.min(264, 1370 / Math.max(0.1, wide(letters.length)));
    const start = (WIDE - wide(letters.length) * size) / 2;
    const edges = Array.from({ length: letters.length + 1 }, (_, i) => (start + wide(i) * size) / WIDE);

    small.fillStyle = '#000';
    small.fillRect(0, 0, map.width, map.height);
    small.fillStyle = '#fff';
    small.font = type(size / 10);
    small.fillText(words, start / 10, map.height / 2 + size * 0.036);
    const dots = small.getImageData(0, 0, map.width, map.height).data;
    const columns = Array.from({ length: map.width }, (_, x) => {
      const rows: number[] = [];
      for (let y = 0; y < map.height; y++)
        if (dots[(y * map.width + x) * 4] > 110) rows.push(((map.height / 2 - y - 0.5) * 10) / HIGH);
      return rows;
    });
    return {
      letters,
      size,
      edges,
      ink(x, t) {
        const rows = columns[Math.min(map.width - 1, Math.max(0, Math.round(x * map.width)))];
        return rows[Math.min(rows.length - 1, Math.floor(t * rows.length))];
      },
    };
  }

  function draw(line: Line) {
    const { ctx, texture } = plates[0];
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, WIDE, HIGH);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.font = type(line.size);
    ctx.fillText(line.letters.join(''), line.edges[0] * WIDE, 214 + line.size * 0.36);
    ctx.fillRect(210, 372, 1040, 7);
    ctx.textAlign = 'center';
    ctx.font = `650 62px ${family}`;
    ctx.fillText(`${magpie.name.toUpperCase()} · ${magpie.registry}`, WIDE / 2, 458);
    texture.needsUpdate = true;
  }

  return {
    textures: plates.map((plate) => plate.texture),
    layOut,
    draw,
    /** What is on the rock becomes what was there. */
    turn: () => void plates.reverse(),
    now: () => plates[0].texture,
    old: () => plates[1].texture,
  };
}
