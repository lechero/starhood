// The Admiral's zoom is one move through kilometres, whichever instrument is
// on the screen. These helpers read every lens as a range, carry a zoom from
// one lens to the next at that range, and turn one chart into the other.
import type { ZoomRuler } from './camera';
import type { Vec3 } from '../lib/astro/kepler';
import type { localFrame } from './ship-local';
import type { solarFrame } from './ship-solar';
import { mixScale } from './map-scale';
import { smooth } from './ship-tactical';
import { SHIP_MAX, SOLAR_MIN, chartZoom, orbitReach, type OrbitScale, type ZoomMode } from './ship-zoom';

// The orbit chart's zoom counts named fits, not kilometres. Ease it in the
// logarithm of its range, or its pace would jump at every fit it passes.
export function chartRuler(scale: OrbitScale): ZoomRuler {
  return {
    level: (zoom) => Math.log(orbitReach(scale, zoom)),
    distance: (level) => chartZoom(scale, Math.exp(level)),
  };
}

// The range a lens shows, in km. Zero for one that frames something else.
export function lensRange(lens: ZoomMode, distance: number, scale: OrbitScale, nearKm: number) {
  if (lens === 'cinematic' || lens === 'surface' || !scale) return 0;
  if (lens === 'ship') return (distance * nearKm) / SHIP_MAX;
  return lens === 'navigation' ? orbitReach(scale, distance) : distance;
}

export function lensAt(lens: ZoomMode, km: number, scale: OrbitScale, nearKm: number) {
  if (lens === 'ship') return (km * SHIP_MAX) / nearKm;
  return lens === 'navigation' ? chartZoom(scale, km) : km;
}

const chart = (lens: ZoomMode) => lens === 'navigation' || lens === 'solar';

// Whether one lens can take a zoom over from the other at the range it is on.
// Wheel and pinch carry their velocity across chart boundaries. A long
// preset keeps both endpoints so the range and the charts share one clock.
export function near(from: ZoomMode, to: ZoomMode, range: number, target: number, preset = false) {
  if (!range || !target) return false;
  return (!preset && chart(from) && chart(to)) || Math.abs(Math.log(target / range)) < Math.log(9);
}

// Use the current mix in either direction, including when a preset is
// interrupted. Each chart stops at the limit of its own projection.
export function chartFlight(scale: OrbitScale, orbit: number, solar: number, mix: number) {
  // Ease away from the station ring before spanning the empty space
  // between worlds. Give the fleet time to shrink into the host marker.
  const km = mixScale(orbitReach(scale, orbit), solar, smooth(mix));
  return { orbit: chartZoom(scale, km), solar: Math.max(SOLAR_MIN, km) };
}

// Draw both charts about the same ship from positions part of the way from
// one to the other. Every world, orbit and run then moves across once, while
// the ink of the one chart gives way to the other's on top of it.
export function morphCharts(local: ReturnType<typeof localFrame>, solar: ReturnType<typeof solarFrame>, t: number) {
  const [from, to] = [local.project, solar.project];
  const [a, b] = [{ ...local.view.centre }, { ...solar.view.centre }];
  const host = local.ring.position;
  type Point = { x: number; y: number };
  const between = (p: Point, q: Point) => ({
    x: p.x - a.x + (q.x - b.x - p.x + a.x) * t,
    y: p.y - a.y + (q.y - b.y - p.y + a.y) * t,
  });
  const at = (v: Vec3) => between(from(v.map((x, i) => x - host[i]) as Vec3), to(v));
  const move = (p: Point, q: Point, on: Point) => {
    p.x = on.x + a.x;
    p.y = on.y + a.y;
    q.x = on.x + b.x;
    q.y = on.y + b.y;
  };
  for (const p of local.planets) {
    const q = solar.planets.find((other) => other.body === p.body);
    if (q) move(p, q, between(p, q));
  }
  // The Sun of the one chart may wait at its edge. On the other it is the middle.
  const sun = local.sun;
  const middle = solar.sun;
  const sunAt = sun ? between(sun, middle) : at([0, 0, 0]);
  if (sun) Object.assign(sun, { x: sunAt.x + a.x, y: sunAt.y + a.y });
  solar.sun = { x: sunAt.x + b.x, y: sunAt.y + b.y };
  local.project = (v) => {
    const p = at(v.map((x, i) => x + host[i]) as Vec3);
    return { x: p.x + a.x, y: p.y + a.y };
  };
  solar.project = (v) => {
    const p = at(v);
    return { x: p.x + b.x, y: p.y + b.y };
  };
}
