import { beltSite } from '../lib/flight/ship-belt';
import { fleetPositions, fleetKey } from './capitals';
import { fromBasis } from '../lib/astro/frames';
import { AU_KM, TAU } from '../lib/astro/constants';
import { formatDistance } from '../lib/astro/format';
import type { Vec3 } from '../lib/astro/kepler';
import { norm } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { orbit } from './orbit-path';
import { designFor, hasModule, facilityKey, facilityPositions, supportRadius } from './facilities';
import type { DeckStatus } from './ship-ports';
import type { MapHit } from './ship-rendezvous';
import { solarProjection } from './ship-solar';
import { berthTrail, bodyTrack, circularTrack } from './ship-tracks';

type Point = { x: number; y: number };

export function localHost(s: DeckStatus, selection: string) {
  if (selection) return selection;
  if (s.local) return s.local.port.id;
  const distance = (id: string) => norm(subtract(s.state.position, s.bodies.find((p) => p.body.id === id)!.position));
  return s.course && distance(s.course.target) < distance(s.course.origin) ? s.course.target : s.reference;
}

export function localFrame(
  s: DeckStatus,
  width: number,
  height: number,
  zoom: number,
  angle: number,
  selection: string,
  polar = 0,
) {
  const id = localHost(s, selection);
  const ring = s.orbitFor(id);
  const companion = id === 'earth' ? 'moon' : id === 'moon' ? 'earth' : null;
  const sites = s.bodies.filter(({ body }) => body.id === id || body.id === companion);
  const radius = Math.max(30, Math.min(width, height) / 2 - 12);
  const facilities = facilityPositions(s, ring);
  const outer = facilities.some(({ port }) => (port.slot ?? 0) >= 8);
  const ships = fleetPositions(s, ring);
  const near = ring.radius * (ships.length ? 1.98 : outer ? 1.72 : 1.35);
  const moons = ring.moons.filter((m) => m.body.id !== 'moon');
  const far = companion
    ? 505000
    : Math.max(ring.radius * 4, ...moons.map((m) => 1.2 * m.body.orbit!.a * AU_KM * (1 + m.body.orbit!.e)));
  const reach = near * (far / near) ** (zoom - 1);
  const project = solarProjection(radius, reach, angle, polar);
  const planets = sites.map(({ body, position }) => {
    const point = project(subtract(position, ring.position));
    const size = Math.max(body.id === id ? 13 : 9, (radius * body.radiusKm) / reach);
    return {
      body,
      ...point,
      size,
      visible: Math.abs(point.x) < width / 2 - size && Math.abs(point.y) < height / 2 - size,
    };
  });
  const edge = (p: Point, gap: number) => {
    const factor = Math.max(
      1,
      Math.abs(p.x) / Math.max(1, width / 2 - gap),
      Math.abs(p.y) / Math.max(1, height / 2 - gap),
    );
    return { x: p.x / factor, y: p.y / factor, outside: factor > 1 };
  };
  const size = Math.max(19, Math.min(46, radius * (0.14 - 0.026 * (zoom - 1))));
  const fix = project(subtract(s.state.position, ring.position));
  const ship = edge(fix, size * 0.7 + 3);
  for (const p of planets) {
    if (!p.visible) continue;
    const dx = ship.x - p.x,
      dy = ship.y - p.y;
    const distance = Math.hypot(dx, dy);
    const gap = size * 0.7 + p.size + 5;
    if (distance < gap) {
      // Grow a leader along the actual projected berth bearing as the
      // orbit shrinks. Keep the ship on the same side of its host.
      const bearing = Math.atan2(dy, dx);
      Object.assign(ship, edge({ x: p.x + gap * Math.cos(bearing), y: p.y + gap * Math.sin(bearing) }, size * 0.7 + 3));
    }
  }
  const c = s.course;
  const arrival =
    c?.target === id && s.state.elapsed < c.arrival
      ? project(subtract(c.samples.at(-1)!.position, c.targetPath.at(-1)!))
      : null;
  const fleet = ships.map((contact) => {
    const tangent = project(contact.tangent);
    return {
      ...contact,
      ...project(contact.offset),
      bearing: Math.atan2(-tangent.y, tangent.x),
      size: Math.min(48, Math.max(28, radius * 0.14)),
    };
  });
  return { id, ring, facilities, fleet, outer, project, planets, moons, radius, reach, fix, edge, ship, size, arrival };
}

type LocalFrame = ReturnType<typeof localFrame>;

