import { hullSprite } from './hull-view';
import { hullKey } from '../lib/flight/ship-model';
import { outline } from '../lib/flight/hulls';
import type { FlightSnapshot } from './flight';
import { engineAim } from '../lib/flight/terminal';
import type { Track } from '../lib/flight/tracks';

type Point = [number, number];
type Ship = FlightSnapshot['ships'][number];
type Panel = Pick<DOMRect, 'top' | 'left' | 'right' | 'bottom'>;
export interface Obstacle {
  x: number;
  y: number;
  radius: number;
}

type Cluster = { point: Point; count: number; live: number };

/** At interplanetary scales several local orbits can occupy a single
 * pixel. Keep the command ship as the first selectable representative.
 * Lost contacts always retain their own last known fix. */
export function fleetClusters(
  ships: { id: number; point: Point }[],
  selected: number,
  tracks: { number: number; point: Point }[],
) {
  const groups = new Map<number, Cluster>();
  const merged = new Set<number>();
  const nearby = ([x, y]: Point) =>
    Array.from(groups.values()).find((g) => Math.hypot(x - g.point[0], y - g.point[1]) < 24);
  for (const ship of [...ships].sort((a, b) => Number(b.id === selected) - Number(a.id === selected))) {
    const group = nearby(ship.point);
    if (group) group.count++;
    else groups.set(ship.id, { point: ship.point, count: 1, live: 0 });
  }
  for (const track of tracks) {
    const group = nearby(track.point);
    if (group) {
      group.live++;
      merged.add(track.number);
    }
  }
  return { groups, merged };
}

/** Separate spacecraft that project to the same pixel without changing any
 * world coordinates. The chart draws a leader to each actual location. */
export function placeMarker(
  point: Point,
  obstacles: Obstacle[],
  width: number,
  height: number,
  panels: Panel[] = [],
  id = 1,
  compact = false,
  labelRadius = 17,
): Point {
  const [x, y] = point;
  let bearing = -Math.PI / 2;
  for (const obstacle of obstacles) {
    if (Math.hypot(x - obstacle.x, y - obstacle.y) < obstacle.radius + 22) {
      // At system scale, tiny changes in the orbital phase should not spin
      // the button around a planet that occupies the same pixel.
      bearing =
        Math.hypot(x - obstacle.x, y - obstacle.y) < 6
          ? (id - 1) * Math.PI * (3 - Math.sqrt(5))
          : Math.atan2(y - obstacle.y, x - obstacle.x);
      break;
    }
  }
  // Radar labels sit on their button rather than underneath it. Prefer
  // a stable direction per contact when several fixes are almost coincident.
  if (compact) bearing = (id - 1) * Math.PI * (3 - Math.sqrt(5));
  for (let ring = 0; ring <= 10; ring++) {
    const n = ring ? 12 * ring : 1;
    for (let i = 0; i < n; i++) {
      const angle = bearing + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI * 2) / n;
      const px = x + 24 * ring * Math.cos(angle);
      const py = y + 24 * ring * Math.sin(angle);
      if (px < Math.max(30, labelRadius) || px > width - Math.max(30, labelRadius) || py < 26 || py > height - 36)
        continue;
      if (
        panels.some(
          (box) =>
            px + 26 > box.left && px - 26 < box.right && py + (compact ? 20 : 40) > box.top && py - 23 < box.bottom,
        )
      )
        continue;
      if (
        obstacles.every(
          (o) =>
            Math.hypot(px - o.x, py - o.y) >= o.radius + 22 &&
            (compact || Math.hypot(px - o.x, py + 28 - o.y) >= o.radius + labelRadius),
        )
      )
        return [px, py];
    }
  }
  return point;
}

/** Stable DOM buttons retain keyboard focus and pointer identity as ships move. */
export class ShipMarkers {
  private readonly panels: HTMLElement[];
  private readonly offsets = new WeakMap<HTMLButtonElement, Point>();
  private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  private lastFrame = 0;
  private retain = 0;

