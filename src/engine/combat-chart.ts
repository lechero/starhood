import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { PD_RANGE, PD_RECOVERY } from '../lib/flight/defense';
import { MISSILE_RANGE } from '../lib/flight/missile';
import { QUIET_RANGE } from '../lib/flight/sensors';
import { subtract } from '../lib/flight/propagator';
import { chartPosition } from '../lib/flight/tracks';
import type { radarDial } from './scope';
import type { FlightSnapshot } from './flight';

type Point = [number, number];

export function combatFrame(
  s: FlightSnapshot,
  w: number,
  h: number,
  zoom: number,
  pan: Point,
  formation = false,
  radar?: ReturnType<typeof radarDial> & { range: number; angle?: number },
) {
  const earth = s.bodies.find((b) => b.body.id === 'earth')!.position;
  const local = Math.hypot(...subtract(s.state.position, earth)) < 2_000_000;
  const base: Vec3 = local ? earth : [0, 0, 0];
  const ship = subtract(s.state.position, base);
  const target = formation ? undefined : s.hostiles.find((t) => t.number === s.combat.target);
  const threat = s.combat.missiles.find((m) => m.incoming && m.ship === s.selected);
  const other = target ? chartPosition(target, local) : threat && !formation ? subtract(threat.position, base) : ship;
  if (radar) {
    const scale = radar.radius / radar.range;
    const angle = radar.angle ?? 0;
    const cos = Math.cos(angle) * scale,
      sin = Math.sin(angle) * scale;
    const project = ([x, y]: Vec3): Point => [
      radar.x + pan[0] + (x - ship[0]) * cos - (y - ship[1]) * sin,
      radar.y + pan[1] - (x - ship[0]) * sin - (y - ship[1]) * cos,
    ];
    return { local, base, ship, other, target, angle, project, scale };
  }
  const [dx, dy] = subtract(other, ship);
  const low = h <= 510 && w >= 540;
  const left = low ? 74 : w >= 1080 && h >= 680 ? 310 : 54;
  const right = w - (low ? 275 : w >= 1080 ? 180 : 76);
  const top = low ? 130 : w >= 1080 ? 195 : 210;
  const bottom = h - (low ? 84 : formation ? 200 : w <= 580 ? 272 : 260) - (s.salvo && !formation && h > 620 ? 42 : 0);
  const width = Math.max(110, right - left),
    height = Math.max(65, bottom - top);
  if (formation && s.formation) {
    const points = s.ships.filter((v) => v.fleet === s.formation!.id).map((v) => subtract(v.position, base));
    const bounds = (i: number) => {
      const values = points.map((point) => point[i]);
      const min = Math.min(...values),
        max = Math.max(...values);
      return { centre: (min + max) / 2, size: max - min + (s.assembling ? 6000 : 2950) };
    };
    const x = bounds(0),
      y = bounds(1);
    const scale = zoom * Math.min(width / x.size, height / y.size);
    const project = (p: Vec3): Point => [
      (left + right) / 2 + pan[0] + (p[0] - x.centre) * scale,
      (top + bottom) / 2 + pan[1] - (p[1] - y.centre) * scale,
    ];
    return { local, base, ship, other, target, angle: 0, project, scale };
  }
  if (s.salvo || s.formation) {
    // Keep nearby ships available to tap even before they join the group.
    // Use observed contacts only. Distant out-of-range ships stay in the picker.
    const points = [ship, other];
    for (const member of s.salvo?.members ?? []) {
      const vessel = s.ships.find((v) => v.id === member.id)!;
      const p = subtract(vessel.position, base);
      if (
        Math.hypot(...subtract(p, ship)) <= QUIET_RANGE ||
        (member.included && target && member.distance <= MISSILE_RANGE)
      )
        points.push(p);
    }
    if (s.formation) {
      for (const v of s.ships) if (v.fleet === s.formation.id) points.push(subtract(v.position, base));
    }
    for (const t of s.hostiles) {
      const p = chartPosition(t, local);
      if (t.live && Math.hypot(...subtract(p, other)) < 30000) points.push(p);
    }
    let axis = 0,
      span = 0;
    for (const p of points) {
      const [x, y] = subtract(p, other);
      const length = Math.hypot(x, y);
      if (length > span) {
        span = length;
        axis = Math.atan2(-y, -x);
      }
    }
    const angle = (width > height ? 0 : Math.PI / 2) - axis;
    const rotate = (p: Vec3): Point => {
      const [x, y] = subtract(p, ship);
      return [x * Math.cos(angle) - y * Math.sin(angle), -x * Math.sin(angle) - y * Math.cos(angle)];
    };
    const rotated = points.map(rotate);
    const bounds = (i: number) => {
      const values = rotated.map((p) => p[i]);
      const a = Math.min(...values),
        b = Math.max(...values);
      return { mid: (a + b) / 2, size: Math.max(6000, b - a) };
    };
    const x = bounds(0),
      y = bounds(1);
    const scale = zoom * Math.min(width / x.size, height / y.size) * 0.94;
    const project = (p: Vec3): Point => {
      const [u, v] = rotate(p);
      return [(left + right) / 2 + pan[0] + (u - x.mid) * scale, (top + bottom) / 2 + pan[1] + (v - y.mid) * scale];
    };
    return { local, base, ship, other, target, angle, project, scale };
  }
  const angle = target || threat ? Math.atan2(height, width) - Math.atan2(dy, dx) : 0;
  const span = Math.max(9000, Math.hypot(dx, dy));
  const scale =
    (zoom * (target?.live || target?.time === s.fleetTime ? 0.86 : 0.72) * Math.hypot(width, height)) / span;
  const c = Math.cos(angle) * scale,
    d = Math.sin(angle) * scale;
  const center: Point = [(left + right) / 2, (top + bottom) / 2];
  const project = ([x, y]: Vec3): Point => {
    x -= ship[0] + dx / 2;
    y -= ship[1] + dy / 2;
    return [center[0] + pan[0] + x * c - y * d, center[1] + pan[1] - x * d - y * c];
  };
  return { local, base, ship, other, target, angle, project, scale };
}

