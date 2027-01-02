import type { Vec3 } from '../../../lib/astro/kepler';
import { plotDistance } from '../../vessel-battle';
import type { PlotLayer, PlotScene } from '../types';
import { font, ink, shade } from '../theme';
import { floorRings, ringStep } from '../view';

const turn = 2 * Math.PI;
/** Where the distances can stand, as angles on the screen: lower right first. */
const ways = [-0.62, -2.52, 0.62, 2.52, -0.15, 3.0];

/** A line through points in space. A long leg is cut up, for it bends where
 * the plot is not to scale. */
export function line3({ ctx, frame }: Pick<PlotScene, 'ctx' | 'frame'>, points: readonly Vec3[], legs = 12) {
  ctx.beginPath();
  points.forEach((to, i) => {
    const from = points[i - 1];
    const parts = !from || frame.flat ? 1 : legs;
    for (let k = 1; k <= parts; k++) {
      const s = k / parts;
      const p = frame.project(
        from ? [from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * s, from[2] + (to[2] - from[2]) * s] : to,
      );
      if (from) ctx.lineTo(p.x, p.y);
      else ctx.moveTo(p.x, p.y);
    }
  });
}
/** A round line on a plane, as the tilted camera sees it. */
export function ring({ ctx, frame, view }: PlotScene, radius: number, [x, y, z]: readonly number[] = [0, 0, 0]) {
  const [cx, cy] = view.center;
  ctx.beginPath();
  // About the middle it stays an ellipse, whatever the scale.
  if (frame.flat || (Math.abs(x - cx) < 1 && Math.abs(y - cy) < 1)) {
    const p = frame.project([x, y, z]);
    const wide = frame.sizeAt([cx + radius, cy, z], radius);
    ctx.ellipse(p.x, p.y, wide, wide * Math.sin(view.pitch), 0, 0, turn);
    return;
  }
  // It bends most where it passes the middle, so that is where it starts, and
  // where its points stand close together.
  const steps = 96;
  const toward = Math.atan2(cy - y, cx - x);
  for (let i = 0; i <= steps; i++) {
    const s = (2 * i) / steps - 1;
    const a = toward + Math.PI * s * Math.abs(s) ** 1.6;
    const p = frame.project([x + radius * Math.cos(a), y + radius * Math.sin(a), z]);
    if (i) ctx.lineTo(p.x, p.y);
    else ctx.moveTo(p.x, p.y);
  }
}

/** How long a distance is here, with its end at the right. */
export function scaleBar(ctx: CanvasRenderingContext2D, text: string, wide: number, right: number, y: number) {
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = font(11);
  ctx.fillStyle = ink.text;
  ctx.fillText(text, right, y + 0.5);
  const end = right - 6 - ctx.measureText(text).width;
  ctx.strokeStyle = ink.text;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  for (const x of [end - wide, end]) {
    ctx.moveTo(x, y - 3);
    ctx.lineTo(x, y + 3);
  }
  ctx.moveTo(end - wide, y);
  ctx.lineTo(end, y);
  ctx.stroke();
}

