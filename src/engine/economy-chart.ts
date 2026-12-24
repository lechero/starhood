// The economy on the chart of a world's orbits: whose each station is, what
// it pays, and the cargo runs between them. The Manage board keeps the books
// and draws nothing of its own while the chart is in view. It lends the
// chart this picture, and the chart inks it over its own stations.
import type { Vec3 } from '../lib/astro/kepler';
import { dividendOf, holdingAt, inControl, type Holdings } from '../lib/flight/ship-holdings';

export interface EconomyInk {
  holdings: Holdings;
  // Cargo runs round a world: its two berths by chart key, how far along the
  // way the craft is, and whether she carries. No berth means Aurora.
  hauls: { world: string; from?: string; to?: string; at: number; loaded: boolean }[];
  // The station in hand on the board, and the posting on its table.
  station?: string;
  route?: { from?: string; to: string };
}
export const economyInks = { held: '#ffbf7c', control: '#77e9c2', lane: '#77e9c2', pick: '#ffffff' };

// What a chart writes beside a station's name: her share of it, and what it
// pays her a shift. Nothing for a station she holds no part of.
export function holdingTag(holdings: Holdings, key: string) {
  const holding = holdingAt(holdings, key);
  if (!holding.share) return undefined;
  const pays = dividendOf(key, holding);
  return {
    text: holding.share + '%' + (pays ? ' · +' + pays.toLocaleString('en-US') : ''),
    color: inControl(holding) ? economyInks.control : economyInks.held,
    control: inControl(holding),
  };
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// A place in the plane of a ring: how far round, and how far out in radii.
// The two basis vectors are a radius long and a quarter turn apart.
function inPlane(offset: Vec3, [e0, e1]: [Vec3, Vec3]) {
  const u = dot(offset, e0) / dot(e0, e0),
    v = dot(offset, e1) / dot(e1, e1);
  return { angle: Math.atan2(v, u), radii: Math.hypot(u, v) };
}

// The way from one berth to another: round the world, never through it. It
// takes the shorter turn and eases from one height to the other.
export function lane(from: Vec3, to: Vec3, basis: [Vec3, Vec3], steps = 36) {
  const a = inPlane(from, basis),
    b = inPlane(to, basis);
  let turn = b.angle - a.angle;
  turn -= 2 * Math.PI * Math.round(turn / (2 * Math.PI));
  const at = (t: number): Vec3 => {
    const angle = a.angle + turn * t,
      radii = a.radii + (b.radii - a.radii) * t;
    const c = radii * Math.cos(angle),
      s = radii * Math.sin(angle);
    return [basis[0][0] * c + basis[1][0] * s, basis[0][1] * c + basis[1][1] * s, basis[0][2] * c + basis[1][2] * s];
  };
  return { points: Array.from({ length: steps + 1 }, (_, i) => at(i / steps)), at };
}
