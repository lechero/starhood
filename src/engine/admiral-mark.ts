import { TAU } from '../lib/astro/constants';
import { subtract } from '../lib/flight/propagator';
import type { localFrame } from './ship-local';
import type { DeckStatus } from './ship-ports';
import { rings } from './ship-tactical';
import type { MapHit } from './ship-rendezvous';

type Point = { x: number; y: number };

// Sample the ship's actual range circles through the same projection as
// the orbital tracks. The screen marker can be displaced from this fix.
export function orbitalRanges(ctx: CanvasRenderingContext2D, frame: ReturnType<typeof localFrame>, status: DeckStatus) {
  if (frame.ship.outside) return;
  const [x, y, z] = subtract(status.state.position, frame.ring.position);
  ctx.save();
  ctx.lineWidth = 1.3;
  const opacity = ctx.globalAlpha;
  for (const ring of rings) {
    const d = (frame.radius * ring.km) / frame.reach;
    if (d < 9 || d > frame.radius * 1.6) continue;
    ctx.strokeStyle = ring.color;
    ctx.globalAlpha = opacity * 0.73;
    ctx.setLineDash(ring.dash.length ? ring.dash : [5, 4]);
    ctx.beginPath();
    for (let i = 0; i <= 96; i++) {
      const a = (i * TAU) / 96;
      const p = frame.project([x + ring.km * Math.cos(a), y + ring.km * Math.sin(a), z]);
      ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// Attach the pennant to Aurora, independently of the current follow target.
// A short leader keeps the hull clear when the ship fills the screen.
export function flagshipMark(
  ctx: CanvasRenderingContext2D,
  ship: Point,
  radius: number,
  identify = false,
): MapHit | undefined {
  const halfW = ctx.canvas.clientWidth / 2;
  const halfH = ctx.canvas.clientHeight / 2;
  if (Math.abs(ship.x) > halfW || Math.abs(ship.y) > halfH) return;
  const dx = identify ? Math.min(115, halfW * 0.38) : Math.min(radius * 0.65, 28);
  const dy = identify ? Math.min(126, halfH * 0.58) : Math.min(radius * 0.8, 41);
  const width = identify ? 108 : 20;
  const left = ship.x + dx + width < halfW - 5 ? ship.x + dx : ship.x - dx - width;
  const x = Math.max(5 - halfW, Math.min(halfW - width - 5, left));
  const y = ship.y - dy > 17 - halfH ? ship.y - dy : ship.y + dy + 17;
  const gold = '#ffdb91';
  ctx.save();
  ctx.shadowColor = '#020713';
  ctx.shadowBlur = 4;
  if (identify) {
    ctx.strokeStyle = '#ffdb91bf';
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(x + (x < ship.x ? width - 8 : 8), y);
    ctx.stroke();
    ctx.fillStyle = '#181a23ee';
    ctx.beginPath();
    ctx.roundRect(x, y - 13, width, 26, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = gold;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillText('UES AURORA', x + 31, y);
  }
  ctx.translate(x + 7, y);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 7);
  ctx.lineTo(0, -7);
  ctx.stroke();
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(13, -3);
  ctx.lineTo(0, 1);
  ctx.fill();
  ctx.restore();
  return { id: 'flagship', x: x + width / 2, y, w: width, h: 26 };
}