  // Animate only the label's displacement around obstacles. The projected
  // position and its leader anchor follow the simulation exactly.
  private place(button: HTMLButtonElement, anchor: Point, target: Point): Point {
    const previous = this.offsets.get(button);
    const offset: Point = [target[0] - anchor[0], target[1] - anchor[1]];
    if (previous && this.retain) {
      for (const i of [0, 1] as const) {
        const diff = previous[i] - offset[i];
        if (Math.abs(diff) > 0.1) offset[i] += diff * this.retain;
      }
    }
    this.offsets.set(button, offset);
    return [anchor[0] + offset[0], anchor[1] + offset[1]];
  }
  private readonly buttons = new Map<number, HTMLButtonElement>();
  private readonly contacts = new Map<number, HTMLButtonElement>();

  constructor(
    private readonly host: HTMLElement,
    private readonly select: (id: number, extend: boolean) => void,
    private readonly inspect: (number: number) => void,
  ) {
    this.panels = Array.from(
      host.parentElement!.querySelectorAll<HTMLElement>(
        '.nav-top,.nav-summary,.nav-zoom,.nav-dock,.fleet-clock,.nav-fleet,.mission-tools,.layer-trigger',
      ),
    );
  }

  private button(ship: Ship) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'nav-ship';
    button.setAttribute('aria-label', 'Select ' + ship.name);
    button.style.setProperty('--ship', ship.colour);
    const name = document.createElement('span');
    name.textContent = ship.name;
    const icon = document.createElement('i');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 -64 240 128');
    svg.setAttribute('aria-hidden', 'true');
    svg.append(document.createElementNS(svg.namespaceURI, 'polygon'));
    const render = document.createElement('canvas');
    render.width = 240;
    render.height = 120;
    render.setAttribute('aria-hidden', 'true');
    icon.append(svg, render);
    button.append(icon, name);
    const id = ship.id;
    button.addEventListener('click', (e) => this.select(id, e.shiftKey || e.ctrlKey || e.metaKey));
    this.host.append(button);
    this.buttons.set(id, button);
    return button;
  }

  private contactButton(number: number) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'hostile-marker';
    const marker = document.createElement('i');
    const glyph = document.createElement('canvas');
    glyph.width = 240;
    glyph.height = 120;
    glyph.setAttribute('aria-hidden', 'true');
    marker.append(glyph);
    button.append(marker, document.createElement('span'));
    button.addEventListener('click', () => this.inspect(number));
    this.host.append(button);
    this.contacts.set(number, button);
    return button;
  }

  drawContacts(
    tracks: readonly Track[],
    observations: FlightSnapshot['observations'],
    models: boolean,
    target: number | null,
    radar: boolean,
    now: number,
    width: number,
    height: number,
    obstacles: Obstacle[],
    panels: Panel[],
    position: (track: Track) => Point,
    leader: (a: Point, b: Point, colour: string) => void,
  ) {
    for (const [number, button] of this.contacts) {
      if (!tracks.some((track) => track.number === number)) {
        button.remove();
        this.contacts.delete(number);
      }
    }
    // On radar the fix itself is drawn at the measured bearing. Reserve
    // every fix first, so a nearby report cannot cover another ship's dot.
    const fixes = tracks.map(position);
    if (radar) for (const [x, y] of fixes) obstacles.push({ x, y, radius: 12 });
    for (const [index, track] of tracks.entries()) {
      const actual = fixes[index];
      const button = this.contacts.get(track.number) ?? this.contactButton(track.number);
      const hull =
        track.live && models && !radar ? observations.find((o) => o.number === track.number)?.hull : undefined;
      button.toggleAttribute('data-model', !!hull);
      if (hull && button.dataset.hull !== hull) {
        const c = button.querySelector('canvas')!.getContext('2d')!;
        c.clearRect(0, 0, 240, 120);
        c.drawImage(hullSprite({ hull }, '#ff737c'), 0, 0);
        button.dataset.hull = hull;
      }
      button.toggleAttribute('data-locked', track.number === target);
      const [x, y] = actual;
      const offscreen = x < 0 || y < 0 || x > width || y > height;
      const anchor: Point = [Math.max(42, Math.min(width - 42, x)), Math.max(34, Math.min(height - 46, y))];
      const shown = this.place(
        button,
        anchor,
        placeMarker(anchor, obstacles, width, height, panels, track.number + 2, radar),
      );
      const [px, py] = shown;
      obstacles.push({ x: px, y: py, radius: 22 });
      if (!radar) obstacles.push({ x: px, y: py + 26, radius: width > 580 && height > 510 ? 41 : 25 });
      const age = Math.max(0, now - track.time);
      const state = track.live ? 'live' : age === 0 ? 'fix' : 'lost';
      const elapsed =
        age < 60
          ? Math.floor(age) + 's'
          : age < 3600
            ? Math.floor(age / 60) + 'm'
            : age < 86400
              ? Math.floor(age / 3600) + 'h'
              : Math.floor(age / 86400) + 'd';
      const label = track.live ? 'Live' : age === 0 ? 'Fix' : elapsed;
      const colour = track.live ? '#ff737c' : '#ffc17c';
      button.toggleAttribute('data-offscreen', offscreen);
      if (offscreen) button.style.setProperty('--direction', Math.atan2(y - py, x - px) + 'rad');
      else leader(actual, shown, colour);
      button.style.setProperty('--contact', colour);
      button.style.transform = 'translate(' + px + 'px,' + py + 'px) translate(-50%,-50%)';
      if (button.dataset.state !== state) button.dataset.state = state;
      button.toggleAttribute('data-burn', track.live && track.source === 'Engine');
      const name = 'H' + track.number;
      const tag = radar || (track.live && (width <= 365 || height <= 510)) ? name : name + ' · ' + label;
      if (button.lastElementChild!.textContent !== tag) button.lastElementChild!.textContent = tag;
      const reason = track.live ? 'live contact' : age === 0 ? 'position fix' : 'last seen ' + elapsed + ' ago';
      if (button.title !== name + ' · ' + reason) {
        button.setAttribute('aria-label', 'Inspect hostile ' + name + ', ' + reason);
        button.title = name + ' · ' + reason;
      }
    }
  }

  dockTop(height: number) {
    return this.panels.find((el) => el.classList.contains('nav-dock'))?.getBoundingClientRect().top || height;
  }

  panelBounds(width: number, height: number) {
    const inspector =
      width >= 1080 &&
      height >= 680 &&
      this.host.parentElement?.querySelector<HTMLElement>('.mission-panel,.radar-contacts');
    const scale = this.host.parentElement?.querySelector<HTMLElement>('.map-scale');
    const panels = [...this.panels];
    if (inspector) panels.push(inspector);
    if (scale) panels.push(scale);
    return panels
      .filter((el) => !el.matches('.nav-fleet.is-open') || (width >= 1080 && height >= 680))
      .map((el) => el.getBoundingClientRect());
  }

  draw(
    s: FlightSnapshot,
    grouping: boolean,
    radar: boolean,
    angle: number,
    width: number,
    height: number,
    obstacles: Obstacle[],
    panels: Panel[],
    position: (ship: Ship) => Point,
    leader: (a: Point, b: Point, colour: string) => void,
    moving = false,
    groups?: Map<number, Cluster>,
    models = true,
  ) {
    const now = performance.now();
    const dt = now - this.lastFrame;
    this.lastFrame = now;
    this.retain =
      (moving || !s.paused || s.previewPlaying) && !this.reduced.matches && dt < 125 ? Math.exp(-dt / 90) : 0;
    // Reserve the dial's center for the command ship before placing escorts.
    const ships = radar
      ? [...s.ships].sort((a, b) => Number(b.id === s.selected) - Number(a.id === s.selected))
      : s.ships;
    for (const ship of ships) {
      const button = this.buttons.get(ship.id) ?? this.button(ship);
      const actual = position(ship);
      const [x, y] = actual;
      const group = groups?.get(ship.id);
      const hidden = !!(groups && !group) || !ship.hull || x < 0 || y < 0 || x > width || y > height;
      if (button.hidden !== hidden) button.hidden = hidden;
      if (hidden) {
        this.offsets.delete(button);
        continue;
      }
      const label = group && group.count > 1 ? 'Fleet · ' + group.count : ship.name;
      const name = button.querySelector('span')!;
      if (name.textContent !== label) name.textContent = label;
      const contacts = group?.live ?? 0;
      const action =
        group && (group.count > 1 || contacts)
          ? 'Zoom to ' + label + (contacts ? ', ' + contacts + ' live contacts' : '')
          : 'Select ' + ship.name;
      if (button.getAttribute('aria-label') !== action) button.setAttribute('aria-label', action);
      if (contacts) {
        if (name.dataset.contacts !== String(contacts)) name.dataset.contacts = String(contacts);
      } else if (name.dataset.contacts) delete name.dataset.contacts;
      const centred = radar && ship.id === s.selected;
      if (centred) this.offsets.delete(button);
      const shown = centred
        ? actual
        : this.place(
            button,
            actual,
            placeMarker(
              actual,
              obstacles,
              width,
              height,
              panels,
              ship.id,
              false,
              contacts ? 48 : group && group.count > 1 ? 31 : 17,
            ),
          );
      const [px, py] = shown;
      obstacles.push({ x: px, y: py, radius: 25 }, { x: px, y: py + 30, radius: 18 });
      if (px !== x || py !== y) leader(actual, shown, ship.colour);
      const selected = ship.id === s.selected;
      const bearing =
        !radar && selected && s.planning && !s.preview && s.course
          ? Math.atan2(engineAim(s.course, 'release')[1], engineAim(s.course, 'release')[0])
          : ship.heading;
      if (button.dataset.hull !== ship.shipClass) {
        button.dataset.hull = ship.shipClass;
        button.querySelector('polygon')!.setAttribute('points', outline(ship.shipClass));
      }
      button.toggleAttribute('data-model', models);
      if (models) {
        const key = hullKey(ship.design, ship.colour);
        if (button.dataset.modelKey !== key) {
          button.dataset.modelKey = key;
          const c = button.querySelector('canvas')!.getContext('2d')!;
          c.clearRect(0, 0, 240, 120);
          c.drawImage(hullSprite(ship.design, ship.colour), 0, 0);
        }
      }
      const burning = ship.burn > 0;
      if (burning) button.style.setProperty('--jet', Math.min(32, 12 + ship.burn * 7) + 'px');
      const active = grouping ? s.salvo?.members.some((m) => m.id === ship.id && m.included) : selected;
      const pressed = active ? 'true' : 'false';
      if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
      button.toggleAttribute('data-group', grouping);
      button.toggleAttribute('data-fleet', !!ship.fleet);
      button.toggleAttribute('data-flagship', ship.lead);
      button.toggleAttribute('data-burning', burning);
      const time = ship.lastPulse;
      if (!radar && time !== null && button.dataset.pulse !== String(time)) {
        button.dataset.pulse = String(time);
        if (s.fleetTime - time < 6 * 3600 && !this.reduced.matches) {
          const ring = document.createElement('b');
          ring.className = 'scan-wave';
          button.append(ring);
          ring.addEventListener('animationend', () => ring.remove(), { once: true });
        }
      }
      if (time === null) delete button.dataset.pulse;
      button.style.setProperty('--bearing', -bearing - angle + 'rad');
      button.style.transform = 'translate(' + px + 'px,' + py + 'px) translate(-50%,-50%)';
    }
  }
}
