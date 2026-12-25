import type { Point } from './local-command';
import type { LocalTools } from './local-plot';
import { insideBox } from './fleet-plot';

export type BoxTarget = Point & { key: string };
type Bounds = Parameters<typeof insideBox>[0];
type BoxControls = Pick<LocalTools, 'frameId' | 'boxing' | 'selectBox'>;

export function boxBounds(start: Point, end: Point): Bounds {
  return {
    left: Math.min(start.x, end.x),
    top: Math.min(start.y, end.y),
    right: Math.max(start.x, end.x),
    bottom: Math.max(start.y, end.y),
  };
}

// The points and the marquee share the painted scope's centered CSS pixels.
// This also works for the inset grid and screens with a high pixel ratio.
export class LocalBox {
  private bounds?: Bounds;
  private selecting = false;
  private points: BoxTarget[] = [];
  private tools?: BoxControls;
  private offset: Point = { x: 0, y: 0 };
  constructor(private wake: () => void) {}

  bind(tools: BoxControls | undefined, rect?: DOMRect, points: BoxTarget[] = []) {
    if (!tools || this.tools?.frameId !== tools.frameId || (this.tools.boxing && !tools.boxing)) {
      this.selecting = false;
      this.bounds = undefined;
    }
    this.tools = tools;
    this.points = points;
    if (rect) this.offset = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  accepts = (e: PointerEvent) => {
    this.selecting = !!this.tools && (this.tools.boxing || e.shiftKey);
    return this.selecting;
  };

  drag = (start: Point, e: PointerEvent, phase: 'drag' | 'end' | 'cancel') => {
    if (!this.tools || !this.selecting) return;
    this.selecting = phase === 'drag';
    const { x, y } = this.offset;
    const bounds = boxBounds({ x: start.x - x, y: start.y - y }, { x: e.clientX - x, y: e.clientY - y });
    this.bounds = phase === 'drag' ? bounds : undefined;
    if (phase === 'end')
      this.tools.selectBox(
        this.points.filter((p) => insideBox(bounds, p)).map((p) => p.key),
        e.shiftKey,
      );
    this.wake();
  };

  draw(ctx: CanvasRenderingContext2D) {
    const box = this.bounds;
    if (!box || !this.tools) return;
    const { left, top, right, bottom } = box;
    const selected = this.points.filter((p) => insideBox(box, p));
    ctx.save();
    ctx.fillStyle = '#57ffdd16';
    ctx.fillRect(left, top, right - left, bottom - top);
    ctx.strokeStyle = '#7bf4db';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 3]);
    ctx.strokeRect(left, top, right - left, bottom - top);
    ctx.setLineDash([]);
    for (const p of selected) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
    const label = selected.length + (selected.length === 1 ? ' vessel' : ' vessels');
    ctx.font = '600 12px system-ui';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0a272e';
    ctx.fillRect(left - 1, top - 23, ctx.measureText(label).width + 18, 23);
    ctx.fillStyle = '#83ffe4';
    ctx.fillText(label, left + 8, top - 11);
    ctx.restore();
  }
}
