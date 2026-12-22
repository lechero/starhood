import { wingName } from '../../capitals';
import type { Distribution } from '../../../lib/flight/aurora/grid';
import { formatDistance, formatJd } from '../../../lib/astro/format';
import { AU_KM, LIGHT_SECOND_AU, SECONDS_PER_DAY } from '../../../lib/astro/constants';
import { TANK_CAPACITY } from '../../../lib/flight/fuel';
import type { DeckStatus } from '../../ship-ports';
import { stands } from '../airframes';
import type { DeckLoad } from '../sortie';
import type { Action } from './layout';

// Eight of the forty fighters fly. The rest keep their stands in the bays.
const flying = stands.filter((stand) => stand.flying).length,
  reserve = stands.length - flying;
export function instruments(s: DeckStatus, load: DeckLoad, grid?: Distribution) {
  const name = (key: string) => s.bodies.find((b) => b.body.id === key)?.body.name ?? key;
  const destination = s.destination?.port.name ?? name(s.target);
  const km = s.destination?.range ?? s.range;
  const distance = formatDistance(km / AU_KM);
  const fuel = ((100 * s.fuel) / TANK_CAPACITY).toFixed(1) + '%';
  const thrust = s.burn.toFixed(2) + ' G';
  const heading = (((((s.heading * 180) / Math.PI) % 360) + 360) % 360).toFixed(1) + '°';
  const phase = s.preview || s.phase;
  const utc = formatJd(s.jd);
  const fighter = grid?.wing && grid.wing !== 'eagle' ? ' ' + wingName[grid.wing] : ' Eagles';
  const metrics: Record<Action, [string, string][]> = {
    navigation: [
      ['Heading', heading],
      ['Thrust', thrust],
      ['Destination', destination],
    ],
    course: [
      ['Destination', destination],
      ['Range', distance],
      [
        'Arrival',
        s.course ? formatJd(s.jd + (s.course.arrival - s.state.elapsed) / SECONDS_PER_DAY).slice(2, 16) : 'No plot',
      ],
    ],
    speed: [
      ['Fuel', fuel],
      ['Drive', thrust],
      ['Solar speed', s.speed.toFixed(2) + ' km/s'],
    ],
    tactical: [
      ['Track', name(s.target)],
      ['Slant range', formatDistance(s.range / AU_KM)],
      ['Relative speed', s.relativeSpeed.toFixed(2) + ' km/s'],
    ],
    solar: [
      ['Reference', name(s.reference)],
      ['Solar speed', s.speed.toFixed(2) + ' km/s'],
      ['Bodies', String(s.bodies.length)],
    ],
    drill: [
      ['Quad mounts', '4 × 4'],
      ['Mini railguns', '16'],
      ['Drill sector', s.motion.dockFit > 0 ? 'Starboard' : 'Both sides'],
    ],
    bays: [
      ['Launch tubes', '4'],
      ['Spacecraft locks', '3'],
      ['Fighters in bays', String(reserve + load.eagles)],
    ],
    wing: [
      ['Away', flying - load.eagles + fighter],
      ['Berthed', reserve + load.eagles + fighter],
      ['Launch pairs', '2'],
    ],
    shuttle: [
      ['Type', 'Petrel UT'],
      ['On apron', load.petrels + ' / 2'],
      ['Away', String(2 - load.petrels)],
    ],
    preview: [
      ['Flight', phase],
      ['Fuel', fuel],
      ['Target', destination],
    ],
  };
  const communications: [string, string][] = [
    ['Relay', destination],
    ['Link distance', distance],
    ['One-way delay', (km / AU_KM / LIGHT_SECOND_AU).toFixed(2) + ' s'],
  ];
  return {
    grid,
    power: [
      ['Bus', grid ? grid.used + ' / ' + grid.capacity + ' PU' : '—'],
      ['Shields', grid ? Math.floor(grid.shield) + '%' : '—'],
      ['System alerts', String(grid?.faults.length ?? 0)],
    ] as [string, string][],
    metrics,
    communications,
    utc,
    phase,
    heading,
    fuel,
    thrust,
    distance,
    destination,
    reference: name(s.reference),
    bodyId: s.reference,
    drive: s.motion.drive,
    bearing: s.heading,
  };
}
export type Instruments = ReturnType<typeof instruments>;
