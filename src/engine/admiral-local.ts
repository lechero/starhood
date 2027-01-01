import type { DistanceUnit } from '../lib/astro/admiral-distance';
import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import { fleetKey, type Capital } from './capitals';
import { facilityKey } from './facilities';
import type { DeckStatus, Port } from './ship-ports';
import type { localFrame } from './ship-local';
import type { GridPlane } from './local-command';
import { LOCAL_LIMIT_KM, admiralRange, reachOf } from './admiral-zoom';

type Point = { x: number; y: number };
type Ring = ReturnType<DeckStatus['orbitFor']>;
export type GridPin = { key: string; host: string };
type Target = GridPin & { name: string };
export type GridReading = {
  radius: number;
  center: Target;
  bodies: Target[];
  vessels: Target[];
  stations: Target[];
  block: number;
};

// Positions change every frame. Only refresh the controls when their
// contents change, so the open center picker stays put as ships move.
export function sameGrid(a?: GridReading, b?: GridReading) {
  if (!a || !b) return a === b;
  const same = (left: Target[], right: Target[]) =>
    left.length === right.length && left.every((p, i) => p.key === right[i].key && p.name === right[i].name);
  return (
    a.center.host === b.center.host &&
    a.center.key === b.center.key &&
    a.block === b.block &&
    same(a.bodies, b.bodies) &&
    same(a.vessels, b.vessels) &&
    same(a.stations, b.stations)
  );
}

// Measure from the system being inspected, never from a 2D screen position.
// Looking down the line to a distant planet must not bring it into Local.
export function localPrimary(s: Pick<DeckStatus, 'bodies'>, seed: string, radius: number) {
  const origin = s.bodies.find((p) => p.body.id === seed)!;
  let largest = origin.body;
  for (const { body, position } of s.bodies) {
    if ((body.massKg ?? 0) <= (largest.massKg ?? 0)) continue;
    if (Math.hypot(...subtract(position, origin.position)) <= radius) largest = body;
  }
  return largest.id;
}

// Aim for five whole blocks per radius, using readable distances.
export function blockSize(radius: number) {
  const step = radius / 5;
  const unit = 10 ** Math.floor(Math.log10(step));
  return (
    [1, 1.5, 2, 2.5, 4, 5, 8, 10].reduce((best, n) =>
      Math.abs(Math.log(step / unit / n)) < Math.abs(Math.log(step / unit / best)) ? n : best,
    ) * unit
  );
}

export function gridOrigin(
  s: DeckStatus,
  ring: Ring,
  reach: number,
  pin: GridPin | undefined,
  name: string,
  ships: { ship: Capital; offset: Vec3 }[],
  facilities: { port: Port; offset: Vec3 }[],
) {
  const host = ring.host.id;
  const bodies = s.bodies
    .filter((site) => Math.hypot(...subtract(site.position, ring.position)) <= LOCAL_LIMIT_KM)
    .map(({ body }) => ({ key: body.id, name: body.name, host: body.id }));
  for (const { body, relative } of ring.moons)
    if (Math.hypot(...relative) <= LOCAL_LIMIT_KM && !bodies.some((p) => p.key === body.id))
      bodies.push({ key: body.id, name: body.name, host });
  const vessels = [
    { key: 'aurora', name, host },
    ...ships.map(({ ship }) => ({ key: fleetKey(ship), name: ship.name, host })),
  ];
  const stations = facilities.map(({ port }) => ({ key: facilityKey(port), name: port.name, host }));
  const key = pin?.key;
  const center = [...bodies, ...vessels, ...stations].find((item) => item.key === key) ?? {
    key: '',
    name: ring.host.name,
    host,
  };
  const origin: Vec3 =
    center.key === 'aurora'
      ? subtract(s.state.position, ring.position)
      : (ships.find(({ ship }) => fleetKey(ship) === center.key)?.offset ??
        facilities.find(({ port }) => facilityKey(port) === center.key)?.offset ??
        ring.moons.find(({ body }) => body.id === center.key)?.relative ?? [0, 0, 0]);
  const radius = reachOf(ring.host);
  const reading: GridReading = { radius, center, bodies, vessels, stations, block: blockSize(reach) };
  return { origin, reading };
}

// Inverse of the orthographic chart on the ecliptic through the grid origin.
// At grazing angles a pixel can span an entire column, so don't guess.
export function gridPoint(p: Point, kmPerPixel: number, angle: number, polar: number): Vec3 | undefined {
  const tilt = Math.cos(polar);
  if (Math.abs(tilt) < 0.08) return;
  const x = p.x * kmPerPixel,
    y = (p.y * kmPerPixel) / tilt;
  return [x * Math.cos(angle) + y * Math.sin(angle), x * Math.sin(angle) - y * Math.cos(angle), 0];
}

type Frame = ReturnType<typeof localFrame>;

