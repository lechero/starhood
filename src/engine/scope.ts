import type { FlightSnapshot } from './flight';
import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { predict } from '../lib/flight/prediction';
import { subtract } from '../lib/flight/propagator';

export const ranges = [2500, 5000, 10000, 20000, 40000, 80000, 160000, 500000, 3000000, 6000000];
export const defaultRange = 40000;

export function autoRange(distance: number | null) {
  if (distance === null) return defaultRange;
  return ranges.find((range) => range >= distance * 1.3) ?? ranges.at(-1)!;
}

// Keep the remaining approach and the latest lead point in the scope.
// Changing the tactical lock must still allow inspection of other contacts.
export function interceptRange(s: FlightSnapshot) {
  const route = s.interceptDraft?.course ?? s.course;
  const pass = route?.intercept;
  if (!route || !pass || pass.number !== s.combat.target) return autoRange(s.combat.range);
  const centre = s.bodies.find((b) => b.body.id === route.origin)!.position;
  const ship = subtract(s.state.position, centre);
  const target = s.prediction ? predict(s.prediction, route.arrival - s.fleetTime) : pass.predicted;
  let span = Math.max(s.combat.range ?? 0, Math.hypot(...subtract(target, ship)));
  for (const [i, p] of route.samples.entries()) {
    if (p.elapsed <= s.fleetTime) continue;
    const relative = subtract(p.position, route.originPath[i]);
    span = Math.max(span, Math.hypot(...subtract(relative, ship)));
  }
  return Math.max(2500, Math.ceil((span * 1.22) / 1000) * 1000);
}

export function zoomRange(range: number, factor: number) {
  return Math.max(ranges[0], Math.min(ranges.at(-1)!, range / factor));
}

export function bearing(origin: Vec3, fix: Vec3) {
  const [x, y] = subtract(fix, origin);
  return String((360 + Math.round((360 * Math.atan2(x, y)) / TAU)) % 360).padStart(3, '0') + '°';
}

/** Keep the command ship fixed in the space between the flight HUD and
 * the weapons dock. The outer ring represents the selected radius in km. */
export function radarDial(w: number, h: number, bottom: number) {
  const landscape = h <= 510 && w >= 540;
  const desktop = w >= 1080 && h >= 680;
  const top = landscape ? 64 : w >= 840 ? 82 : w <= 580 ? (h < 670 ? 144 : 178) : 227;
  const left = landscape ? 92 : desktop ? 285 : w >= 840 ? 210 : 12;
  const right = landscape ? w - 262 : desktop ? w - 304 : w >= 840 ? w - 210 : w - 58;
  const base = landscape ? h - 52 : bottom - 8;
  const margin = desktop ? 32 : 22;
  const radius = Math.max(40, Math.min(right - left, base - top) / 2 - margin);
  return { x: (left + right) / 2, y: (top + base) / 2, radius };
}

export function drawRadar(
  c: CanvasRenderingContext2D,
  s: Pick<FlightSnapshot, 'fleetTime'> & { sensors: Pick<FlightSnapshot['sensors'], 'lastPulse'> },
  dial: ReturnType<typeof radarDial>,
  motion: boolean,
) {
  const { x, y, radius: r } = dial;
  c.save();
  c.translate(x, y);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = (r < 150 ? 9 : 11) + 'px "Geist Mono Variable",monospace';
  const arc = (radius: number, stroke: string, fill?: CanvasGradient) => {
    c.beginPath();
    c.arc(0, 0, radius, 0, TAU);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    c.strokeStyle = stroke;
    c.stroke();
  };
  const ray = (a: number, start: number, end: number, color: string) => {
    const u = Math.sin(a),
      v = -Math.cos(a);
    c.beginPath();
    c.moveTo(u * start, v * start);
    c.lineTo(u * end, v * end);
    c.strokeStyle = color;
    c.stroke();
  };
  c.lineWidth = 1;
  const wash = c.createRadialGradient(0, 0, 0, 0, 0, r);
  wash.addColorStop(0, '#3868981a');
  wash.addColorStop(0.85, '#2d6d9a0c');
  wash.addColorStop(1, '#52b9ff24');
  arc(r, '#81dfff9c', wash);
  for (let i = 1; i < 4; i++) arc((i * r) / 4, '#86cdff44');
  c.setLineDash([2, 5]);
  for (let i = 0; i < 12; i++) ray((i * TAU) / 12, 22, r, i % 3 ? '#7fcaff34' : '#92dfff80');
  c.setLineDash([]);
  for (let i = 0; i < 120; i++) {
    const a = (TAU * i) / 120;
    const major = i % 10 === 0;
    ray(a, r - (major ? 9 : i % 5 ? 3 : 6), r, major ? '#c5f6ff' : '#83caff70');
    if (major && (r > 125 || i % 30 === 0)) {
      c.fillStyle = i % 30 ? '#9dbdda' : '#abedff';
      c.fillText(String(i * 3).padStart(3, '0') + '°', Math.sin(a) * (r + 15), -Math.cos(a) * (r + 15));
    }
  }
  if (motion) {
    // Animation follows the fleet clock so pause freezes the scan as well.
    const a = (TAU * (s.fleetTime % 180)) / 180 - 0.76;
    const sweep = c.createConicGradient(a - TAU / 4, 0, 0);
    sweep.addColorStop(0, '#74d6ff00');
    sweep.addColorStop(0.86, '#74d6ff00');
    sweep.addColorStop(1, '#74d6ff25');
    arc(r, '#8bdcff22', sweep);
    ray(a, 18, r, '#79daff94');
    const pulse = s.sensors.lastPulse;
    if (pulse !== null && pulse <= s.fleetTime && s.fleetTime - pulse < 90)
      arc(r * (0.08 + (0.92 * (s.fleetTime - pulse)) / 90), '#d0edff');
  }
  c.restore();
}
