import { Vector3, type PerspectiveCamera } from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import type { DeckStatus } from './ship-ports';
import { motionAt, thrustCue } from './ship-speed';

// Direction cues, not distance bars. Project each vector into the actual
// camera basis, including cinematic roll and the handoffs between charts.
export function drawFlightVectors(
  ctx: CanvasRenderingContext2D,
  s: DeckStatus,
  frame: string,
  camera: PerspectiveCamera,
  x: number,
  y: number,
  radius: number,
) {
  const thrust = thrustCue(s);
  const velocity = motionAt(s, frame).velocity;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 2;
  ctx.shadowBlur = 4;
  ctx.shadowColor = '#020713';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  function cue(v: Vec3, color: string, radius: number, aim = false) {
    const dir = new Vector3(...v);
    if (dir.length() < 1e-6) return;
    dir.transformDirection(camera.matrixWorldInverse);
    const length = Math.hypot(dir.x, dir.y);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.beginPath();
    if (length < 0.06) {
      // Head-on, an arbitrary left/right bearing would be misleading.
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      if (dir.z > 0) {
        ctx.moveTo(2, 0);
        ctx.arc(0, 0, 2, 0, Math.PI * 2);
      } else {
        ctx.moveTo(-4, -4);
        ctx.lineTo(4, 4);
        ctx.moveTo(-4, 4);
        ctx.lineTo(4, -4);
      }
    } else {
      ctx.rotate(Math.atan2(-dir.y, dir.x));
      const tip = radius * (0.54 + 0.46 * length);
      ctx.setLineDash(aim ? [3, 5] : []);
      ctx.moveTo(tip * 0.38, 0);
      ctx.lineTo(tip - 7, 0);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(tip - 10, -5);
      ctx.lineTo(tip, 0);
      ctx.lineTo(tip - 10, 5);
      if (!aim) {
        ctx.lineTo(tip - 7, 0);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.stroke();
    ctx.restore();
  }
  cue(velocity, '#76edff', radius * 1.23);
  cue(thrust.vector, '#ffb25d', radius, thrust.aim);
  // A short white chevron marks the bow even with the drive off.
  cue(new Vector3(1, 0, 0).applyQuaternion(s.motion.pose).toArray(), '#f6fbff', radius * 0.72, true);
  ctx.restore();
}
