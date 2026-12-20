import { CanvasTexture, SRGBColorSpace } from 'three';

// Project the registry onto the curved, sloping armor on both shoulders.
export function registryPaint() {
  const page = document.createElement('canvas');
  page.width = 1024;
  page.height = 128;
  const ctx = page.getContext('2d')!;
  ctx.fillStyle = '#13233b';
  ctx.font = '900 110px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('A U R O R A', 429, 70, 600);
  ctx.fillRect(762, 20, 244, 89);
  ctx.fillStyle = '#e3edfa';
  ctx.font = 'bold 73px monospace';
  ctx.fillText('CV-01', 884, 68);
  ctx.transform(1, 0, -0.31, 1, 39, 0);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i === 0 ? '#eb8b24' : '#13233b';
    ctx.fillRect(6 + 30 * i, 20, 21, 89);
  }
  const texture = new CanvasTexture(page);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
