import type { BufferGeometry } from 'three';
import { partById } from '../../lib/fitting/components';
import { frameOf } from '../../lib/fitting/hardpoints';
import type { Ship } from '../../lib/fitting/locker';
import { newSpecies, type NewSpeciesHull } from '../new-species-fleet';
import { spec as armstrong } from './armstrong.data';
import { spec as bus } from './bus.data';
import { spec as corvette } from './corvette.data';
import { spec as disruptorBuoy } from './disruptor-buoy.data';
import { spec as dropShuttle } from './drop-shuttle.data';
import { spec as envoyShuttle } from './envoy-shuttle.data';
import { spec as et21 } from './et-21.data';
import { spec as gontCruiser } from './gont-cruiser.data';
import { spec as hssAurora } from './hss-aurora.data';
import { spec as lacedaemon } from './lacedaemon.data';
import { spec as leviathan } from './leviathan.data';
import { spec as liberty } from './liberty.data';
import { spec as lowelana } from './lowelana.data';
import { spec as macPlatform } from './mac-platform.data';
import { spec as nidhogg } from './nidhogg.data';
import { spec as ninel } from './ninel.data';
import { spec as omniBattleship } from './omni-battleship.data';
import { spec as omniCarrier } from './omni-carrier.data';
import { spec as omniCruiser } from './omni-cruiser.data';
import { spec as omniDestroyer } from './omni-destroyer.data';
import { spec as omniDisruptor } from './omni-disruptor.data';
import { spec as omniFrigate } from './omni-frigate.data';
import { spec as omniTransport } from './omni-transport.data';
import { spec as prime } from './prime.data';
import { spec as republicDestroyer } from './republic-destroyer.data';
import { spec as scout } from './scout.data';
import type { HullSpec } from './spec';
import { spec as thanatos } from './thanatos.data';
import { spec as tripoli } from './tripoli.data';
import { spec as urona } from './urona-3.data';
import { spec as valor } from './valor.data';

// The hulls of The New Species that are built. The data of a ship is small and
// loads with the page. Her shape loads when somebody looks at her.
type Built = { spec: HullSpec; load: () => Promise<{ geometry(): BufferGeometry }> };
export const hulls: Partial<Record<NewSpeciesHull, Built>> = {
  'tns-valor': { spec: valor, load: () => import('./valor') },
  'tns-armstrong': { spec: armstrong, load: () => import('./armstrong') },
  'tns-liberty': { spec: liberty, load: () => import('./liberty') },
  'tns-thanatos': { spec: thanatos, load: () => import('./thanatos') },
  'tns-lacedaemon': { spec: lacedaemon, load: () => import('./lacedaemon') },
  'tns-nidhogg': { spec: nidhogg, load: () => import('./nidhogg') },
  'tns-leviathan': { spec: leviathan, load: () => import('./leviathan') },
  'tns-tripoli': { spec: tripoli, load: () => import('./tripoli') },
  'tns-et-21': { spec: et21, load: () => import('./et-21') },
  'tns-drop-shuttle': { spec: dropShuttle, load: () => import('./drop-shuttle') },
  'tns-envoy-shuttle': { spec: envoyShuttle, load: () => import('./envoy-shuttle') },
  'tns-bus': { spec: bus, load: () => import('./bus') },
  'tns-disruptor-buoy': { spec: disruptorBuoy, load: () => import('./disruptor-buoy') },
  'tns-mac-platform': { spec: macPlatform, load: () => import('./mac-platform') },
  'tns-lowelana': { spec: lowelana, load: () => import('./lowelana') },
  'tns-ninel': { spec: ninel, load: () => import('./ninel') },
  'tns-republic-destroyer': { spec: republicDestroyer, load: () => import('./republic-destroyer') },
  'tns-corvette': { spec: corvette, load: () => import('./corvette') },
  'tns-scout': { spec: scout, load: () => import('./scout') },
  'tns-urona-3': { spec: urona, load: () => import('./urona-3') },
  'tns-omni-battleship': { spec: omniBattleship, load: () => import('./omni-battleship') },
  'tns-omni-cruiser': { spec: omniCruiser, load: () => import('./omni-cruiser') },
  'tns-omni-carrier': { spec: omniCarrier, load: () => import('./omni-carrier') },
  'tns-omni-disruptor': { spec: omniDisruptor, load: () => import('./omni-disruptor') },
  'tns-omni-destroyer': { spec: omniDestroyer, load: () => import('./omni-destroyer') },
  'tns-omni-frigate': { spec: omniFrigate, load: () => import('./omni-frigate') },
  'tns-omni-transport': { spec: omniTransport, load: () => import('./omni-transport') },
  'tns-prime': { spec: prime, load: () => import('./prime') },
  'tns-gont-cruiser': { spec: gontCruiser, load: () => import('./gont-cruiser') },
  'tns-hss-aurora': { spec: hssAurora, load: () => import('./hss-aurora') },
};
export const builtHulls = Object.keys(hulls) as NewSpeciesHull[];

/** One of these ships as the fitting rules see her. */
export function newSpeciesShip(hull: NewSpeciesHull): Ship | undefined {
  const spec = hulls[hull]?.spec;
  if (!spec) return;
  const { name, metres } = newSpecies[hull];
  return { id: hull, hull, ...frameOf(name, metres, spec.mounts, partById) };
}
