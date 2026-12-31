import { SECONDS_PER_DAY, TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { siteFix, type GroundSite } from './ground-sites';
import type { DeckStatus } from './ship-ports';

type Ring = ReturnType<DeckStatus['orbitFor']>;
type Point = { x: number; y: number };

// Civilian pads use the same latitude, longitude and spin as the textured
// worlds. They have no radar, ordnance, contracts or docking slots.
const pad = (world: string, name: string, lat: number, lon: number): GroundSite =>
  ({ id: world + '/' + name, world, name, at: [lat, lon] });
export const starports = [
  pad('earth', 'Kourou', 5.2, -52.8), pad('earth', 'Malindi', -3, 40.2),
  pad('earth', 'Tanegashima', 30.4, 131), pad('earth', 'Kodiak', 57.4, -152.3),
  pad('moon', 'Tranquillity Base', 0.7, 23.5), pad('moon', 'Plato', 51.6, -9.3), pad('moon', 'Tsiolkovsky', -20, 129),
  pad('mars', 'Tharsis', -2, -112), pad('mars', 'Syrtis', 8.4, 69.5), pad('mars', 'Arcadia', 45, -160),
  pad('mercury', 'Caloris', 30, 163), pad('mercury', 'Victoria', 50, -30),
  pad('venus', 'Ishtar', 58, 24), pad('venus', 'Aphrodite', -5, 105),
  pad('ceres', 'Occator', 20, -121), pad('ceres', 'Dantu', 24, 138),
  pad('vesta', 'Marcia', 10, -170), pad('vesta', 'Albia', 49, 92),
  pad('psyche', 'Ferrum', 35, 18), pad('psyche', 'Forge', 5, -152),
  pad('pallas', 'Freehold', 42, 42), pad('pallas', 'Athena', -20, -138),
];
export const hasStarports = (world: string) => starports.some(site => site.world === world);

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// One tender per starport. Choose the closest numbered berth at the
// scheduled turnaround, keeping that destination for both legs of a trip.
// The flight is derived from the voyage clock, including after reload.
export function surfaceFlights(ring: Ring, jd: number, elapsed: number, earth?: Vec3) {
  const sites = starports.filter(site => site.world === ring.host.id);
  const duration = Math.min(3600, ring.period * 0.22);
  return sites.map((site, index) => {
    const cycle = (elapsed / duration + (index + 0.23) / sites.length) % 1;
    const inbound = cycle > 0.5;
    const fraction = Math.min(cycle, 1 - cycle) * 2;
    const until = (0.5 - cycle) * duration;
    const atDock = siteFix(site, ring.host, jd + until / SECONDS_PER_DAY, earth).at;
    const phase = Math.atan2(dot(atDock, ring.slots[2]), dot(atDock, ring.slots[0])) - TAU * until / ring.period;
    const slot = (Math.round(8 * phase / TAU) + 8) % 8;
    const start = siteFix(site, ring.host, jd, earth).at;
    const end = ring.slots[slot];
    const radius = ring.host.radiusKm;
    // Climb clear of the pad before turning downrange. Interpolating radius
    // and direction separately keeps the path above the entire sphere.
    const point = (t: number): Vec3 => {
      if (t <= 0) return start;
      if (t >= 1) return end;
      const turn = t * t * (3 - 2 * t);
      const dir = start.map((v, i) => (1 - turn) * v / radius + turn * end[i] / ring.radius) as Vec3;
      const scale = (radius + (ring.radius - radius) * t) / Math.hypot(...dir);
      return [dir[0] * scale, dir[1] * scale, dir[2] * scale];
    };
    return { site, start, end, slot, inbound, point, progress: fraction * fraction * (3 - 2 * fraction) };
  });
}

const ascent = '#72f1ed', descent = '#ffbe6d';

export function drawStarports(
  ctx: CanvasRenderingContext2D,
  flights: ReturnType<typeof surfaceFlights>,
  project: (v: Vec3) => Point,
  depth: (v: Vec3) => number,
  radius: number,
  label: (site: Point, name: string) => void,
) {
  const visible = (p: Point, v: Vec3) => depth(v) <= 0 || Math.hypot(p.x, p.y) >= radius;
  const pads: { p: Point; name: string }[] = [];
  ctx.save();
  ctx.lineJoin = 'round';
  for (const { site, start, progress, point, inbound } of flights) {
    const color = inbound ? descent : ascent;
    const origin = project(start);
    if (depth(start) < 0) pads.push({ p: origin, name: site.name });
    // Break the lane where it disappears behind the globe.
    ctx.beginPath();
    let pen = false;
    for (let i = 0; i <= 32; i++) {
      const v = point(i / 32);
      const p = project(v);
      if (!visible(p, v)) { pen = false; continue; }
      if (pen) ctx.lineTo(p.x, p.y);
      else ctx.moveTo(p.x, p.y);
      pen = true;
    }
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = color + 'c0';
    ctx.setLineDash([3, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    const v = point(progress), p = project(v);
    if (!visible(p, v)) continue;
    const from = project(point(progress - 0.01)), to = project(point(progress + 0.01));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(to.y - from.y, to.x - from.x) + (inbound ? Math.PI : 0));
    const scale = Math.min(1.2, Math.max(0.82, radius / 127), 9 * progress, 9 * (1 - progress));
    ctx.scale(scale, scale);
    const plume = ctx.createLinearGradient(-18, 0, -3, 0);
    plume.addColorStop(0, color + '00');
    plume.addColorStop(1, color);
    ctx.fillStyle = plume;
    ctx.fillRect(-18, -1.5, 15, 3);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#04152c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
  for (const { p, name } of pads) {
    ctx.fillStyle = '#06172b';
    ctx.strokeStyle = '#ffeabb';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffbf63';
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    label(p, name);
  }
  ctx.restore();
}
