// A place the player holds at a world, as the charts mark it: a pennant over
// the world and a word under its name. No game on the flight, no flags.

/** What to write under a world's name, by the world's id. */
export type ChartFlags = Readonly<Record<string, string>>;

export const flagGold = '#ffd27a';

/** A pennant on a short mast, standing on a world's disc. */
export function pennant(ctx: CanvasRenderingContext2D, p: { x: number; y: number }, r: number, color = flagGold) {
  const foot = { x: p.x + r * 0.6, y: p.y - r * 0.8 };
  ctx.save();
  ctx.setLineDash([]);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#030c18';
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(foot.x, foot.y - 11);
  ctx.lineTo(foot.x + 9, foot.y - 8);
  ctx.lineTo(foot.x, foot.y - 5);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(foot.x, foot.y);
  ctx.lineTo(foot.x, foot.y - 11);
  ctx.stroke();
  ctx.restore();
}