// The line work, orbital tracks, models and picking all use the same basis.
// Keep the middle deck bright and the upper and lower decks open in front.
export function drawBlockGrid(ctx: CanvasRenderingContext2D, frame: GridPlane, stems: Vec3[]) {
  const { grid, reach, radius, project } = frame;
  if (!grid) return;
  const {
    origin,
    reading: { block },
  } = grid;
  const at = (x: number, y: number, z: number) =>
    project([origin[0] + x * block, origin[1] + y * block, origin[2] + z * block]);
  const segment = (a: Point, b: Point) => {
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  };
  const line = (ink: string, width = 1) => {
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.beginPath();
  };
  ctx.save();
  const half = Math.max(2, Math.round((reach / block) * 0.78));
  const depth = Math.max(1, Math.round(half / 2));
  const layer = (i: number, z: number) => {
    segment(at(i, -half, z), at(i, half, z));
    segment(at(-half, i, z), at(half, i, z));
  };
  const originAt = at(0, 0, 0);
  // Continue the chart under the HUD all the way to the edges. At low
  // elevations fade the distant lines before they merge into a solid band.
  const width = ctx.canvas.clientWidth,
    height = ctx.canvas.clientHeight;
  const step = (block * radius) / reach;
  const slope = Math.abs(Math.cos(frame.polar));
  const extentPx = Math.hypot(width, height) * 0.62;
  const edge = Math.min(42, Math.ceil(extentPx / (step * Math.max(0.18, slope))));
  const fade = ctx.createRadialGradient(originAt.x, originAt.y, 0, originAt.x, originAt.y, extentPx);
  fade.addColorStop(0, '#65c9f516');
  fade.addColorStop(0.52, '#65c9f52d');
  fade.addColorStop(1, '#65c9f506');
  ctx.save();
  ctx.globalAlpha *= Math.min(1, slope * 5);
  ctx.beginPath();
  for (let i = -edge; i <= edge; i++) {
    segment(at(i, -edge, 0), at(i, edge, 0));
    segment(at(-edge, i, 0), at(edge, i, 0));
  }
  ctx.strokeStyle = fade;
  ctx.stroke();
  ctx.beginPath();
  ctx.setLineDash([2, 5]);
  for (let x = -edge; x <= edge; x += 2)
    for (let y = -edge; y <= edge; y += 2) {
      if (Math.max(Math.abs(x), Math.abs(y)) <= half) continue;
      const p = at(x, y, 0);
      if (Math.abs(p.x - originAt.x) > width / 2 || Math.abs(p.y - originAt.y) > height / 2 + step) continue;
      segment(at(x, y, -1), at(x, y, 1));
    }
  ctx.stroke();
  ctx.restore();
  const glow = ctx.createRadialGradient(originAt.x, originAt.y, 0, originAt.x, originAt.y, radius);
  glow.addColorStop(0, '#086b9030');
  glow.addColorStop(1, '#086b9000');
  ctx.fillStyle = glow;
  ctx.fillRect(originAt.x - radius, originAt.y - radius, 2 * radius, 2 * radius);
  ctx.beginPath();
  for (let i = -half; i <= half; i++) layer(i, 0);
  line('#6cdbff57');
  const side = Math.abs(Math.sin(frame.polar));
  if (side > 0.08) {
    ctx.save();
    ctx.globalAlpha *= Math.min(1, side * 2);
    for (const sign of [-1, 1]) {
      const z = sign * depth;
      for (let i = 1 - half; i < half; i++) layer(i, z);
      line('#80bff426', 0.85);
      layer(half, z);
      layer(-half, z);
      line('#89cfff5c');
      for (let i = 1 - half; i < half; i++) {
        segment(at(sign * half, i, -depth), at(sign * half, i, depth));
        segment(at(i, sign * half, -depth), at(i, sign * half, depth));
      }
      for (let k = 1 - depth; k < depth; k++) {
        if (k === 0) continue;
        layer(sign * half, k);
      }
      line('#86cafa32');
    }
    for (const x of [-half, half])
      for (const y of [-half, half]) {
        segment(at(x, y, -depth), at(x, y, depth));
        line('#8dd9ff73');
        for (const z of [-depth, depth]) {
          const corner = at(x, y, z);
          segment(corner, at(x - Math.sign(x) * 0.22, y, z));
          segment(corner, at(x, y - Math.sign(y) * 0.22, z));
          segment(corner, at(x, y, z - Math.sign(z) * 0.22));
        }
        line('#a0efffc4', 1.5);
      }
    ctx.restore();
  }
  // The range circle lies on the actual plane of the blocks.
  const extent = reach / block;
  for (let i = 0; i <= 144; i++) {
    const a = (i * TAU) / 144;
    const p = at(extent * Math.cos(a), extent * Math.sin(a), 0);
    ctx.lineTo(p.x, p.y);
  }
  line('#62e7dd99', 1.2);
  for (let i = 0; i < 96; i++) {
    const a = (i * TAU) / 96,
      tick = extent * (i % 8 ? 0.984 : 0.954);
    segment(at(tick * Math.cos(a), tick * Math.sin(a), 0), at(extent * Math.cos(a), extent * Math.sin(a), 0));
  }
  line('#78f1de92');
  ctx.setLineDash([4, 5]);
  segment(at(-extent, 0, 0), at(extent, 0, 0));
  segment(at(0, -extent, 0), at(0, extent, 0));
  line('#74fffba3');
  segment(at(0, 0, -depth - 0.65), at(0, 0, depth + 0.65));
  line('#a7b5ffc7');
  ctx.setLineDash([]);
  ctx.font = '600 11px ui-monospace,monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const axis = (p: Point, label: string, ink: string) => {
    ctx.fillStyle = '#061827ee';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.fillText(label, p.x, p.y);
    ctx.beginPath();
  };
  axis(at(extent, 0, 0), 'X', '#74f6e2');
  axis(at(0, extent, 0), 'Y', '#84daff');
  if (side > 0.35) axis(at(0, 0, depth + 0.65), 'Z', '#c2baff');
  ctx.fillStyle = '#97eaffab';
  for (let x = -half; x <= half; x++)
    for (let y = -half; y <= half; y++) {
      const p = at(x, y, 0);
      ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
    }
  // Vertical stems give each vessel's height relative to the chosen plane.
  for (const offset of stems) {
    const [x, y, z] = subtract(offset, origin);
    if (Math.hypot(x, y, z) > reach || (Math.abs(z) * radius) / reach < 6) continue;
    const base = at(x / block, y / block, 0);
    segment(base, project(offset));
    line(z > 0 ? '#82ffdf99' : '#aca7ff99');
    ctx.fillRect(base.x - 1.5, base.y - 1.5, 3, 3);
  }

  ctx.restore();
}

