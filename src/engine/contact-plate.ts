// How a contact is written, the same on the Fleet plot and on the orbital chart:
// a dark plate with the sign of how she stands to her, the name in the ink of the
// ship, and behind a thin line how she is held.
import { TAU } from '../lib/astro/constants';
import type { Origin } from '../lib/flight/orbit-sensors';
import type { Standing } from './plot-priority';

export const PLATE_INK = '#0d0f13eb';
export const TAG_FONT = '600 9px ui-monospace,monospace';
export const nameFont = (small: boolean) => '550 ' + (small ? 11 : 12) + 'px "Geist Variable",sans-serif';
/** A ship known only by what she sends has a broken ring. One that is seen has a whole one. */
export const ringDash = (source: Origin) => (source === 'IFF' ? [3, 4] : []);

export const standingInk: Record<Standing, string> = {
  friend: '#8ff0cf', neutral: '#c9c6c0', unknown: '#f4f2ec', hostile: '#ff8287',
};
/** The width the sign takes in front of a name. */
export const SIGN_WIDTH = 12;

/** A full disc for a friend, an open one for a neutral, a diamond for a raider, and a question mark. */
export function drawStanding(ctx: CanvasRenderingContext2D, standing: Standing, x: number, y: number) {
  ctx.save();
  ctx.setLineDash([]);
  ctx.fillStyle = ctx.strokeStyle = standingInk[standing];
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (standing === 'unknown') {
    ctx.font = '700 11px ui-monospace,monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', x, y + 0.5);
  } else if (standing === 'hostile') {
    ctx.moveTo(x, y - 4.6);
    ctx.lineTo(x + 4.6, y);
    ctx.lineTo(x, y + 4.6);
    ctx.lineTo(x - 4.6, y);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.arc(x, y, 3, 0, TAU);
    if (standing === 'friend') ctx.fill();
    else ctx.stroke();
  }
  ctx.restore();
}

/** The corners of a diamond about a raider, before her name is read. */
export function hostileCorners(ctx: CanvasRenderingContext2D, p: { x: number; y: number }, corner: number) {
  ctx.save();
  ctx.setLineDash([]);
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4;
    const x = p.x + Math.cos(a) * corner,
      y = p.y + Math.sin(a) * corner;
    for (const side of [-1, 1]) {
      const along = a + Math.PI - (side * Math.PI) / 4;
      ctx.moveTo(x + Math.cos(along) * 6, y + Math.sin(along) * 6);
      ctx.lineTo(x, y);
    }
  }
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = standingInk.hostile;
  ctx.stroke();
  ctx.restore();
}

export interface Plate {
  w: number;
  h: number;
  text: string;
  color: string;
  font: string;
  standing?: Standing;
  tag?: { text: string; color: string };
  /** What is said under the name, and how much of it has taken shape. */
  note?: string;
  noteInk?: number;
}
const NOTE_FONT = '500 10px "Geist Mono Variable",monospace';

/** The room a tag takes behind a name. */
export function tagRoom(ctx: CanvasRenderingContext2D, tag?: { text: string }) {
  if (!tag) return 0;
  const { font } = ctx;
  ctx.font = TAG_FONT;
  const room = ctx.measureText(tag.text).width + 9;
  ctx.font = font;
  return room;
}

/** The plate with all that is written on it, about its middle. The text has to be centred both ways. */
export function drawPlate(ctx: CanvasRenderingContext2D, x: number, y: number, plate: Plate) {
  const { w, h, text, color, standing, tag, note, noteInk = 1 } = plate;
  const { font } = ctx;
  const ink = ctx.globalAlpha;
  ctx.fillStyle = PLATE_INK;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, 4);
  ctx.fill();
  const extra = tagRoom(ctx, tag);
  const sign = standing ? SIGN_WIDTH : 0;
  const line = note ? y - 7 * noteInk : y;
  ctx.font = plate.font;
  // The name, its sign and its tag are one line, in the middle of a plate that the note may make wider.
  const span = note ? ctx.measureText(text).width + 10 + sign + extra : w;
  if (standing) drawStanding(ctx, standing, x - span / 2 + 9, line);
  ctx.fillStyle = color;
  ctx.fillText(text, x + (sign - extra) / 2, line);
  if (tag) {
    const edge = x + span / 2 - extra;
    ctx.font = TAG_FONT;
    ctx.fillStyle = tag.color;
    ctx.fillText(tag.text, edge + extra / 2 - 0.5, line + 0.5);
    ctx.fillStyle = tag.color + '66';
    const half = note ? 5 : h / 2 - 4;
    ctx.fillRect(edge - 0.5, line - half, 1, 2 * half);
  }
  if (note && noteInk > 0) {
    ctx.globalAlpha = ink * noteInk;
    ctx.font = NOTE_FONT;
    ctx.fillStyle = '#ceccc7';
    ctx.fillText(note, x, line + 14 * noteInk);
  }
  ctx.globalAlpha = ink;
  ctx.font = font;
}
