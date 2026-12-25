import type { Vec3 } from '../lib/astro/kepler';
import type { AdmiralMap } from './admiral-map';
import { canCommand, combatant, plannedPosition } from './fleet-orders';
import { mapHit, type MapHit } from './ship-rendezvous';
import type { BattleLayer } from './vessel-battle-view';

type Point = { x: number; y: number };
type Project = (p: Vec3) => Point & { visible: boolean };
type Box = { left: number; top: number; right: number; bottom: number };

export function insideBox(box: Box, point: Point) {
  return point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom;
}

// Rectangles and point picks use the last painted frame, including when
// the clock is held. Orders are always issued in encounter coordinates.
export class FleetPlot {
  private points = new Map<number, Point>();
  private box?: Box;
  private layer?: BattleLayer;

  constructor(
    private map: AdmiralMap,
    private wake: () => void,
  ) {}

  bind(layer?: BattleLayer) {
    this.layer = layer?.control ? layer : undefined;
    if (!this.layer) {
      this.box = undefined;
      this.points.clear();
    }
  }

  get enabled() {
    return !!this.layer && (this.map.active || this.layer.game.patrolling);
  }

  get armed() {
    return this.layer?.control?.armed;
  }

  // An outbound round can cover the hull that just launched it. Ships
  // cannot intercept it, so allow a click through to a hostile mark only
  // when the pointer is actually inside that mark, not its touch padding.
  attackHit(hit: MapHit, hits: MapHit[], x: number, y: number) {
    const game = this.layer?.game;
    if (!game || !hit.id.startsWith('battle/')) return hit;
    const unit = game.get(Number(hit.id.slice(7)));
    if (!unit || combatant(unit) || !game.commands?.members.some((u) => u.kind === 'Ship')) return hit;
    const targets = hits.filter((h) => {
      if (!h.id.startsWith('battle/') || Math.abs(h.x - x) > h.w / 2 || Math.abs(h.y - y) > h.h / 2) return false;
      const target = game.get(Number(h.id.slice(7)));
      return target && !target.friendly && combatant(target);
    });
    return mapHit(targets, x, y) ?? hit;
  }

  drag = (start: Point, e: PointerEvent, phase: 'drag' | 'end' | 'cancel') => {
    const box = {
      left: Math.min(start.x, e.clientX),
      top: Math.min(start.y, e.clientY),
      right: Math.max(start.x, e.clientX),
      bottom: Math.max(start.y, e.clientY),
    };
    this.box = phase === 'drag' ? box : undefined;
    if (phase === 'end' && this.layer) {
      const ids = this.layer.game.units
        .filter((u) => {
          const p = this.points.get(u.id);
          return canCommand(u) && p && insideBox(box, p);
        })
        .map((u) => u.id);
      this.layer.control?.select(ids, e.shiftKey);
    }
    this.wake();
  };

  click(e: MouseEvent, id: string | undefined, rect: DOMRect, context = false) {
    const control = this.layer?.control;
    if (!this.enabled || !control || !this.layer) return false;
    const { game } = this.layer;
    let unit = id?.startsWith('battle/')
      ? game.get(Number(id.slice(7)))
      : id === 'flagship' || id === 'aurora'
        ? game.flag
        : undefined;
    if (!unit) {
      let best = 12;
      for (const [key, p] of this.points) {
        const d = Math.hypot(p.x - e.clientX, p.y - e.clientY);
        if (d < best) {
          unit = game.get(key);
          best = d;
        }
      }
    }
    if (context || control.armed) {
      const hostile = unit && !unit.friendly ? unit : undefined;
      if (control.armed === 'Attack' || (hostile && !control.armed)) {
        control.issue({ kind: 'Attack', target: hostile?.id ?? 0 });
      } else {
        const point = this.map.destination(
          e.clientX - rect.left - rect.width / 2,
          e.clientY - rect.top - rect.height / 2,
        );
        control.issue({ kind: 'Move', point });
      }
      return true;
    }
    if (e.shiftKey && unit) {
      if (canCommand(unit)) control.select([unit.id], true);
      return true;
    }
    if (!id && unit && canCommand(unit)) control.select([unit.id]);
    else if (!id && !unit) control.select([]);
    return false;
  }

  draw(ctx: CanvasRenderingContext2D, project: Project, rect: DOMRect, size: (p: Vec3, m: number) => number) {
    const game = this.layer?.game;
    if (!game?.commands) return;
    this.points.clear();
    ctx.save();
    ctx.translate(-rect.width / 2, -rect.height / 2);
    ctx.lineWidth = 1.5;
    for (const unit of game.units) {
      if (!combatant(unit)) continue;
      const p = project(unit.position);
      if (!p.visible) continue;
      const screen = { x: p.x + rect.left, y: p.y + rect.top };
      this.points.set(unit.id, screen);
      if (!canCommand(unit)) continue;
      const selected = game.commands.selected.has(unit.id);
      const task = game.commands.tasks.get(unit.id);
      if (selected && task) {
        const anchor = 'target' in task && game.get(task.target);
        const goal = task.kind === 'Move' ? task.goal : anchor ? game.tracks.estimate(anchor).position : undefined;
        const color = task.kind === 'Attack' ? '#ff8b79' : '#75f5c5';
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        let last = p;
        if (goal) {
          if (task.kind === 'Move') {
            const remaining = task.plan.start + task.plan.duration - game.time;
            for (let i = 1; i < 32 && remaining > 0; i++) {
              const sample = project(plannedPosition(task.plan, game.time + (remaining * i) / 32));
              if (sample.visible) ctx.lineTo(sample.x, sample.y);
            }
          }
          const to = project(goal);
          if (to.visible) {
            ctx.lineTo(to.x, to.y);
            last = to;
          }
        } else if (task.kind === 'Coast') {
          const { path } = game.commands.coast(unit);
          for (const point of path) {
            const to = project(point);
            if (!to.visible) break;
            ctx.lineTo(to.x, to.y);
            last = to;
          }
        }
        ctx.setLineDash([6, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(last.x, last.y, task.kind === 'Attack' ? 16 : 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (!selected && !(this.box && insideBox(this.box, screen))) continue;
      const r = Math.max(14, Math.min(62, size(unit.position, unit.length) * 0.55));
      ctx.strokeStyle = '#7dffca';
      ctx.beginPath();
      for (const x of [-1, 1])
        for (const y of [-1, 1]) {
          ctx.moveTo(p.x + x * (r - 7), p.y + y * r);
          ctx.lineTo(p.x + x * r, p.y + y * r);
          ctx.lineTo(p.x + x * r, p.y + y * (r - 7));
        }
      ctx.stroke();
    }
    if (this.box) {
      const { left, top, right, bottom } = this.box;
      ctx.fillStyle = '#72ffcc19';
      ctx.strokeStyle = '#82ffcc';
      ctx.fillRect(left - rect.left, top - rect.top, right - left, bottom - top);
      ctx.strokeRect(left - rect.left, top - rect.top, right - left, bottom - top);
    }
    ctx.restore();
  }
}
