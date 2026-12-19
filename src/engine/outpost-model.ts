import { TAU } from '../lib/astro/constants';
import { BUILD_TIME, STORAGE, type Outpost } from '../lib/world/belt';

// A gantry straddles the sunlit limb. One container on the loading rail
// per tonne in the bunker. Geometry is local to the outpost's map symbol.
export function paintOutpost(
  c: CanvasRenderingContext2D,
  rock: HTMLCanvasElement,
  site: Outpost,
  x: number,
  y: number,
  scale: number,
  time: number,
  animation: number,
) {
  const built = time >= site.ready;
  const drilling = built && site.next !== null;
  const amber = '#ffc36b',
    steel = '#7796af',
    cyan = '#88e9ff';
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  const box = (x: number, y: number, w: number, h: number, fill: string) => {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
  };
  const path = (points: number[][], color: string, lw = 1) => {
    c.lineWidth = lw;
    c.strokeStyle = color;
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.stroke();
  };
  const light = (x: number, y: number, r: number, color: string) => {
    c.save();
    c.shadowColor = color;
    c.shadowBlur = 10;
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
    c.restore();
  };
  const text = (x: number, y: number, t: string, color: string) => {
    c.font = '500 12px "Geist Mono Variable",monospace';
    c.textAlign = 'center';
    c.lineWidth = 4;
    c.strokeStyle = '#061322';
    c.strokeText(t, x, y);
    c.fillStyle = color;
    c.fillText(t, x, y);
  };

  c.setLineDash([3, 5]);
  c.strokeStyle = '#88dbfa55';
  c.lineWidth = 1;
  c.beginPath();
  c.arc(0, 30, 128, 0, TAU);
  c.stroke();
  c.setLineDash([]);
  c.drawImage(rock, -122, -92, 244, 244);
  c.save();
  c.globalAlpha = built ? 1 : 0.36 + 0.6 * (1 - (site.ready - time) / BUILD_TIME);
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    // Splayed feet, shadow, main rails and diagonal cross braces.
    for (const offset of [0, 14]) {
      path(
        [
          [20 + offset, -74],
          [39 + offset, -46],
          [57 + offset, -17],
        ],
        '#071626',
        10,
      );
      path(
        [
          [20 + offset, -75],
          [39 + offset, -47],
          [57 + offset, -18],
        ],
        steel,
        5,
      );
      box(50 + offset, -21, 14, 7, '#33485e');
      box(50 + offset, -21, 14, 2, amber);
    }
    for (let i = 0; i < 4; i++)
      path(
        [
          [19 + 9 * i, -74 + 14 * i],
          [41 + 9 * i, -60 + 14 * i],
        ],
        '#acc4d3',
        2,
      );
    box(25, -98, 142, 8, '#32445b');
    box(25, -98, 142, 2, steel);
    c.translate(55, -115);
    c.transform(1, -0.12, 0.16, 1, 0, 0);
    for (let i = 0; i < 3; i++) {
      const left = i * 41;
      box(left, -2, 39, 51, steel);
      box(left + 1, 0, 37, 48, '#142d52');
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 6; k++) {
          box(left + 2 + j * 9, 1 + k * 8, 8, 7, k < 2 ? '#3764a0' : '#244d83');
          box(left + 2 + j * 9, 1 + k * 8, 8, 1, '#5395c8');
        }
    }
    c.restore();
  }
  box(-9, -134, 3, 36, '#98b4c5');
  box(-17, -125, 21, 2, '#b8c5c6');
  light(-8, -135, 2.4, amber);
  box(-30, -113, 60, 44, '#122438');
  box(-27, -110, 54, 33, '#668597');
  box(-23, -108, 46, 22, '#adc6ce');
  for (let i = 0; i < 5; i++) box(-19 + i * 8, -104, 6, 6, '#174663');
  for (const side of [-1, 1]) {
    const x = side * 33;
    box(x - 8, -109, 16, 34, '#0c182b');
    box(x - 6, -109, 12, 30, amber);
    box(x - 6, -102, 12, 4, '#95602c');
    light(x, -81, 1.8, cyan);
  }
  box(-17, -88, 34, 11, '#172a43');
  box(-15, -86, 30, 4, cyan);
  box(-8, -70, 16, 22, '#4d677b');
  box(-6, -58, 12, 8, amber);
  if (drilling) {
    const target = 6 * Math.sin(animation / 420);
    path(
      [
        [0, -50],
        [target, 5],
      ],
      '#ff994758',
      9,
    );
    path(
      [
        [0, -50],
        [target, 5],
      ],
      '#fff0cc',
      1.8,
    );
    light(target, 5, 4, amber);
    for (let i = 0; i < 16; i++) {
      const t = (animation / 780 + i / 16) % 1;
      box(target + t * 30 * Math.cos(8 * i), 6 - 25 * t * (1.3 + Math.sin(i)) + 20 * t * t, 2, 2, amber);
    }
  }
  c.restore();
  box(-83, 51, 166, 35, '#0a1a2bee');
  box(-83, 50, 166, 2, steel);
  for (let i = 0; i < STORAGE; i++) {
    const dx = -77 + 13 * i;
    box(dx, 56, 11, 23, i < site.stock ? '#9b5b28' : '#24394d');
    box(dx, 56, 11, 16, i < site.stock ? amber : '#35526d');
    box(dx + 3, 59, 1, 11, '#10243880');
    box(dx + 7, 59, 1, 11, '#10243880');
  }
  text(0, 110, site.stock + ' / ' + STORAGE + ' t STORED', cyan);
  // On narrow screens the status is already visible in the docked panel.
  if (scale >= 1)
    text(
      0,
      188,
      !built ? 'ASSEMBLY' : drilling ? 'DRILL ONLINE' : site.remaining ? 'BUNKER FULL' : 'RESERVE EMPTY',
      drilling ? cyan : amber,
    );
  c.restore();
}
