import type { FlightSnapshot } from './flight';

type Point = [number, number];
type Ship = FlightSnapshot['ships'][number];
type Panel = Pick<DOMRect, 'top' | 'left' | 'right' | 'bottom'>;
export interface Obstacle {
  x: number;
  y: number;
  radius: number;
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
  for (let ring = 0; ring <= 10; ring++) {
    const n = ring ? 12 * ring : 1;
    for (let i = 0; i < n; i++) {
      const angle = bearing + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI * 2) / n;
      const px = x + 24 * ring * Math.cos(angle);
      const py = y + 24 * ring * Math.sin(angle);
      if (px < 30 || px > width - 30 || py < 26 || py > height - 36) continue;
      if (panels.some((box) => px + 26 > box.left && px - 26 < box.right && py + 40 > box.top && py - 23 < box.bottom))
        continue;
      if (
        obstacles.every(
          (o) =>
            Math.hypot(px - o.x, py - o.y) >= o.radius + 22 && Math.hypot(px - o.x, py + 28 - o.y) >= o.radius + 17,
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
  private readonly buttons = new Map<number, HTMLButtonElement>();

  constructor(
    private readonly host: HTMLElement,
    private readonly select: (id: number) => void,
  ) {
    this.panels = Array.from(
      host.parentElement!.querySelectorAll<HTMLElement>(
        '.nav-top,.nav-summary,.nav-zoom,.nav-dock,.fleet-clock,.nav-fleet,.mission-tools',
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
    button.append(document.createElement('i'), name);
    const id = ship.id;
    button.addEventListener('click', () => this.select(id));
    this.host.append(button);
    this.buttons.set(id, button);
    return button;
  }

  panelBounds(width: number, height: number) {
    const inspector =
      width >= 1080 && height >= 680 && this.host.parentElement?.querySelector<HTMLElement>('.mission-panel');
    const panels = inspector ? [...this.panels, inspector] : this.panels;
    return panels
      .filter((el) => !el.matches('.nav-fleet.is-open') || (width >= 1080 && height >= 680))
      .map((el) => el.getBoundingClientRect());
  }

  draw(
    s: FlightSnapshot,
    angle: number,
    width: number,
    height: number,
    obstacles: Obstacle[],
    panels: Panel[],
    position: (ship: Ship) => Point,
    leader: (a: Point, b: Point, colour: string) => void,
  ) {
    for (const ship of s.ships) {
      const button = this.buttons.get(ship.id) ?? this.button(ship);
      const actual = position(ship);
      const [x, y] = actual;
      button.hidden = x < 0 || y < 0 || x > width || y > height;
      if (button.hidden) continue;
      const shown = placeMarker(actual, obstacles, width, height, panels, ship.id);
      const [px, py] = shown;
      obstacles.push({ x: px, y: py, radius: 25 }, { x: px, y: py + 30, radius: 18 });
      if (px !== x || py !== y) leader(actual, shown, ship.colour);
      const selected = ship.id === s.selected;
      const bearing =
        selected && s.planning && !s.preview && s.course
          ? Math.atan2(s.course.outbound[1], s.course.outbound[0])
          : ship.heading;
      const burning = ship.burn > 0;
      button.setAttribute('aria-pressed', selected ? 'true' : 'false');
      button.toggleAttribute('data-burning', burning);
      const time = ship.lastPulse;
      if (time !== null && button.dataset.pulse !== String(time)) {
        button.dataset.pulse = String(time);
        if (s.fleetTime - time < 6 * 3600 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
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