export function drawDefense(
  c: CanvasRenderingContext2D,
  s: FlightSnapshot,
  frame: ReturnType<typeof combatFrame>,
  ranges = true,
) {
  const { project, ship, other, scale } = frame;
  const { defense, targetEvading } = s.combat;
  const center = project(ship);
  const r = PD_RANGE * scale;
  if (ranges && defense.pd && defense.bursts && r > 20) {
    c.save();
    c.translate(...center);
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    if (defense.ready) {
      const shade = c.createRadialGradient(0, 0, 0.62 * r, 0, 0, r);
      shade.addColorStop(0, '#4fdcff02');
      shade.addColorStop(1, '#4fdcff1c');
      c.fillStyle = shade;
      c.fill();
    }
    c.lineWidth = 1.3;
    c.setLineDash([6, 5]);
    c.strokeStyle = defense.ready ? '#62d8efad' : '#9eb9e044';
    c.stroke();
    if (!defense.ready) {
      c.beginPath();
      c.setLineDash([]);
      c.arc(0, 0, r, -TAU / 4, TAU * (0.75 - defense.cooldown / PD_RECOVERY));
      c.strokeStyle = '#71ddffcc';
      c.stroke();
    }
    if (r > 55 && (!defense.remaining || r > 140)) {
      c.fillStyle = '#071428';
      c.fillRect(r - 13, -8, 26, 16);
      c.textAlign = 'center';
      c.fillStyle = defense.ready ? '#86ebff' : '#96abbe';
      c.font = '10px "Geist Mono Variable",monospace';
      c.fillText('PD', r, 3);
    }
    c.restore();
  }
  const mark = (p: Point, side: number, label: string) => {
    c.save();
    c.translate(...p);
    c.font = 'bold 10px "Geist Mono Variable",monospace';
    c.textAlign = side > 0 ? 'left' : 'right';
    c.fillStyle = c.strokeStyle = '#d8b5ff';
    c.lineWidth = 2;
    for (const distance of [30, 36]) {
      c.beginPath();
      c.moveTo(distance * side, -6);
      c.lineTo((distance + 4) * side, 0);
      c.lineTo(distance * side, 6);
      c.stroke();
    }
    c.fillText(label, side * 46, 3);
    c.restore();
  };
  if (defense.remaining) mark(center, 1, 'Δ ' + Math.round(defense.offset) + ' km');
  if (targetEvading) mark(project(other), -1, 'EVADE');
}

export function drawRangeRings(
  c: CanvasRenderingContext2D,
  centre: Point,
  scale: number,
  w: number,
  h: number,
  labels: boolean,
) {
  const spacing = 10 ** Math.floor(Math.log10(130 / scale));
  const step = spacing * scale < 40 ? spacing * 5 : spacing;
  c.save();
  c.translate(...centre);
  c.font = '10px "Geist Mono Variable",monospace';
  c.textAlign = 'center';
  for (let i = 1; i <= Math.ceil(Math.hypot(w, h) / (step * scale)); i++) {
    const radius = i * step * scale;
    c.beginPath();
    c.arc(0, 0, radius, 0, TAU);
    c.strokeStyle = i % 2 ? '#8fd4ff27' : '#8fd4ff18';
    c.lineWidth = 1;
    c.stroke();
    if (i <= 5) {
      for (let j = 0; j < 36; j++) {
        c.rotate(TAU / 36);
        c.fillStyle = j % 3 ? '#8fd4ff35' : '#8fd4ff75';
        c.fillRect(radius - 2, 0, j % 3 ? 4 : 8, 1);
      }
    }
    if (labels && i % 2 === 1 && centre[1] - radius > (w <= 1080 ? 195 : 135)) {
      c.fillStyle = '#92aeca';
      c.fillText((i * step).toLocaleString('en-US') + ' km', 0, -radius - 6);
    }
  }
  c.restore();
}