// Local satellite elements can use a parent equator or their own reference
// plane. Cache the slowly changing guide, but always use the live ephemeris
// for the moon itself.
const paths = new Map<string, { day: number; points: Vec3[] }>();
function satellitePath(moon: LocalFrame['moons'][number], jd: number) {
  const prior = paths.get(moon.body.id);
  if (prior?.day === Math.floor(jd)) return prior.points;
  const points = orbit(moon.body, jd);
  if (moon.basis) for (const p of points) fromBasis(moon.basis, p);
  paths.set(moon.body.id, { day: Math.floor(jd), points });
  return points;
}

export function drawLocal(ctx: CanvasRenderingContext2D, frame: LocalFrame, s: DeckStatus) {
  const { id, ring, radius, reach, planets, project, ship, size, arrival, edge } = frame;
  const width = ctx.canvas.clientWidth,
    height = ctx.canvas.clientHeight;
  const small = radius < 195;
  const hits: MapHit[] = [];
  const mint = '#70ffcb',
    cyan = '#88e7ff',
    amber = '#ffc078';
  const labels: (Point & { w: number; h: number })[] = [{ ...ship, w: size, h: size }];
  const arc = (p: Point, r: number, color: string) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, TAU);
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  const path = (points: Vec3[], color: string, weight = 1, dash: number[] = []) => {
    ctx.beginPath();
    for (const v of points) {
      const p = project(v);
      ctx.lineTo(p.x, p.y);
    }
    ctx.lineWidth = weight;
    ctx.strokeStyle = color;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
  };
  ctx.font = (small ? '10' : '12') + 'px ui-monospace,monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  function label(p: Point, text: string, color: string, gap: number) {
    const w = ctx.measureText(text).width + 10,
      h = small ? 15 : 19;
    const clamp = (n: number, bound: number) => Math.max(-bound, Math.min(bound, n));
    const outward = Math.atan2(p.y, p.x);
    for (const a of [outward, -Math.PI / 2, Math.PI / 2, 0, Math.PI, 0.75 * Math.PI, -0.25 * Math.PI]) {
      const x = clamp(p.x + Math.cos(a) * (gap + w / 2), width / 2 - w / 2 - 2);
      const y = clamp(p.y + Math.sin(a) * (gap + h / 2), height / 2 - h / 2 - 2);
      // Clamping an edge label can push it back over the body it identifies.
      if (Math.abs(x - p.x) < w / 2 + gap * 0.65 && Math.abs(y - p.y) < h / 2 + gap * 0.65) continue;
      if (labels.some((o) => Math.abs(x - o.x) < (w + o.w) / 2 + 1 && Math.abs(y - o.y) < (h + o.h) / 2 + 1)) continue;
      labels.push({ x, y, w, h });
      ctx.fillStyle = '#041120eb';
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h / 2, w, h, 4);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
      return;
    }
  }
  ctx.save();
  const centre = { x: 0, y: 0 };
  const r = (radius * ring.radius) / reach;
  // A subtle instrument rim provides scale without flattening tilted orbits.
  arc(centre, radius, '#77c9ff36');
  for (let i = 0; i < 120; i++) {
    const a = (TAU * i) / 120;
    const tick = i % 10 === 0 ? 8 : i % 5 === 0 ? 5 : 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * radius, Math.sin(a) * radius);
    ctx.lineTo(Math.cos(a) * (radius + tick), Math.sin(a) * (radius + tick));
    ctx.strokeStyle = i % 10 === 0 ? '#99d6ff94' : '#7aace34a';
    ctx.stroke();
  }
  const neighbour = planets.find((p) => p.body.id !== id);
  if (neighbour && reach > 110000) {
    const moon = s.bodies.find((site) => site.body.id === 'moon')!.body;
    const lunar = orbit(moon, s.jd);
    path(id === 'earth' ? lunar : lunar.map(([x, y, z]) => [-x, -y, -z]), '#93a9d787', 1.2, [4, 5]);
  }
  for (const moon of frame.moons) {
    if (moon.body.orbit!.a * AU_KM > reach * 2) continue;
    path(satellitePath(moon, s.jd), '#8facc573', 1, [3, 5]);
    const p = project(moon.relative);
    if (Math.abs(p.x) > width / 2 - 5 || Math.abs(p.y) > height / 2 - 5) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, small ? 3 : 4, 0, TAU);
    ctx.fillStyle = moon.body.color;
    ctx.fill();
    arc(p, small ? 5 : 7, '#b3d4ff70');
    label(p, moon.body.name, '#d7eaff', 9);
  }
  const { past, future } = bodyTrack(s, id);
  const c = s.course;
  if (
    neighbour &&
    c &&
    c.target === neighbour.body.id &&
    id === c.origin &&
    reach > 110000 &&
    s.state.elapsed < c.arrival
  ) {
    const futureBody = project(subtract(c.targetPath.at(-1)!, c.originPath.at(-1)!));
    ctx.setLineDash([3, 3]);
    arc(futureBody, 11, amber);
    ctx.setLineDash([]);
    label(futureBody, 'Arrival', amber, 14);
  }
  const berth = id === s.local?.port.id;
  const trail = berth ? berthTrail(s) : [];
  const resolved = r > 45;
  if (resolved) {
    path(circularTrack(ring.slots[0], ring.slots[2], 1), '#a6cbf582', 1.4);
    if (frame.outer) {
      const basis = (i: number) => ring.slots[i].map((v) => v * supportRadius) as Vec3;
      path(circularTrack(basis(0), basis(2), 1), '#8facc582', 1, [4, 6]);
    }
    if (id === 'earth') path(circularTrack([ring.radius, 0, 0], [0, ring.radius, 0], 1), '#6be3cc61');
    for (const contact of frame.fleet) {
      const color = '#' + contact.ship.color.toString(16);
      path(circularTrack(contact.offset, contact.tangent, 1), color + '45', 1, [2, 6]);
      path(circularTrack(contact.offset, contact.tangent, -0.064), color + 'ab', 1.8);
    }
  }
  path(future, cyan, 1.7, [5, 5]);
  ctx.shadowColor = '#45ffd2';
  ctx.shadowBlur = 6;
  ctx.save();
  if (c && s.state.elapsed > c.arrival)
    ctx.globalAlpha *= Math.max(0, 1 - (s.state.elapsed - c.arrival) / (0.75 * ring.period));
  path(past, mint, 2.1);
  ctx.restore();
  for (let i = 1; i < trail.length; i++) {
    const alpha = Math.round(235 * (1 - i / trail.length) + 17).toString(16);
    path([trail[i - 1], trail[i]], mint + alpha, 2.8);
  }
  ctx.shadowBlur = 0;
  // Keep the textured sphere visible under the instrument overlay.
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, size * 0.48, 0, TAU);
  ctx.fill();
  ctx.restore();
  for (const p of planets) {
    if (!p.visible) continue;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, TAU);
    ctx.fill();
    ctx.restore();
    arc(p, p.size + 2, '#83cfff65');
  }
  const host = planets.find((p) => p.body.id === id)!;
  if (host.size > 24) {
    ctx.fillStyle = '#ecf8ff';
    ctx.shadowColor = '#001023';
    ctx.shadowBlur = 5;
    ctx.fillText(ring.host.name.toUpperCase(), 0, 0);
    ctx.shadowBlur = 0;
  } else label(host, ring.host.name, '#d7eaff', host.size + 5);

  const active =
    s.destination?.port.id === id ? s.destination.port : s.departure?.port.id === id ? s.departure.port : null;
  if (resolved) {
    const mine = beltSite(id);
    // A picket of workboats runs between the transfer ring and the
    // support sites. These contacts open the shift at the active claim.
    if (mine && r > 80) {
      const orbit = 1.19;
      const phase = TAU * (s.state.elapsed / ring.period) * (orbit ** -1.5 - 1);
      const point = (angle: number) =>
        ring.slots[0].map((v, i) => orbit * (v * Math.cos(angle) + ring.slots[2][i] * Math.sin(angle))) as Vec3;
      for (const [i, name] of ['Cutter', 'Hauler', 'Tug'].entries()) {
        const a = phase + (TAU * (i + 0.22)) / 3;
        const pos = point(a),
          tangent = point(a + Math.PI / 2),
          p = project(pos),
          v = project(tangent);
        const color = ['#ffb96a', '#60e5e3', '#ffde76'][i];
        path(circularTrack(pos, tangent, -0.049), color + '94', 1.45);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(v.y, v.x));
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-5, -4);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-5, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        const key = 'mine/' + id + '/' + name;
        hits.push({ id: key, ...p, w: 17, h: 17 });
        if (r > 148) {
          const before = labels.length;
          label(p, name, color, 8);
          if (labels.length > before) hits.push({ id: key, ...labels.at(-1)! });
        }
      }
    }
    const ports = frame.facilities.map(({ port, offset }) => ({ ...project(offset), port, slot: port.slot }));
    for (const p of ports) {
      const selected = p.slot === active?.slot;
      const design = designFor(p.port);
      const yard = hasModule(p.port, 'slips') || hasModule(p.port, 'cradle');
      const color = selected
        ? mint
        : mine?.slot === p.slot
          ? '#' + mine.color.toString(16)
          : yard
            ? amber
            : design === 'research'
              ? '#d8afff'
              : design === 'depot'
                ? '#75e5c2'
                : '#c8ddf5';
      hits.push({ id: facilityKey(p.port), x: p.x, y: p.y, w: 24, h: 24 });
      ctx.fillStyle = '#081526';
      ctx.strokeStyle = color;
      ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
      ctx.strokeRect(p.x - 3, p.y - 3, 6, 6);
      ctx.fillStyle = color;
      ctx.fillRect(p.x - 8, p.y - 2, 4, 4);
      ctx.fillRect(p.x + 4, p.y - 2, 4, 4);
      if (yard) {
        for (const sign of [-1, 1]) ctx.fillRect(p.x + sign * 7 - 1, p.y - 6, 2, 12);
      } else if (design === 'research') arc(p, 7, color);
      if (mine && mine.slot === p.slot) arc(p, 14, '#' + mine.color.toString(16));
      if (selected) arc(p, 10, mint);
    }
    // Reserve room for the neighboring world's off-screen pointer.
    if (neighbour && !neighbour.visible) labels.push({ ...edge(neighbour, 14), w: 16, h: 16 });
    for (const p of frame.fleet) {
      const key = fleetKey(p.ship);
      const color = '#' + p.ship.color.toString(16);
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.53, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.setLineDash([3, 5]);
      arc(p, p.size * 0.58, color + 'bc');
      ctx.setLineDash([]);
      hits.push({ id: key, x: p.x, y: p.y, w: p.size, h: p.size });
      labels.push({ x: p.x, y: p.y, w: p.size, h: p.size });
      const before = labels.length;
      label(p, p.ship.name, color, p.size * 0.61);
      if (labels.length > before) hits.push({ id: key, ...labels.at(-1)! });
    }
    if (arrival) {
      ctx.save();
      ctx.translate(arrival.x, arrival.y);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = amber;
      ctx.lineWidth = 2;
      ctx.strokeRect(-6, -6, 12, 12);
      ctx.restore();
      label(arrival, 'Dock fix', amber, 12);
    }
    for (const p of ports.sort((a, b) => Number(b.slot === active?.slot) - Number(a.slot === active?.slot))) {
      const name = p.port.name;
      const selected = p.slot === active?.slot;
      if (selected && berth && s.local?.range === 0) continue;
      if (selected || r > 80) {
        const before = labels.length;
        label(
          p,
          mine && mine.slot === p.slot
            ? name + ' · ' + mine.ore
            : selected || p.slot === null || p.slot >= 8
              ? name
              : name.split(' ').at(-1)!,
          selected ? mint : '#c8ddf5',
          selected ? 13 : 10,
        );
        if (labels.length > before) hits.push({ id: facilityKey(p.port), ...labels.at(-1)! });
      }
    }
  }
  if (neighbour) {
    const body = s.bodies.find((site) => site.body.id === neighbour.body.id)!;
    const km = norm(subtract(body.position, ring.position));
    const p = edge(neighbour, 14);
    if (!neighbour.visible) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.y, p.x));
      ctx.fillStyle = amber;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, -5);
      ctx.lineTo(-4, 5);
      ctx.fill();
      ctx.restore();
    }
    hits.push({ id: body.body.id, ...p, w: 34, h: 34 });
    const before = labels.length;
    label(p, body.body.name + ' · ' + formatDistance(km / AU_KM), amber, 12);
    if (labels.length > before) hits.push({ id: body.body.id, ...labels.at(-1)! });
  }
  if (!ship.outside && Math.hypot(ship.x - frame.fix.x, ship.y - frame.fix.y) > 1) {
    ctx.strokeStyle = cyan;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(frame.fix.x, frame.fix.y);
    ctx.stroke();
    arc(frame.fix, 2, cyan);
  }
  arc(ship, size * 0.66, cyan);
  const tag =
    berth && s.local?.range === 0 && resolved
      ? 'AURORA · ' + s.local.port.name
      : ship.outside
        ? 'AURORA · ' + formatDistance(norm(subtract(s.state.position, ring.position)) / AU_KM)
        : 'AURORA';
  label(ship, tag, cyan, size * 0.68 + 2);
  ctx.restore();
  return hits;
}
