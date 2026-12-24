import { Vector3 } from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import { BattleField } from './battle-field';
import type { DeckStatus } from './ship-ports';

export function relativeOrbit(ring: ReturnType<DeckStatus['orbitFor']>, offset: Vec3, velocity: Vec3) {
  const metres = (v: Vec3): Vec3 => [v[0] * 1000, v[1] * 1000, v[2] * 1000];
  return orbitTrack(
    new BattleField({
      id: ring.host.id,
      name: ring.host.name,
      radius: ring.host.radiusKm * 1000,
      mu: ring.mu * 1e9,
      position: metres(offset),
      velocity: metres(velocity),
    }),
  );
}

const origin: Vec3 = [0, 0, 0];
const turn = 2 * Math.PI;
type Contact = { position: Vec3; velocity: Vec3 };
export type OrbitTrack = NonNullable<ReturnType<typeof orbitTrack>>;

// Osculating two-body orbit at this instant. Recover the inertial state by
// adding the translating frame exactly once. Thrust changes the next fix.
export function orbitTrack(field: BattleField, contact?: Contact, zero = origin) {
  const host = field.primaryFor(contact?.position, zero);
  if (!host) return;
  const r = new Vector3().fromArray(host.position);
  const v = new Vector3().fromArray(host.velocity);
  if (contact) {
    r.add(new Vector3().fromArray(contact.position)).sub(new Vector3().fromArray(zero));
    v.add(new Vector3().fromArray(contact.velocity));
  }
  if (host.pose) {
    r.applyQuaternion(host.pose);
    v.applyQuaternion(host.pose);
  }
  const h = new Vector3().crossVectors(r, v);
  const p = h.lengthSq() / host.mu;
  const axis = 1 / (2 / r.length() - v.lengthSq() / host.mu);
  const radial = r.clone().normalize();
  const e = new Vector3()
    .crossVectors(v, h)
    .multiplyScalar(1 / host.mu)
    .sub(radial);
  const peri = p / (1 + e.length());
  if (!(axis > 0 && Number.isFinite(axis) && peri > host.radius)) return;
  const normal = h.clone().normalize();
  const tangent = new Vector3().crossVectors(normal, radial);
  const points: Vec3[] = [];
  // A fixed reference axis in the orbital plane keeps the direction and
  // moving contact legible even for a circular orbit with no unique periapsis.
  const horizontal = (Math.abs(normal.x) < 0.95 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0))
    .projectOnPlane(normal)
    .normalize();
  const vertical = new Vector3().crossVectors(normal, horizontal);
  const apo = 2 * axis - peri;
  const scale = 27 / apo;
  const path: string[] = [];
  // Evaluate the same conic close to the vehicle at hull scale, where a
  // chord between two samples of the system chart could miss by kilometres.
  const length = r.length();
  const angularRate = h.length() / length ** 2;
  const local = (along: number, out: Vector3) => {
    const angle = (along * angularRate) / v.length();
    out.copy(radial).multiplyScalar(Math.cos(angle)).addScaledVector(tangent, Math.sin(angle));
    return out.multiplyScalar(p / (1 + e.dot(out))).sub(r);
  };
  const point = new Vector3();
  for (let i = 0; i <= 128; i++) {
    const angle = (i * turn) / 128;
    point.copy(radial).multiplyScalar(Math.cos(angle)).addScaledVector(tangent, Math.sin(angle));
    point.multiplyScalar(p / (1 + e.dot(point)));
    points.push(point.clone().multiplyScalar(0.001).toArray());
    path.push((point.dot(horizontal) * scale).toFixed(2) + ',' + (-point.dot(vertical) * scale).toFixed(2));
  }
  return {
    id: host.id,
    name: host.name,
    points,
    local,
    period: turn * Math.sqrt(axis ** 3 / host.mu),
    speed: v.length() / 1000,
    altitude: (r.length() - host.radius) / 1000,
    peri: (peri - host.radius) / 1000,
    apo: (apo - host.radius) / 1000,
    radius: host.radius * scale,
    trace: path.join(' '),
    ahead: path.slice(0, 10).join(' '),
    x: r.dot(horizontal) * scale,
    y: -r.dot(vertical) * scale,
  };
}