/** Render the exact integrated path. In the Earth frame every sample uses
 * Earth's position at that sample, including after the engine cuts off. */
export function drawMissiles(
  c: CanvasRenderingContext2D,
  s: FlightSnapshot,
  local: boolean,
  project: (p: Vec3) => Point,
  battle?: ReturnType<typeof combatFrame>,
) {
  if (s.preview || s.appending) return;
  const tactical = !!battle;
  const markers =
    battle && s.salvo
      ? [
          ...s.ships.filter((v) => v.hull).map((v) => project(subtract(v.position, battle.base))),
          ...s.hostiles.map((track) => project(chartPosition(track, local))),
        ]
      : [];
  for (const missile of s.combat.missiles) {
    const points = missile.trail.map((p) => project(local ? subtract(p.position, p.earth) : p.position));
    const [x, y] = points.at(-1)!;
    const prev = points.at(-2) ?? [x - 1, y];
    const colour = missile.incoming ? '#ff6469' : '#80e3ff';
    c.save();
    c.beginPath();
    for (const point of points) c.lineTo(...point);
    c.lineJoin = 'round';
    c.strokeStyle = colour + '32';
    c.lineWidth = tactical ? 7 : 4;
    c.stroke();
    c.strokeStyle = colour;
    c.lineWidth = tactical ? 2 : 1.5;
    c.stroke();
    if (tactical && missile.forecast.length) {
      c.save();
      c.beginPath();
      c.moveTo(x, y);
      for (const point of missile.forecast)
        c.lineTo(...project(local ? subtract(point.position, point.earth) : point.position));
      c.setLineDash([3, 5]);
      c.lineWidth = 1.5;
      c.strokeStyle = colour + 'a6';
      c.stroke();
      c.restore();
    }
    c.translate(x, y);
    if (tactical && !markers.some(([px, py]) => Math.abs(x - px) < 34 && y - py > -6 && y - py < 58)) {
      c.fillStyle = colour;
      c.font = 'bold 11px "Geist Mono Variable", monospace';
      c.textAlign = 'center';
      c.fillText('M' + missile.number, 0, missile.incoming ? -15 : -14);
    }
    c.rotate(Math.atan2(y - prev[1], x - prev[0]));
    if (!tactical) c.scale(0.72, 0.72);
    c.shadowColor = colour;
    c.shadowBlur = 10;
    if (missile.thrust > 0) {
      const plume = c.createLinearGradient(-24, 0, -3, 0);
      plume.addColorStop(0, colour + '00');
      plume.addColorStop(1, colour);
      c.fillStyle = plume;
      c.fillRect(-24, -2, 20, 4);
    }
    c.beginPath();
    c.moveTo(10, 0);
    c.lineTo(-7, 5);
    c.lineTo(-4, 0);
    c.lineTo(-7, -5);
    c.closePath();
    c.fillStyle = '#f8feff';
    c.strokeStyle = colour;
    c.fill();
    c.stroke();
    c.restore();
  }
  for (const event of s.combat.events) {
    const point = event.impact;
    const age = s.fleetTime - event.time;
    if (!point || age > 80) continue;
    const [x, y] = project(local ? subtract(point.position, point.earth) : point.position);
    c.save();
    if (event.beam) {
      const from = project(local ? subtract(event.beam, point.earth) : event.beam);
      const colour = event.danger ? '#ff898e' : '#74ebff';
      c.globalAlpha = 1 - age / 80;
      c.beginPath();
      c.moveTo(...from);
      c.lineTo(x, y);
      c.shadowColor = colour;
      c.shadowBlur = 12;
      c.strokeStyle = colour;
      c.lineWidth = 3;
      c.stroke();
      c.lineWidth = 1;
      c.strokeStyle = '#faffff';
      c.stroke();
      c.shadowBlur = 0;
    }
    c.translate(x, y);
    c.globalAlpha = 1 - age / 80;
    const radius = 18 + age * 0.8;
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, radius);
    glow.addColorStop(0, '#fffada');
    glow.addColorStop(0.3, '#ffb248bb');
    glow.addColorStop(1, '#ff562000');
    c.fillStyle = glow;
    c.fillRect(-radius, -radius, 2 * radius, 2 * radius);
    c.strokeStyle = '#ffcb84';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(0, 0, radius, 0, TAU);
    c.stroke();
    c.restore();
  }
}
