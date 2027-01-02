import type { AirGroup, PlotLayer } from '../types';
import { forget, outline, type PlotMark } from '../layout';
import { ink, shade } from '../theme';

/** What a group looks like on the screen: its middle and how far its line goes. */
export function groupOf(group: AirGroup, marks: readonly PlotMark[]) {
  const mine = marks.filter((m) => m.lead.group === group.id);
  let x = 0,
    y = 0;
  for (const m of mine) {
    x += m.x;
    y += m.y;
  }
  const n = Math.max(1, mine.length);
  return { marks: mine, x: x / n, y: y / n };
}

// Hostiles that fly together have one line about them. It breathes a little
// while they are held and it is broken once nobody has seen them for a while.
// An arrow shows where the group is going, longer for a fast one.
export const groups: PlotLayer = {
  name: 'groups',
  paint(scene) {
    const { ctx, frame, air, marked, memory, known, seconds, now, still } = scene;
    const live = new Set<string>();
    for (const group of air.groups) {
      if (group.kind === 'Ordnance') continue;
      const { marks, x, y } = groupOf(group, scene.marks);
      if (!marks.length || Math.abs(x) > 20_000 || Math.abs(y) > 20_000) continue;
      const hot = marked?.group === group.id;
      const old = Math.min(...group.members.map((t) => t.age));
      const lost = group.members.every((t) => t.lost);
      const color = lost ? ink.lost : hot ? ink.marked : ink.theirs;
      const wide = Math.max(...marks.map((m) => m.width));
      let rimAt: ((way: number) => number) | undefined;
      if (group.members.length > 1) {
        const name = known.get(group.id)!;
        live.add(name);
        const breath = still ? 0 : 1.6 * Math.sin(now * 1.7 + group.members[0].id);
        const line = outline(name, { x, y }, marks, wide * 0.62 + 9, memory, seconds);
        rimAt = (way) => {
          let least = Infinity,
            out = 0;
          for (const [px, py] of line) {
            const off = Math.abs(
              Math.atan2(Math.sin(Math.atan2(py - y, px - x) - way), Math.cos(Math.atan2(py - y, px - x) - way)),
            );
            if (off < least) [least, out] = [off, Math.hypot(px - x, py - y)];
          }
          return out;
        };
        ctx.beginPath();
        line.forEach(([px, py], i) => {
          const r = Math.hypot(px - x, py - y) || 1;
          const k = 1 + breath / r;
          const qx = x + (px - x) * k,
            qy = y + (py - y) * k;
          if (i) ctx.lineTo(qx, qy);
          else ctx.moveTo(qx, qy);
        });
        ctx.closePath();
        ctx.fillStyle = shade(color, hot ? 0.12 : 0.07);
        ctx.fill();
        if (old > 4) ctx.setLineDash([4, 5]);
        ctx.strokeStyle = shade(color, hot ? 0.95 : 0.55);
        ctx.lineWidth = hot ? 1.75 : 1.25;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const speed = Math.hypot(...group.velocity);
      if (speed < 1) continue;
      const way = frame.way(group.at, [
        group.velocity[0] / speed,
        group.velocity[1] / speed,
        group.velocity[2] / speed,
      ]);
      const c = Math.cos(way),
        s = Math.sin(way);
      // It starts where the line about them, or her own circle, ends on that side.
      const from =
        3 +
        (rimAt ? rimAt(way) : Math.max(wide * 0.62 + 5, Math.min(120, frame.sizeAt(group.at, group.members[0].error))));
      // From 100 m/s to 10 km/s the arrow grows from 10 to 34 pixels.
      const long = 10 + 12 * Math.max(0, Math.min(2, Math.log10(speed) - 2));
      const [ax, ay] = [x + from * c, y + from * s];
      const [bx, by] = [ax + long * c, ay + long * s];
      ctx.strokeStyle = shade(color, hot ? 0.95 : 0.7);
      ctx.lineWidth = hot ? 2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.moveTo(bx - 6 * Math.cos(way - 0.55), by - 6 * Math.sin(way - 0.55));
      ctx.lineTo(bx, by);
      ctx.lineTo(bx - 6 * Math.cos(way + 0.55), by - 6 * Math.sin(way + 0.55));
      ctx.stroke();
    }
    forget(memory, live);
  },
};
