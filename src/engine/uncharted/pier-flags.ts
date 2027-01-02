import type { OwnerId } from '../../lib/uncharted/owners';

// The flag of every power, for the sign at its pier. Two fields of colour and a
// way to divide them; the seal stands in the middle and is the one of the cards.

export type Cut = 'hoist' | 'fess' | 'halves' | 'chevron' | 'bend' | 'quarters' | 'ring' | 'stripes' | 'plain' | 'saltire' | 'peaks' | 'waves' | 'pale';
export interface Flag { cut: Cut; field: string; second: string; seal: string }

export const flags: Record<OwnerId, Flag> = {
  'earth-accord': { cut: 'ring', field: '#1d5fa8', second: '#eef6ff', seal: '#1d5fa8' },
  'mars-commonwealth': { cut: 'peaks', field: '#c2502e', second: '#ffd9a8', seal: '#ffffff' },
  selene: { cut: 'hoist', field: '#4b3a86', second: '#d9d2f2', seal: '#ffffff' },
  meridian: { cut: 'stripes', field: '#16324a', second: '#f0a63c', seal: '#ffffff' },
  halden: { cut: 'chevron', field: '#8a4422', second: '#f2c39b', seal: '#fff2e4' },
  occator: { cut: 'waves', field: '#0f6f78', second: '#9df0e6', seal: '#ffffff' },
  ironvale: { cut: 'bend', field: '#22386f', second: '#aebfe8', seal: '#ffffff' },
  ishtar: { cut: 'halves', field: '#8c6b14', second: '#f6e6a4', seal: '#3a2c06' },
  freehold: { cut: 'saltire', field: '#1f6b43', second: '#d5f3e0', seal: '#0d3a22' },
  jovian: { cut: 'fess', field: '#a33a68', second: '#ffe0ec', seal: '#a33a68' },
  'titan-assembly': { cut: 'quarters', field: '#a8671a', second: '#472d12', seal: '#ffe2b0' },
  longline: { cut: 'pale', field: '#47691c', second: '#e5f4c8', seal: '#2f4a0e' },
  'far-wardens': { cut: 'plain', field: '#2b3346', second: '#c4ccdd', seal: '#e9eef8' },
};

/** Paints a flag into a box, with the corner at 0, 0. `back` is its other side: the two colours change places. */
export function paintFlag(pen: CanvasRenderingContext2D, flag: Flag, seal: string, w: number, h: number, back = false) {
  const [field, second] = back ? [flag.second, flag.field] : [flag.field, flag.second];
  const shape = (points: [number, number][]) => {
    pen.beginPath();
    points.forEach(([x, y], i) => (i ? pen.lineTo(x * w, y * h) : pen.moveTo(x * w, y * h)));
    pen.closePath();
    pen.fill();
  };
  const bar = (x: number, y: number, dx: number, dy: number) => pen.fillRect(x * w, y * h, dx * w, dy * h);
  pen.save();
  pen.beginPath();
  pen.rect(0, 0, w, h);
  pen.clip();
  pen.fillStyle = field;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = second;
  if (flag.cut === 'hoist') bar(0, 0, 0.2, 1);
  else if (flag.cut === 'fess') bar(0, 0.22, 1, 0.56);
  else if (flag.cut === 'halves') bar(0, 0, 1, 0.5);
  else if (flag.cut === 'pale') bar(0.24, 0, 0.52, 1);
  else if (flag.cut === 'chevron') shape([[0, 0], [0.3, 0.5], [0, 1]]);
  else if (flag.cut === 'bend') shape([[0, 1], [0, 0.72], [0.72, 0], [1, 0], [1, 0.0], [0.28, 1]]);
  else if (flag.cut === 'quarters') { bar(0, 0, 0.5, 0.5); bar(0.5, 0.5, 0.5, 0.5); }
  else if (flag.cut === 'stripes') for (const y of [0.08, 0.84]) bar(0, y, 1, 0.08);
  else if (flag.cut === 'saltire') { shape([[0, 0], [0.16, 0], [1, 0.84], [1, 1], [0.84, 1], [0, 0.16]]); shape([[1, 0], [0.84, 0], [0, 0.84], [0, 1], [0.16, 1], [1, 0.16]]); }
  else if (flag.cut === 'peaks') shape([[0, 1], [0, 0.8], [0.2, 0.62], [0.36, 0.8], [0.62, 0.5], [0.84, 0.78], [1, 0.66], [1, 1]]);
  else if (flag.cut === 'waves') {
    pen.beginPath();
    pen.moveTo(0, h);
    for (let i = 0; i <= 24; i++) pen.lineTo((i / 24) * w, h * (0.78 + 0.05 * Math.sin((i / 24) * Math.PI * 5)));
    pen.lineTo(w, h);
    pen.fill();
  } else if (flag.cut === 'plain') { bar(0, 0, 1, 0.05); bar(0, 0.95, 1, 0.05); }
  if (flag.cut === 'ring' || flag.cut === 'saltire') {
    pen.beginPath();
    pen.arc(w / 2, h / 2, h * 0.38, 0, 7);
    pen.fill();
  }
  // The seal is drawn in a box of 24.
  const size = (h * (flag.cut === 'fess' || flag.cut === 'ring' || flag.cut === 'saltire' ? 0.5 : 0.62)) / 24, off = flag.cut === 'hoist' ? 0.6 : flag.cut === 'chevron' ? 0.62 : 0.5;
  pen.translate(off * w - 12 * size, h / 2 - 12 * size);
  pen.scale(size, size);
  // On the back the seal lies on the other colour, and takes the one that shows there.
  const onSecond = ['ring', 'saltire', 'fess', 'pale'].includes(flag.cut);
  pen.strokeStyle = !back || flag.cut === 'quarters' ? flag.seal : onSecond ? flag.second : flag.field;
  pen.lineWidth = 2;
  pen.lineCap = pen.lineJoin = 'round';
  pen.stroke(new Path2D(seal));
  pen.restore();
}