// The plane the carrier flies in. The rings about her carry the distance and
// turn with the plot. The rim about the middle carries the directions and is
// always there, wherever the camera has gone.
export const floor: PlotLayer = {
  name: 'floor',
  paint(scene) {
    const { ctx, frame, view, width, height, units, taken, covered, memory, seconds, close, plane, free } = scene;
    const sp = Math.sin(view.pitch);
    const off = Math.hypot(view.center[0], view.center[1]);
    const rings = floorRings(view, frame.pixels, view.reach + off);
    const middle = { x: width / 2, y: height / 2 };
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, frame.rim);
    light.addColorStop(0, shade(ink.floor, 0.13));
    light.addColorStop(0.7, shade(ink.floor, 0.05));
    light.addColorStop(1, shade(ink.floor, 0));
    ctx.save();
    ctx.translate(middle.x, middle.y);
    ctx.scale(1, sp);
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(0, 0, frame.rim, 0, turn);
    ctx.fill();
    ctx.restore();

    // Bearings from the carrier, every thirty degrees.
    const [first] = rings;
    const last = rings.at(-1);
    if (first && last) {
      ctx.lineWidth = 1;
      for (let d = 0; d < 360; d += 30) {
        const a = (-d * Math.PI) / 180;
        const end = last.metres * 1.02;
        ctx.strokeStyle = shade(ink.floor, d % 90 ? 0.13 : 0.26);
        line3(
          scene,
          [
            [first.metres * Math.cos(a), first.metres * Math.sin(a), plane],
            [end * Math.cos(a), end * Math.sin(a), plane],
          ],
          off ? 24 : 1,
        );
        ctx.stroke();
      }
    }
    for (const { metres, full } of rings) {
      ctx.lineWidth = full ? 1.1 : 1;
      ctx.strokeStyle = shade(ink.floor, full ? 0.42 : 0.2);
      ring(scene, metres, [0, 0, plane]);
      ctx.stroke();
    }

    if (close) return;
    // The rim: a tick every ten degrees and a figure every thirty.
    const { rim } = frame;
    ctx.strokeStyle = shade(ink.floor, 0.55);
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.ellipse(middle.x, middle.y, rim, rim * sp, 0, 0, turn);
    ctx.stroke();
    ctx.beginPath();
    const rimAt = (d: number, r: number) => {
      const a = (-d * Math.PI) / 180 + view.yaw;
      return [middle.x + r * Math.cos(a), middle.y - r * Math.sin(a) * sp] as const;
    };
    for (let d = 0; d < 360; d += 10) {
      const [x, y] = rimAt(d, rim);
      const [u, v] = rimAt(d, rim + (d % 30 ? 4 : 8));
      ctx.moveTo(x, y);
      ctx.lineTo(u, v);
    }
    ctx.stroke();
    ctx.font = font(11);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (sp > 0.3)
      for (let d = 0; d < 360; d += 30) {
        const [x, y] = rimAt(d, rim + 19);
        if (x < 10 || y < 8 || x > width - 10 || y > height - 8) continue;
        if (covered.some((b) => x > b.x - 13 && x < b.x + b.w + 13 && y > b.y - 7 && y < b.y + b.h + 7)) continue;
        ctx.fillStyle = shade(ink.quiet, d % 90 ? 0.75 : 1);
        ctx.fillText(String(d).padStart(3, '0'), x, y);
        taken.push({ x: x - 13, y: y - 7, w: 26, h: 14 });
      }

    // The distances stand along one line on the screen, wherever the plot is
    // turned to. It goes another way once marks have stood on them for a while.
    const along = (side: number) => {
      const a = ways[side] - view.yaw;
      const fits: { text: string; x: number; y: number; w: number }[] = [];
      let edge: { x: number; y: number; w: number } | undefined;
      for (const { metres, full } of rings) {
        if (!full) continue;
        const { x, y } = frame.project([metres * Math.cos(a), metres * Math.sin(a), plane]);
        const text = plotDistance(metres, units);
        const w = ctx.measureText(text).width + 8;
        if (x - w / 2 < 0 || x + w / 2 > width || y > height - 8 || y < 8) continue;
        if (edge && Math.abs(edge.x - x) < (w + edge.w) / 2 + 4 && Math.abs(edge.y - y) < 16) continue;
        if (taken.some((b) => x - w / 2 < b.x + b.w && x + w / 2 > b.x && y - 7 < b.y + b.h && y + 7 > b.y)) continue;
        edge = { x, y, w };
        fits.push({ text, x, y, w });
      }
      return fits;
    };
    const { dial } = memory;
    let best = along(dial.side);
    const other = ways.map((_, i) => along(i));
    const most = Math.max(...other.map((l) => l.length));
    if (best.length < most) {
      dial.wait += seconds;
      if (!seconds || dial.wait > 0.8) {
        dial.side = other.findIndex((l) => l.length === most);
        best = other[dial.side];
        dial.wait = 0;
      } else memory.moving = true;
    } else dial.wait = 0;
    for (const { text, x, y, w } of best) {
      ctx.fillStyle = '#0a1018c0';
      ctx.fillRect(x - w / 2, y - 7, w, 14);
      ctx.fillStyle = ink.quiet;
      ctx.fillText(text, x, y + 0.5);
      taken.push({ x: x - w / 2, y: y - 7, w, h: 14 });
    }
    // Far from her and close up no distance is in sight. A bar says how far things are.
    const near = best.some((l) => Math.hypot(l.x - middle.x, (l.y - middle.y) / sp) < 1.1 * frame.rim);
    if (!near && !close) {
      const metres = ringStep(Math.min(view.reach, view.near ?? Infinity));
      const text = plotDistance(metres, units);
      const wide = frame.sizeAt([...view.center], metres);
      const w = wide + 6 + ctx.measureText(text).width;
      const bar = { x: free.x + 12, y: free.y + free.h - 22, w, h: 16 };
      scaleBar(ctx, text, wide, bar.x + w, bar.y + 8);
      taken.push(bar);
    }
  },
};

// The beam goes round once in eight seconds. It is bright with the search
// radar on and faint while the carrier only listens. A silent ship has none.
const round = 8;
const beam = 0.9;
export const sweep: PlotLayer = {
  name: 'sweep',
  paint({ ctx, frame, view, air, now, still }) {
    const { posture } = air.carrier;
    if (still || posture === 'silent') return;
    const away = Math.hypot(view.center[0], view.center[1]);
    // From a seat far off the carrier there is no beam to see.
    if (!frame.flat && away > view.near!) return;
    const home = frame.project([0, 0, 0]);
    const sp = Math.sin(view.pitch);
    const angle = ((now / round) % 1) * turn;
    const far = frame.rim + (frame.flat ? away * frame.pixels : 0);
    ctx.save();
    ctx.translate(home.x, home.y);
    ctx.scale(1, sp);
    ctx.rotate(angle);
    const light = ctx.createConicGradient(-beam, 0, 0);
    const strong = posture === 'radar' ? 0.34 : 0.13;
    light.addColorStop(0, shade(ink.ours, 0));
    light.addColorStop(beam / turn, shade(ink.ours, strong));
    light.addColorStop(beam / turn + 0.0001, shade(ink.ours, 0));
    light.addColorStop(1, shade(ink.ours, 0));
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, far, -beam, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = shade(ink.ours, 2 * strong);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(far, 0);
    ctx.stroke();
    ctx.restore();
  },
};
/** How lately the beam went over a place on the screen: 1 just now, 0 long ago. */
export function swept({ air, still, now, frame, view }: PlotScene, x: number, y: number) {
  if (still || air.carrier.posture === 'silent') return 0;
  const home = frame.project([0, 0, 0]);
  const sp = Math.max(0.2, Math.sin(view.pitch));
  const at = Math.atan2((y - home.y) / sp, x - home.x);
  const angle = ((now / round) % 1) * turn;
  const behind = (((angle - at) % turn) + turn) % turn;
  return Math.exp(-behind * 1.6);
}
/** "▲ 12 km": how high over the carrier's plane. Nothing when it is not worth a word. */
export function readHeight(at: Vec3, units: PlotScene['units']) {
  const [x, y, z] = at;
  if (Math.abs(z) < Math.max(500, 0.03 * Math.hypot(x, y))) return '';
  return (z > 0 ? '▲ ' : '▼ ') + plotDistance(Math.abs(z), units);
}
