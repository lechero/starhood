import { Quaternion, Vector3 } from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import type { MapHit } from './ship-rendezvous';
import type { BattleLayer } from './vessel-battle-view';
import { drawContacts } from './vessel-battle-overlay';
import type { TrackLayers } from './battle-tracks';

type Point = { x: number; y: number };
type Box = Omit<MapHit, 'id'>;
type BattleAnchor = Point & { r: number };
const clamp = (x: number, limit: number) => Math.min(limit, Math.max(-limit, x));

// The engagement spans kilometres even on an AU chart. Keep its fix on
// Aurora and find space for the enlarged tracks clear of other chart ink.
export function battlePlacement(width: number, height: number, ship: BattleAnchor, obstacles: Box[], tracks: boolean) {
  const expanded = tracks && height >= 144 && width >= 216;
  const w = expanded ? Math.min(304, Math.max(208, width * 0.5)) : 156;
  const h = expanded ? Math.min(196, Math.max(132, height * 0.35)) : 34;
  const right = Math.max(0, (width - w) / 2 - 4);
  const bottom = Math.max(0, (height - h) / 2 - 4);
  // Arrival focus may leave the entire departure system off the chart.
  const edge = Math.max(
    1,
    Math.abs(ship.x) / Math.max(1, width / 2 - 14),
    Math.abs(ship.y) / Math.max(1, height / 2 - 14),
  );
  const anchor = { x: ship.x / edge, y: ship.y / edge, r: edge > 1 ? 10 : ship.r };
  const gap = anchor.r + 34;
  let best = Infinity;
  let x = 0,
    y = 0;
  for (const dx of [0, -1, 1, -1.5, 1.5]) {
    for (const dy of [1, -1, 0, 1.5, -1.5]) {
      if (!dx && !dy) continue;
      const cx = clamp(anchor.x + dx * (w / 2 + gap), right);
      const cy = clamp(anchor.y + dy * (h / 2 + gap), bottom);
      const distance = Math.hypot(
        Math.max(0, Math.abs(cx - anchor.x) - w / 2),
        Math.max(0, Math.abs(cy - anchor.y) - h / 2),
      );
      let cost = Math.abs(distance - gap) + 10 * Math.max(0, gap - distance);
      for (const box of obstacles) {
        const overlapX = (box.w + w) / 2 - Math.abs(box.x - cx);
        const overlapY = (box.h + h) / 2 - Math.abs(box.y - cy);
        if (overlapX > 0 && overlapY > 0) cost += Math.min(overlapX, overlapY) * 4;
      }
      if (cost < best) {
        x = cx;
        y = cy;
        best = cost;
      }
    }
  }
  // Put the label next to the leader so the tracks extend away from
  // the fix. Keep the point of attachment stable as contacts move.
  const above = y < anchor.y - h / 2;
  const tagX = x + (anchor.x > x ? 1 : -1) * (w / 2 - 78);
  const tagY = y + (above ? 1 : -1) * (h / 2 - 17);
  return { x, y, w, h, anchor, expanded, outside: edge > 1, tagX, tagY, above };
}

// Orthographic projection on the current camera axes. The hull attitude
// rotates the metre coordinates exactly as it does for the local meshes.
export function chartProjection({ game }: BattleLayer, attitude: Quaternion, eye: Quaternion, w: number, h: number) {
  const rotation = eye.clone().invert().multiply(attitude);
  const point = new Vector3();
  const rotate = (p: Vec3) => point.fromArray(p).applyQuaternion(rotation);
  const min = rotate(game.flag.position).clone();
  const max = min.clone();
  for (const unit of game.units) {
    const p = rotate(unit.position);
    min.min(p);
    max.max(p);
  }
  const scale = Math.min((w - 86) / Math.max(8500, max.x - min.x), (h - 44) / Math.max(3800, max.y - min.y));
  const centre = min.lerp(max, 0.5);
  function project(p: Vec3) {
    const { x, y } = rotate(p).sub(centre).multiplyScalar(scale);
    return { x: w / 2 + x, y: h / 2 - y, visible: true };
  }
  return { project, scale };
}

export function drawBattleChart(
  ctx: CanvasRenderingContext2D,
  battle: BattleLayer,
  layout: ReturnType<typeof battlePlacement>,
  attitude: Quaternion,
  eye: Quaternion,
  tracks: TrackLayers = { history: true, forecast: false, possible: false, heat: false },
): MapHit[] {
  const { x, y, w, h, anchor, expanded, outside, tagX, tagY, above } = layout;
  ctx.save();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#ff9988';
  const bearing = Math.atan2(tagY - anchor.y, tagX - anchor.x);
  const radius = anchor.r;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.arc(anchor.x, anchor.y, radius, a + 0.26, a + 1.31);
    ctx.stroke();
  }
  if (outside) {
    ctx.save();
    ctx.translate(anchor.x, anchor.y);
    ctx.rotate(Math.atan2(anchor.y, anchor.x));
    ctx.beginPath();
    ctx.moveTo(-3, -4);
    ctx.lineTo(5, 0);
    ctx.lineTo(-3, 4);
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(anchor.x + radius * Math.cos(bearing), anchor.y + radius * Math.sin(bearing));
  ctx.lineTo(tagX, tagY);
  ctx.strokeStyle = '#ffac90';
  ctx.stroke();
  if (!expanded) {
    ctx.restore();
    return [];
  }
  const height = h - 34;
  const { scale, project } = chartProjection(battle, attitude, eye, w, height);
  const top = y - h / 2 + (above ? 0 : 34);
  // Only darken the chart behind the ink. Orbit lines remain continuous
  // and chart objects in the unmarked space are still selectable.
  ctx.save();
  ctx.translate(x, top + height / 2);
  ctx.scale(w * 0.67, height * 0.83);
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  halo.addColorStop(0, '#04101fe8');
  halo.addColorStop(0.52, '#04101fc2');
  halo.addColorStop(1, '#04101f00');
  ctx.fillStyle = halo;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
  const km = [10, 5, 2, 1, 0.5].find((km) => km * scale * 1000 <= w - 178) ?? 0.5;
  const length = km * scale * 1000;
  const mid = tagX > x ? tagX - 94 - length / 2 : tagX + 94 + length / 2;
  ctx.save();
  ctx.translate(mid, tagY);
  ctx.beginPath();
  ctx.moveTo(-length / 2, 5);
  ctx.lineTo(-length / 2, 9);
  ctx.lineTo(length / 2, 9);
  ctx.lineTo(length / 2, 5);
  ctx.strokeStyle = '#a1bad0';
  ctx.stroke();
  ctx.fillStyle = '#c6d9e8';
  ctx.font = '500 10px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(km + ' km', 0, 1);
  ctx.restore();
  ctx.restore();
  return drawContacts(ctx, battle, {
    left: x - w / 2,
    top,
    w,
    h: height,
    compact: true,
    // The inset exists to show tracks. Keep the history whatever else is on.
    tracks: { ...tracks, history: true },
    overview: 0,
    project,
    size: (_, metres) => metres * scale,
  });
}