// Draw above the chart's cutouts and labels so even a station sharing a
// pixel with the planet has a clear mark when it is the chosen center.
export function drawGridCursor(ctx: CanvasRenderingContext2D, frame: Frame, pointer?: Point, units?: DistanceUnit) {
  const { grid, reach, radius, project, view } = frame;
  if (!grid) return;
  const {
    origin,
    reading: { block, center },
  } = grid;
  const originAt = project(origin);
  ctx.save();
  if (center.key) {
    const r = Math.min(42, Math.max(14, (frame.fleet.find((p) => fleetKey(p.ship) === center.key)?.size ?? 0) * 0.7));
    ctx.beginPath();
    for (const x of [-1, 1])
      for (const y of [-1, 1]) {
        ctx.moveTo(originAt.x + x * r, originAt.y + y * (r - 6));
        ctx.lineTo(originAt.x + x * r, originAt.y + y * r);
        ctx.lineTo(originAt.x + x * (r - 6), originAt.y + y * r);
      }
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#82ffea';
    ctx.stroke();
  }
  // A contact supplies its height. Empty space samples the ecliptic.
  if (pointer) {
    const near = (p: Point) => Math.hypot(p.x - pointer.x, p.y - pointer.y) < 12;
    const ship = frame.resolved && frame.fleet.find((p) => p.shown > 0.2 && near(p));
    const contact =
      near(frame.ship) && !frame.ship.outside
        ? frame
        : ship ||
          frame.runs.find((p) => p.ink * p.shown > 0.2 && near(p)) ||
          (frame.resolved && frame.facilities.find((p) => near(project(p.offset)))) ||
          frame.planets.find((p) => p.visible && near(p));
    const v = contact
      ? subtract(contact.offset, origin)
      : gridPoint({ x: pointer.x - originAt.x, y: pointer.y - originAt.y }, reach / radius, frame.angle, frame.polar);
    if (v && Math.hypot(...v) <= LOCAL_LIMIT_KM && Math.hypot(...v) > 1e-6) {
      const at = (x: number, y: number, z: number) =>
        project([origin[0] + x * block, origin[1] + y * block, origin[2] + z * block]);
      const [x, y, z] = v.map((n) => Math.floor(n / block));
      const face = (k: number) => [at(x, y, k), at(x + 1, y, k), at(x + 1, y + 1, k), at(x, y + 1, k)];
      const a = face(z),
        b = face(z + 1);
      for (const points of [a, b]) {
        ctx.beginPath();
        for (const p of points) ctx.lineTo(p.x, p.y);
        ctx.closePath();
        ctx.fillStyle = '#51f9e923';
        ctx.fill();
        ctx.strokeStyle = '#79ffeaab';
        ctx.stroke();
      }
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        ctx.moveTo(a[i].x, a[i].y);
        ctx.lineTo(b[i].x, b[i].y);
      }
      ctx.stroke();
      const text = 'X ' + x + '   Y ' + y + '   Z ' + z + '    ' + admiralRange(Math.hypot(...v), units);
      ctx.font = '500 11px ui-monospace,monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const w = ctx.measureText(text).width + 16;
      const { left, right, bottom } = frame.clear;
      const cx = view.centre.x + Math.min(right - w / 2 - 8, Math.max(left + w / 2 + 8, pointer.x - view.centre.x));
      const cy = Math.min(view.centre.y + bottom - 16, pointer.y + 28);
      ctx.fillStyle = '#031322ed';
      ctx.beginPath();
      ctx.roundRect(cx - w / 2, cy - 11, w, 22, 4);
      ctx.fill();
      ctx.fillStyle = '#92f5ed';
      ctx.fillText(text, cx, cy);
    }
  }
  ctx.restore();
}
