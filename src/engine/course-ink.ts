import { flagGold, pennant, type ChartFlags } from './chart-flags';
import { AU_KM, TAU } from '../lib/astro/constants';
import { duration, formatDistance } from '../lib/astro/format';
import { canPlotContact, type MapHit } from './ship-rendezvous';
import { labelSlots } from './label-slots';
import type { DeckStatus } from './ship-ports';
import type { AssistSettings } from './ship-assist';
import { drawAssist, orbitArc, transferMilestones } from './ship-transfer';
import { motionAt, thrustCue, velocityAngles } from './ship-speed';
import { screenDirection } from './ship-transit';
import type { CourseFrame, CoursePoint } from './ship-course';
import { facilityKey } from './facilities';
import { assignedDock } from './docking';
import { berthNames } from '../lib/flight/ship-docking';

type Mark = CoursePoint & { r: number };
const ice = '#88efff';
const amber = '#ffcb8c';
const captionSlots = labelSlots<[number, number]>();

// Unroll the remaining flight from the moving ship to the moving gate.
// When the charts meet, this trace lies on the full course stroke.
export function drawRouteTrace(ctx: CanvasRenderingContext2D, f: CourseFrame, elapsed: number, t: number) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(f.ship.x, f.ship.y);
  for (const [i, point] of f.path.route.entries()) {
    if (f.path.course.samples[i].elapsed < elapsed) continue;
    const p = f.place(point);
    ctx.lineTo(f.ship.x + (p.x - f.fix.x) * t, f.ship.y + (p.y - f.fix.y) * t);
  }
  ctx.shadowBlur = 9;
  ctx.shadowColor = '#28bcff';
  ctx.strokeStyle = ice;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  for (const m of [f.ship, f.station, ...f.planets]) {
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function drawCourse(
  ctx: CanvasRenderingContext2D,
  f: CourseFrame,
  s: DeckStatus,
  orbits: boolean,
  labels: boolean,
  models: boolean,
  options: {
    tracks?: boolean;
    overlays?: Omit<MapHit, 'id'>[];
    route?: boolean;
    assist?: AssistSettings;
    // The worlds where the player holds a place of their own, and what to say of each.
    flags?: ChartFlags;
  } = {},
) {
  const { tracks = true, overlays = [], assist } = options;
  const { path, place, ship, station, width: w, height: h } = f;
  const { course } = path;
  const hits: MapHit[] = [];
  const busy = [...overlays];
  const placeCaption = captionSlots(ctx);
  const xLimit = w / 2 - 9,
    yLimit = h / 2 - 8;
  const font = Math.max(11, Math.min(14, Math.round(w / 43)));
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  function line(points: CoursePoint[], color: string, width: number, dash: number[] = []) {
    ctx.beginPath();
    for (const p of points) ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function dot(p: CoursePoint, r: number, color: string) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function reserve(p: Mark, id?: string) {
    if (!f.visible(p, p.r)) return;
    const rect = { x: p.x, y: p.y, w: 2 * p.r, h: 2 * p.r };
    busy.push(rect);
    if (id) hits.push({ id, ...rect });
  }
  function caption(p: Mark, text: string, color: string, id?: string, small = false) {
    if (!labels || !f.visible(p)) return;
    const height = small ? 11 : font;
    ctx.font = (small ? '500 ' : '600 ') + height + 'px system-ui, sans-serif';
    const width = ctx.measureText(text).width + 14;
    const offsets: [number, number][] = [
      [0, -1],
      [0, 1],
      [1, 0],
      [-1, 0],
      [1, -1],
      [-1, 1],
      [1, 1],
      [-1, -1],
    ];
    // A second line clears the first caption when a ship and a world
    // share a fix, even at the smallest phone type size.
    if (options.route) offsets.push([0, -2.5], [0, 2.5]);
    // Keep successful slots while flying. A resize or an open sheet
    // changes the clear area, so try the positions nearest the model again.
    const key = p === timing ? 'route-time' : (id ?? text);
    return placeCaption(options.route ? [w, h, key].join('/') : key, offsets, ([u, v]) => {
      const x = Math.max(width / 2 - xLimit, Math.min(xLimit - width / 2, p.x + (p.r + width / 2 + 4) * u));
      const target = p.y + Math.sign(v) * p.r + v * (height + 6);
      const y = options.route ? Math.max(height - yLimit, Math.min(yLimit - height, target)) : target;
      if (
        Math.abs(y) + height > yLimit ||
        busy.some((b) => Math.abs(x - b.x) < (width + b.w) / 2 && Math.abs(y - b.y) < (height + 6 + b.h) / 2)
      )
        return false;
      const rect = { x, y, w: width, h: height + 9 };
      busy.push(rect);
      if (id) hits.push({ id, ...rect });
      ctx.strokeStyle = '#030c18';
      ctx.lineWidth = 4;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
      return true;
    });
  }

  // Draw full orbital planes through the live ephemeris fixes. A lunar
  // route has only one relevant parent frame, even when zoomed far out.
  if (orbits) {
    for (const site of f.sites) {
      const { body } = site;
      if (!body.orbit || (path.local ? body.id !== 'moon' : body.parentId !== 'sun')) continue;
      const primary = body.id === course.origin || body.id === course.target;
      if (!primary && !f.visible(site.point, Math.max(w, h) * 2)) continue;
      const points = orbitArc(site, s, true).map(([x, y, z]) =>
        place([x + f.position[0], y + f.position[1], z + f.position[2]]),
      );
      line(points, primary ? '#71aeed91' : '#6d94bb50', primary ? 1.4 : 1);
    }
    for (const [track, color] of [
      [path.origin, '#93b7d5'],
      [path.target, amber],
    ] as const) {
      line(track.map(place), color, 1.6, [5, 6]);
    }
    // The amber fix is where the destination will be when Aurora arrives.
    const arrival = f.sites.find((site) => site.body.id === course.target)!;
    if (Math.hypot(f.future.x - arrival.point.x, f.future.y - arrival.point.y) > 32) {
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(f.future.x, f.future.y, 16 * f.size, 0, TAU);
      ctx.strokeStyle = amber;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.setLineDash([]);
      dot(f.future, 16 * f.size, '#ffc98029');
    }
    line([f.end, f.future], '#ffce98a8', 1, [3, 4]);
  }

  let departure: Mark | undefined;
  let timing: Mark | undefined;
  function drawTracks() {
    const route = path.route.map(place);
    const cut = course.samples.findIndex((sample) => sample.elapsed >= s.state.elapsed);
    const past = cut < 0 ? route : [...route.slice(0, cut), f.fix];
    const future = cut < 0 ? [] : [f.fix, ...route.slice(cut)];
    line(past, '#61a0c8', 2, [5, 4]);
    ctx.shadowColor = '#28bcff';
    ctx.shadowBlur = 9;
    line(future, '#31b5fd66', 6);
    line(future, ice, 2.4);
    ctx.shadowBlur = 0;
    const modelsOnMap = [ship, station, ...f.planets];
    if (f.sun) modelsOnMap.push(f.sun);
    // A long journey leaves the origin world well away from its launch
    // position. Keep the start of the flown track marked at the original fix.
    const start = route[0];
    if (
      options.route &&
      s.state.elapsed > course.departure &&
      f.visible(start) &&
      modelsOnMap.every((m) => Math.hypot(m.x - start.x, m.y - start.y) > m.r + 18)
    ) {
      departure = { ...start, r: 6 };
      dot(start, 6, '#77b9e8');
      dot(start, 4, '#091828');
      dot(start, 2, '#c0edff');
      reserve(departure);
    }
    // Locate the direction cues by screen distance. The simulator samples
    // much more densely near the two ports than in the middle of the leg.
    if (options.route && future.length > 1) {
      const lengths = future.map((q, i) => (i ? Math.hypot(q.x - future[i - 1].x, q.y - future[i - 1].y) : 0));
      const span = lengths.reduce((n, d) => n + d, 0);
      const fractions = span > 375 ? [0.27, 0.53, 0.79] : [0.53];
      let at = 0,
        nextBlock = 0;
      for (let i = 1; i < future.length; i++) {
        const a = future[i - 1],
          b = future[i];
        const d = lengths[i];
        if (!d) continue;
        // Reserve a narrow corridor for the line, including on diagonals.
        // Leave the rest of the sky available for captions and tap targets.
        for (; labels && nextBlock <= at + d; nextBlock += 10) {
          const u = (nextBlock - at) / d;
          const point = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
          if (f.visible(point)) busy.push({ ...point, w: 8, h: 8 });
        }
        for (const fraction of fractions) {
          const along = span * fraction - at;
          if (along <= 0 || along > d) continue;
          const x = a.x + ((b.x - a.x) * along) / d,
            y = a.y + ((b.y - a.y) * along) / d;
          if (!f.visible({ x, y }) || modelsOnMap.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + 15)) continue;
          if (fraction === 0.53) timing = { x, y, r: 5 };
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
          const arrow = [
            { x: -5, y: -4 },
            { x: 2, y: 0 },
            { x: -5, y: 4 },
          ];
          line(arrow, '#051826', 4);
          line(arrow, '#b7f7ff', 1.8);
          ctx.restore();
        }
        at += d;
      }
    }
    return transferMilestones(
      ctx,
      (p) => {
        const q = place(p);
        if (!f.visible(q) || modelsOnMap.some((m) => Math.hypot(m.x - q.x, m.y - q.y) < m.r + 7)) return null;
        return q;
      },
      s,
      (i) => path.route[i],
    );
  }
  const marks = tracks ? drawTracks() : [];
  function leader(fix: CoursePoint, p: Mark, color: string) {
    if (!f.visible(p, p.r)) return;
    const dx = p.x - fix.x,
      dy = p.y - fix.y,
      len = Math.hypot(dx, dy);
    if (len > p.r) {
      line([fix, { x: p.x - (dx * p.r) / len, y: p.y - (dy * p.r) / len }], color, 1.2, [3, 4]);
      dot(fix, 4.2, '#041222');
      dot(fix, 2.6, color);
    }
  }
  const port = s.destination!.port;
  const arrivalId = models ? facilityKey(port) : undefined;
  reserve(ship, 'aurora');
  reserve(station, arrivalId);
  leader(f.fix, ship, ice);
  leader(f.end, station, amber);
  for (const p of f.planets) {
    leader(p.site.point, p, '#81a8c6');
    reserve(p, assist || canPlotContact(s, p.site.body.id) ? p.site.body.id : undefined);
  }
  if (f.sun) {
    reserve(f.sun);
    leader(f.sun.point, f.sun, amber);
  }
  // Retain velocity and thrust bearings from the flight instruments.
  if (tracks && f.visible(ship)) {
    const velocity = velocityAngles(motionAt(s, path.local ? 'earth' : 'sun').velocity);
    const thrust = thrustCue(s);
    for (const [vector, color, len] of [
      [velocity, ice, 41],
      [thrust, amber, 28],
    ] as const) {
      if (vector.track === null) continue;
      const dir = screenDirection(vector.track, vector.elevation ?? 0, f.azimuth, f.polar);
      const length = Math.hypot(dir.x, dir.y);
      if (length < 0.1) continue;
      ctx.save();
      ctx.translate(ship.x, ship.y);
      ctx.rotate(Math.atan2(dir.y, dir.x));
      const tip = ship.r + len * length;
      const middle = (ship.r + tip) / 2;
      busy.push({
        x: ship.x + (middle * dir.x) / length,
        y: ship.y + (middle * dir.y) / length,
        w: Math.abs(dir.x) * len + 10,
        h: Math.abs(dir.y) * len + 10,
      });
      line(
        [
          { x: ship.r, y: 0 },
          { x: tip, y: 0 },
        ],
        color,
        1.7,
        vector === thrust && thrust.aim ? [4, 4] : [],
      );
      line(
        [
          { x: tip - 5, y: -3 },
          { x: tip, y: 0 },
          { x: tip - 5, y: 3 },
        ],
        color,
        1.7,
      );
      ctx.restore();
    }
  }
  // The instruments sit above WebGL. Clear the track under each model
  // so the orbit and course never draw across the surface or flight deck.
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  for (const p of f.planets) dot(p, p.r + 1, ice);
  if (f.sun) dot(f.sun, f.sun.r + 1, ice);
  const gate = station.r + 3;
  dot(station, gate, ice);
  const bow = screenDirection(s.motion.heading, s.motion.pitch, f.azimuth, f.polar);
  ctx.translate(ship.x, ship.y);
  ctx.rotate(Math.atan2(bow.y, bow.x));
  ctx.scale(0.3 + 0.75 * Math.hypot(bow.x, bow.y), 0.46);
  const fade = ctx.createRadialGradient(0, 0, 0.7 * ship.r, 0, 0, ship.r * 1.1);
  fade.addColorStop(0, '#000');
  fade.addColorStop(1, '#0000');
  ctx.fillStyle = fade;
  ctx.fillRect(-ship.r * 1.1, -ship.r * 1.1, ship.r * 2.2, ship.r * 2.2);
  ctx.restore();
  // Give the approach line a clear endpoint at the station's selection ring.
  if (f.visible(station, gate)) {
    ctx.beginPath();
    ctx.arc(station.x, station.y, gate, 0, TAU);
    ctx.strokeStyle = '#ffcb8c59';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const angle = ((i + 0.5) * TAU) / 4;
      ctx.moveTo(station.x + Math.cos(angle - 0.19) * gate, station.y + Math.sin(angle - 0.19) * gate);
      ctx.arc(station.x, station.y, gate, angle - 0.19, angle + 0.19);
    }
    ctx.lineWidth = 2;
    ctx.strokeStyle = amber;
    ctx.stroke();
  }
  if (h > 240 && w > 235) {
    let x = -xLimit + 12;
    const length = Math.min(92, w * 0.2);
    // Keep the distance reference above the dock and the zoom readout.
    let y = yLimit - 12;
    for (const box of overlays) {
      if (box.y > h / 4 && box.x - box.w / 2 < x + length + 8)
        y = Math.min(y, box.y - box.h / 2 - 8);
    }
    // A foreshortened route can put the departure world in that corner.
    for (const globe of f.planets) {
      if (globe.primary && Math.abs(globe.y - y + 8) < globe.r + 10 && Math.abs(globe.x - x - length / 2) < globe.r + length / 2)
        x = Math.min(0, globe.x + globe.r + 12);
    }
    ctx.textAlign = 'left';
    ctx.font = '11px ui-monospace, monospace';
    ctx.fillStyle = '#bad0e8';
    ctx.fillText(formatDistance(length / f.pixels / AU_KM), x, y - 13);
    line(
      [
        { x, y: y - 4 },
        { x, y },
        { x: x + length, y },
        { x: x + length, y: y - 4 },
      ],
      '#b7d1ed',
      1.25,
    );
    const legend = { x: xLimit - 46, y: y - 4, w: 100, h: 26 };
    const covered = overlays.some(
      (b) => Math.abs(b.x - legend.x) < (b.w + legend.w) / 2 && Math.abs(b.y - legend.y) < (b.h + legend.h) / 2,
    );
    if (!covered) {
      ctx.textAlign = 'right';
      ctx.fillText(path.local ? 'Earth frame' : 'Sun frame', xLimit - 10, y - 4);
      busy.push(legend);
    }
    ctx.textAlign = 'center';
    busy.push({ x: x + 50, y: y - 6, w: 125, h: 36 });
  }
  if (assist) {
    const body = f.planets.find((p) => p.site.body.id === assist.body);
    if (body) {
      const dial = { angle: f.azimuth, polar: f.polar, radius: Math.min(w, h) / 2 };
      drawAssist(ctx, dial, s, assist, body, body.r);
    }
  }
  const berth = port.name + ' · ' + berthNames[assignedDock(port, s.docks)];
  if (!caption(station, berth, amber, arrivalId) && options.route) caption(station, port.name, amber, arrivalId);
  caption(ship, s.shipName ?? 'Aurora', ice, 'aurora');
  for (const p of f.planets) {
    const b = p.site.body;
    caption(p, b.name, p.primary ? '#f2f7ff' : '#a7c7e4', assist || canPlotContact(s, b.id) ? b.id : undefined, !p.primary);
    const held = options.flags?.[b.id];
    if (held && f.visible(p)) {
      pennant(ctx, p, p.r);
      caption(p, held, flagGold, undefined, true);
    }
  }
  if (departure) caption(departure, 'Departure', '#a8d7f6', undefined, true);
  if (f.sun) caption(f.sun, 'Sun', amber);
  if (timing) {
    const planned = s.state.elapsed <= course.departure;
    const time = duration(course.arrival - Math.max(course.departure, s.state.elapsed));
    caption(timing, time + (planned ? ' flight' : ' left'), ice, undefined, true);
  }
  // At overview scale a short coast and a flip can share one pixel.
  for (let i = 0; i < marks.length; i++) {
    const mark = marks[i];
    const names = [mark.text];
    while (i + 1 < marks.length && Math.hypot(marks[i + 1].x - mark.x, marks[i + 1].y - mark.y) < 15)
      names.push(marks[++i].text);
    caption({ ...mark, r: 3 }, names.join(' · '), '#b1e6ff', undefined, true);
  }
  ctx.restore();
  return hits;
}
