import { CanvasTexture, SRGBColorSpace } from 'three';

// The registry in full, and the hull number that ends it.
export const registry = 'UES-AURORA-CV-01',
  hullNumber = 'CV-01';
// Where the lettering lies on the crown plating, in hull units: the middle
// of each run, how far off the centreline it stands and how long it is. The
// registry runs along each aft shoulder, between the forward torpedo doors
// and the aft ones. The hull number stands alone on each shoulder of the
// forebody, outboard of the recovery lifts. Neither is on the drawings: the
// places are ours. Paint takes only above the given height, so the keel
// under each run stays bare.
export const lettering = {
  registry: { x: -65, y: 30.6, length: 46, above: 4 },
  number: { x: 58, y: 20, length: 9.5, above: 0 },
};
// One cell a letter, twice as tall as it is wide.
const cell = 128,
  tall = 2;
export const letterHeight = (run: { length: number }, letters: number) => (run.length / letters) * tall;

// Pale stencil lettering with no backing plate. Equal cells let the shader
// take the hull number from the end of the same row.
export function registryPaint() {
  const page = document.createElement('canvas');
  page.width = cell * registry.length;
  page.height = cell * tall;
  const ctx = page.getContext('2d')!;
  ctx.fillStyle = '#e3e9f0';
  ctx.font = '800 190px "Arial Narrow", "Roboto Condensed", "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  for (const [i, letter] of [...registry].entries()) ctx.fillText(letter, cell * (i + 0.5), 196, cell - 16);
  const texture = new CanvasTexture(page);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
