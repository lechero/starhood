import type { Vec3 } from '../lib/astro/kepler';
import type { AdmiralMap } from './admiral-map';
import { byTouch, canCommand, canJoinOrder, combatant, plannedPosition, type Instruction } from './fleet-orders';
import { mapHit, type MapHit } from './ship-rendezvous';
import type { Unit } from './vessel-battle';
import type { BattleLayer } from './vessel-battle-view';

type Point = { x: number; y: number };
type Project = (p: Vec3) => Point & { visible: boolean };
type Box = { left: number; top: number; right: number; bottom: number };

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

export function insideBox(box: Box, point: Point) {
  return point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom;
}

// Rectangles and point picks use the last painted frame, including when
// the clock is held. Orders are always issued in encounter coordinates.
export class FleetPlot {
  private points = new Map<number, Point>();
  private box?: Box;
  private layer?: BattleLayer;
  private chart?: (x: number, y: number) => Vec3 | undefined;
  private resting?: ReturnType<typeof setTimeout>;
  // An order that a finger has asked the price of, and where.
  private asked?: Point & { order: Instruction };

  constructor(
    private map: AdmiralMap,
    private wake: () => void,
  ) {}

  // `chart` finds the place under a point of the orbital chart. The marks
  // drawn there carry their own names, and need no picks of ours.
  bind(layer?: BattleLayer, chart?: (x: number, y: number) => Vec3 | undefined) {
    this.layer = layer?.control ? layer : undefined;
    this.chart = this.layer && chart;
    if (!this.layer?.control?.armed) this.asked = undefined;
    if (this.chart) this.points.clear();
    if (!this.layer) {
      this.box = undefined;
      this.points.clear();
    }
  }

  get enabled() {
    return !!this.layer && (!!this.chart || this.map.active || this.layer.game.patrolling);
  }

  get armed() {
    return this.layer?.control?.armed;
  }

  /** What an attack given at a point is meant for. A round can cover the hull
   * that fired it, or the one it is about to hit. Unless the selection can
   * shoot at that round, the order goes to the hostile whose mark is under the
   * pointer. The margin round a mark, there for fingers, does not count. */
  attackHit(hit: MapHit, hits: MapHit[], x: number, y: number) {
    const game = this.layer?.game;
    const unitOf = ({ id }: MapHit) => (id.startsWith('battle/') ? game?.get(Number(id.slice(7))) : undefined);
    const round = unitOf(hit);
    if (!game || !round || combatant(round)) return hit;
    const hunted = !round.friendly && round.kind !== 'Slug';
    if (hunted && game.commands.members.every((u) => u.kind === 'Fighter')) return hit;
    const under = hits.filter((h) => {
      const unit = unitOf(h);
      return (
        unit && !unit.friendly && combatant(unit) && Math.abs(h.x - x) <= h.w / 2 && Math.abs(h.y - y) <= h.h / 2
      );
    });
    return mapHit(under, x, y) ?? hit;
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
      const { game } = this.layer;
      const ids = game.units
        .filter((u) => {
          const p = this.points.get(u.id);
          return p && insideBox(box, p) && canJoinOrder(game, u);
        })
        .map((u) => u.id);
      this.layer.control?.select(ids, e.shiftKey);
    }
    this.wake();
  };

  /** Rest the mouse on the chart with an order armed to see what it costs. */
  hover(e: PointerEvent, id: string | undefined, rect: DOMRect) {
    clearTimeout(this.resting);
    const control = this.layer?.control;
    if (!this.enabled || !control?.armed || !control.ask || e.buttons || e.pointerType === 'touch') return;
    this.resting = setTimeout(() => {
      const order = this.order(e, this.unitAt(e, id), rect);
      if (order) control.ask?.(order, 'Click');
    }, 140);
  }
  rest() {
    clearTimeout(this.resting);
  }

  private order(e: MouseEvent, unit: Unit | undefined, rect: DOMRect): Instruction | undefined {
    const armed = this.layer?.control?.armed;
    const hostile = unit && !unit.friendly ? unit : undefined;
    if (hostile?.kind === 'Ship' && this.layer?.control?.reconOrder === 'Scout') return { kind: 'Attack', target: hostile.id };
    if (armed === 'Attack' || (hostile && !armed)) return hostile && { kind: 'Attack', target: hostile.id };
    const point = this.chart
      ? this.chart(e.clientX, e.clientY)
      : this.map.destination(e.clientX - rect.left - rect.width / 2, e.clientY - rect.top - rect.height / 2);
    // Seen from the edge, a point on the chart names no place.
    return point && { kind: 'Move', point };
  }
  private unitAt(e: MouseEvent, id: string | undefined) {
    const { game } = this.layer!;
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
    return unit;
  }

  click(e: MouseEvent, id: string | undefined, rect: DOMRect, context = false) {
    const control = this.layer?.control;
    if (!this.enabled || !control || !this.layer) return false;
    this.rest();
    const unit = this.unitAt(e, id);
    if (context || control.armed) {
      const order = this.order(e, unit, rect);
      if (!order) {
        // Nobody there. The fleet says so.
        if (control.armed === 'Attack') control.issue({ kind: 'Attack', target: 0 });
        return true;
      }
      // A finger has not seen the price yet. The same place again gives the order.
      if (control.ask && byTouch(e)) {
        const { asked } = this;
        if (!asked || asked.order.kind !== order.kind || Math.hypot(asked.x - e.clientX, asked.y - e.clientY) > 30) {
          this.asked = { x: e.clientX, y: e.clientY, order };
          control.ask(order, 'Tap again');
          return true;
        }
        this.asked = undefined;
        control.issue(asked.order);
        return true;
      }
      control.issue(order);
      return true;
    }
    this.asked = undefined;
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
        const goal =
          task.kind === 'Move'
            ? add(task.goal, task.frame.position)
            : anchor
              ? game.tracks.estimate(anchor).position
              : undefined;
        const color = task.kind === 'Attack' ? '#ff8b79' : '#75f5c5';
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        let last = p;
        if (goal) {
          if (task.kind === 'Move' && task.plan) {
            const { plan, frame } = task;
            const remaining = plan.start + plan.duration - game.time;
            for (let i = 1; i < 32 && remaining > 0; i++) {
              const sample = project(add(plannedPosition(plan, game.time + (remaining * i) / 32), frame.position));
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
      if (!selected && !(this.box && insideBox(this.box, screen) && canJoinOrder(game, unit))) continue;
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
