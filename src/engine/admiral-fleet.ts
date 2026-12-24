import { subtract } from '../lib/flight/propagator';
import { admiralRange } from './admiral-zoom';
import { ramp } from './aurora/flight-physics';
import { fleetKey, fleetPositions } from './capitals';
import type { ChartLayout } from './chart-layout';
import type { localFrame } from './ship-local';
import { bearingDial, type ProximityMark } from './ship-navigation';
import type { DeckStatus } from './ship-ports';
import type { MapHit } from './ship-rendezvous';
import { solarProjection } from './ship-solar';
import { authorityFor } from './vessel-roster';

type Local = ReturnType<typeof localFrame>;
type Point = { x: number; y: number };

// The formation is a metre-scale scene. Command ships beyond its range
// sit outside the compass, with a tick on their bearing and a true range.
export function fleetCompass(
  s: DeckStatus,
  host: string,
  width: number,
  height: number,
  angle: number,
  polar: number,
  layout: ChartLayout,
  controls: Omit<MapHit, 'id'>[],
  nearby: ProximityMark[],
  followed?: string,
  alongside?: string,
) {
  const ring = s.orbitFor(host);
  const own = subtract(s.state.position, ring.position);
  const dial = bearingDial(width, height, angle, polar);
  const project = solarProjection(1, 1, angle, polar);
  const size = Math.max(24, Math.min(42, Math.min(width, height) * 0.079));
  const marks = fleetPositions(s, ring)
    .filter(({ ship }) => authorityFor(ship) === 'command' && ship.hull !== followed && ship.hull !== alongside)
    .map(({ ship, offset, tangent }) => {
      const delta = subtract(offset, own);
      const km = Math.hypot(...delta);
      const direction = project(tangent);
      const bearing = Math.atan2(delta[1], delta[0]);
      const fix = dial.point(bearing);
      // Use the spare height in portrait and width in landscape. A
      // grazing angle still leaves two distinct sides of the compass.
      const yaw = angle - bearing;
      const point = {
        x: Math.cos(yaw) * Math.min(width * 0.41, dial.radius * 1.48),
        y: Math.sin(yaw) * Math.min(height * 0.39, dial.radius * 1.55),
      };
      return {
        ...point,
        point,
        fix,
        km,
        ship,
        size,
        key: ship.hull,
        r: size * 0.6 + 6,
        bearing: Math.atan2(-direction.y, direction.x),
      };
    })
    .sort((a, b) => a.km - b.km);
  const fixed = [
    { x: 0, y: 0, r: dial.radius * 0.75 },
    ...nearby.map((p) => ({ x: p.x, y: p.y, r: p.station ? dial.radius * 0.32 : 12 })),
  ];
  const hidden = layout.arrange(
    marks,
    fixed,
    controls,
    { x: 0, y: 0 },
    {
      left: 5 - width / 2,
      right: width / 2 - 5,
      top: 5 - height / 2,
      bottom: height / 2 - 5,
    },
  );
  return marks.filter((p) => !hidden.has(p.key));
}

type Contact = ReturnType<typeof fleetCompass>[number];

export function fleetCallout(p: Contact, opacity = 1): ProximityMark {
  return {
    id: fleetKey(p.ship),
    x: p.x,
    y: p.y,
    name: p.ship.name,
    station: false,
    distance: admiralRange(p.km),
    orbital: { opacity, size: p.size, color: '#' + p.ship.color.toString(16).padStart(6, '0'), fix: p.fix },
  };
}

export type MarkerFrame = {
  ship: Point;
  resolved: boolean;
  fleet: (Point & Pick<Local['fleet'][number], 'ship' | 'size' | 'behind' | 'bearing'>)[];
};

// Each hull owns just one mesh, including on an interrupted zoom. Move
// the command ships from their compass bearings into their orbital slots.
// Other ships grow in after the nearby station has cleared the view.
export function fleetMarkers(contacts: Contact[], local: Local | null, strength: number, orbital: number): MarkerFrame {
  const fleet: MarkerFrame['fleet'] = [];
  const onRim = new Map(contacts.map((p) => [p.key, p]));
  const reveal = ramp(orbital, 0.36, 0.96);
  if (local?.resolved) {
    for (const p of local.fleet) {
      const at = onRim.get(p.ship.hull);
      const x = p.x - local.ship.x,
        y = p.y - local.ship.y;
      if (at) {
        const t = p.shown > 0.2 ? ramp(orbital, 0.06, 0.76) : 0;
        // Move this frame's pin and name with the model. The bearing fix stays put.
        at.x += (x - at.x) * t;
        at.y += (y - at.y) * t;
        const size = at.size * strength + p.size * orbital * local.resolve;
        fleet.push({ ...at, size, behind: p.behind * t });
        onRim.delete(p.ship.hull);
      } else if (reveal > 0 && p.size > 0) {
        fleet.push({ x, y, ship: p.ship, bearing: p.bearing, behind: p.behind, size: p.size * reveal * local.resolve });
      }
    }
  }
  for (const p of onRim.values()) fleet.push({ ...p, size: p.size * strength, behind: 0 });
  return { ship: { x: 0, y: 0 }, fleet, resolved: fleet.length > 0 };
}
