import { AU_KM, TAU } from '../lib/astro/constants';
import { elementsAt, solveKepler, perifocalBasis, pointAtE, type Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import { earthFrame, type MapHit } from './ship-rendezvous';
import type { DeckStatus } from './ship-ports';
import type { Projection } from './ship-tactical';
import { encounter, type AssistSettings } from './ship-assist';
import { motionAt, velocityAngles } from './ship-speed';
import { screenDirection } from './ship-transit';

export const transferDistances = [100000, 1000000, 0.1 * AU_KM, AU_KM, 10 * AU_KM];
export type TransferLayers = { tracks: boolean; assist?: AssistSettings };

// Use exactly the translating frame of the sampled trajectory, including
// during planning. Once moored, the local orbit becomes the current track.
export function flightVector(s: DeckStatus) {
  const c = s.course;
  const frame = c && s.state.elapsed < c.arrival ? (earthFrame(c) ? 'earth' : 'sun') : s.motion.trackFrame;
  const { velocity, speed } = motionAt(s, frame);
  return { frame, speed, ...velocityAngles(velocity) };
}

type Box = Omit<MapHit, 'id'>;

// A short arc behind each world in its parent frame. Anchor the arc
// to the same ephemeris fix that owns the textured sphere and tap target.
export function orbitArc(site: DeckStatus['bodies'][number], s: DeckStatus) {
  if (!site.body.orbit) return [];
  const el = elementsAt(site.body.orbit, s.jd);
  const x: Vec3 = [0, 0, 0],
    y: Vec3 = [0, 0, 0],
    now: Vec3 = [0, 0, 0];
  perifocalBasis(el, x, y);
  el.a *= AU_KM;
  const start = solveKepler(el.M, el.e);
  pointAtE(el, x, y, start, now, 0);
  const anchor = subtract(site.position, s.state.position);
  const points = [anchor];
  for (let i = 1; i <= 36; i++) {
    const p: Vec3 = [0, 0, 0];
    pointAtE(el, x, y, start - i / 48, p, 0);
    for (let j = 0; j < 3; j++) p[j] = anchor[j] + (p[j] - now[j]);
    points.push(p);
  }
  return points;
}

function drawOrbitArcs(ctx: CanvasRenderingContext2D, dial: Projection, s: DeckStatus) {
  for (const site of s.bodies) {
    const from = dial.project(subtract(site.position, s.state.position));
    if (from.r > dial.radius || from.r < dial.inner * 1.6) continue;
    ctx.save();
    const points = orbitArc(site, s).map(dial.project);
    ctx.strokeStyle = site.body.color;
    ctx.lineWidth = site.body.id === s.target ? 1.8 : 1.15;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      if (b.r > dial.radius || Math.hypot(a.x - b.x, a.y - b.y) > dial.radius / 4) break;
      ctx.globalAlpha *= 0.92;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// A ship-centred logarithmic chart. The guide marks indicate distance,
// independent of the installed sensors and weapon envelopes.
export function transferGuides(ctx: CanvasRenderingContext2D, dial: Projection, s: DeckStatus, tracks: boolean) {
  const { radius: r, flatten, angle } = dial;
  const small = r < 200;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * Math.abs(flatten), 0, 0, TAU);
  ctx.strokeStyle = '#6999b787';
  ctx.stroke();
  const wash = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  wash.addColorStop(0, '#2ba5c41a');
  wash.addColorStop(1, '#297bbb07');
  ctx.fillStyle = wash;
  ctx.fill();
  for (let i = 0; i < 72; i++) {
    const a = angle + (i * TAU) / 72;
    const major = i % 9 === 0;
    const start = dial.point(a, major ? r - 6 : r);
    const end = dial.point(a, r + (major ? 7 : 3));
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.strokeStyle = major ? '#adcde0' : '#6588ab9c';
    ctx.stroke();
  }
  ctx.setLineDash([2, 6]);
  ctx.strokeStyle = '#83b7e355';
  for (const distance of transferDistances) {
    const d = dial.toPixels(distance);
    if (d > r * 0.94 || d < dial.inner + 8) continue;
    ctx.beginPath();
    ctx.ellipse(0, 0, d, d * Math.abs(flatten), 0, 0, TAU);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  if (tracks) drawOrbitArcs(ctx, dial, s);
  const sun = dial.project(s.state.position.map((x) => -x) as Vec3);
  const compass: Box[] = [];
  if (sun.r < r && Math.hypot(sun.x, sun.y) > dial.inner + 10) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 1, sun.x, sun.y, 24);
    glow.addColorStop(0, '#fff6b8');
    glow.addColorStop(0.2, '#ffb34eaf');
    glow.addColorStop(1, '#ff8b1d00');
    ctx.fillStyle = glow;
    ctx.fillRect(sun.x - 24, sun.y - 24, 48, 48);
    ctx.fillStyle = '#ffdb9c';
    ctx.fillText('Sun', sun.x, sun.y + 17);
    compass.push({ ...sun, w: 32, h: 44 });
  }
  // The purple arrow is a direction vector. Its length is kept readable
  // independently of the range scale and the speed is shown in telemetry.
  const vector = flightVector(s);
  let heading = 0;
  if (vector.track !== null) {
    const dir = screenDirection(vector.track, vector.elevation ?? 0, angle, dial.polar);
    const length = Math.hypot(dir.x, dir.y);
    heading = Math.atan2(dir.x, -dir.y);
    if (length > 0.04) {
      const tip = dial.inner + Math.min(small ? 48 : 85, r * 0.29) * length;
      ctx.save();
      ctx.rotate(heading);
      ctx.strokeStyle = '#ceb2ff';
      ctx.lineWidth = 2;
      ctx.shadowBlur = 6;
      ctx.shadowColor = '#ad80ff';
      ctx.beginPath();
      ctx.moveTo(0, -dial.inner);
      ctx.lineTo(0, -tip);
      ctx.moveTo(-4, -tip + 8);
      ctx.lineTo(0, -tip);
      ctx.lineTo(4, -tip + 8);
      ctx.stroke();
      ctx.restore();
      compass.push({ x: (dir.x * tip) / length, y: (dir.y * tip) / length, w: 16, h: 16 });
    }
  }
  ctx.restore();
  return { compass, heading };
}

export function transferMilestones(
  ctx: CanvasRenderingContext2D,
  dial: Projection,
  s: DeckStatus,
  route: (i: number) => Vec3,
) {
  const c = s.course!;
  const marks: { x: number; y: number; text: string }[] = [];
  const phases = [
    [c.cutoff, 'Coast'],
    [c.flip, 'Flip'],
    [c.brake, 'Brake'],
  ] as const;
  for (const [time, text] of phases) {
    if (time <= s.state.elapsed) continue;
    const i = c.samples.findIndex((sample) => sample.elapsed >= time);
    if (i < 1) continue;
    const left = c.samples[i - 1];
    const f = (time - left.elapsed) / (c.samples[i].elapsed - left.elapsed);
    const a = route(i - 1),
      b = route(i);
    const p = dial.project(a.map((x, j) => x + (b[j] - x) * f) as Vec3);
    if (p.r > dial.radius || Math.hypot(p.x, p.y) < dial.inner + 6) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#061425';
    ctx.strokeStyle = '#abf1ff';
    ctx.fillRect(-3, -3, 6, 6);
    ctx.strokeRect(-3, -3, 6, 6);
    ctx.restore();
    marks.push({ ...p, text });
  }
  return marks;
}

// A local direction diagram at the selected body's marker. The chart
// stays in the live ship frame and the committed trajectory is untouched.
export function drawAssist(
  ctx: CanvasRenderingContext2D,
  dial: Projection,
  s: DeckStatus,
  settings: AssistSettings,
  anchor: { x: number; y: number },
  radius: number,
) {
  const { trial } = encounter(s, settings);
  if (!trial) return;
  const span = Math.min(86, dial.radius * 0.32);
  ctx.save();
  ctx.translate(anchor.x, anchor.y);
  const vector = (v: Vec3, incoming: boolean, color: string) => {
    const { track, elevation } = velocityAngles(v);
    if (track === null) return;
    const dir = screenDirection(track, elevation ?? 0, dial.angle, dial.polar);
    const length = span * Math.hypot(dir.x, dir.y);
    const clearance = radius + 10;
    if (length < clearance + 8) return;
    ctx.save();
    ctx.rotate(Math.atan2(dir.y, dir.x));
    ctx.beginPath();
    ctx.moveTo(incoming ? -length : clearance, 0);
    const tip = incoming ? -clearance : length;
    ctx.lineTo(tip, 0);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tip - 7, -3.5);
    ctx.lineTo(tip, 0);
    ctx.lineTo(tip - 7, 3.5);
    ctx.setLineDash([]);
    ctx.stroke();
    ctx.restore();
  };
  vector(trial.excess, true, '#e5f4ff');
  vector(trial.passes[settings.side].outbound, false, settings.side === 0 ? '#77f8ca' : '#ffb56f');
  ctx.restore();
}
