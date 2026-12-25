import type { BufferGeometry } from 'three';
import { partById } from '../../lib/fitting/components';
import { frameOf } from '../../lib/fitting/hardpoints';
import type { Ship } from '../../lib/fitting/locker';
import { blackShip, type BlackShipFleet, type BlackShipHull } from '../black-ship-fleet';
import type { HullSpec } from '../new-species/spec';
import { spec as aquilon } from './aquilon.data';
import { spec as asteroidStation } from './asteroid-station.data';
import { spec as beak } from './beak.data';
import { spec as caystonCorvette } from './cayston-corvette.data';
import { spec as civilFighter } from './civil-fighter.data';
import { spec as compostHauler } from './compost-hauler.data';
import { spec as corvetteEscort } from './corvette-escort.data';
import { spec as corvetteHeavy } from './corvette-heavy.data';
import { spec as corvettePatrol } from './corvette-patrol.data';
import { spec as corvus } from './corvus.data';
import { spec as d22 } from './d22.data';
import { spec as defenseSatellite } from './defense-satellite.data';
import { spec as dragonfly } from './dragonfly.data';
import { spec as drazzanCruiser } from './drazzan-cruiser.data';
import { spec as drazzanDestroyer } from './drazzan-destroyer.data';
import { spec as drazzanFighter } from './drazzan-fighter.data';
import { spec as drazzanGunship } from './drazzan-gunship.data';
import { spec as drazzanPod } from './drazzan-pod.data';
import { spec as drazzanShuttle } from './drazzan-shuttle.data';
import { spec as exaltedVirtue } from './exalted-virtue.data';
import { spec as freighter } from './freighter.data';
import { spec as gunPlatform } from './gun-platform.data';
import { spec as harrier } from './harrier.data';
import { spec as hotPod } from './hot-pod.data';
import { spec as impaler } from './impaler.data';
import { spec as jammerPost } from './jammer-post.data';
import { spec as lifePod } from './life-pod.data';
import { spec as lightDestroyer } from './light-destroyer.data';
import { spec as longstride } from './longstride.data';
import { spec as mantis } from './mantis.data';
import { spec as mauler } from './mauler.data';
import { spec as maulerIv } from './mauler-iv.data';
import { spec as miningDrone } from './mining-drone.data';
import { spec as navyBattleship } from './navy-battleship.data';
import { spec as navyCruiser } from './navy-cruiser.data';
import { spec as navyDestroyer } from './navy-destroyer.data';
import { spec as navyFrigate } from './navy-frigate.data';
import { spec as needle } from './needle.data';
import { spec as noirNavio } from './noir-navio.data';
import { spec as orbitalPod } from './orbital-pod.data';
import { spec as outpostKaelen } from './outpost-kaelen.data';
import { spec as passengerShuttle } from './passenger-shuttle.data';
import { spec as patrolGunship } from './patrol-gunship.data';
import { spec as pirateDestroyer } from './pirate-destroyer.data';
import { spec as pirateFighter } from './pirate-fighter.data';
import { spec as pirateGunship } from './pirate-gunship.data';
import { spec as pirateHeavyFreighter } from './pirate-heavy-freighter.data';
import { spec as pirateLightFreighter } from './pirate-light-freighter.data';
import { spec as probe } from './probe.data';
import { spec as raptor } from './raptor.data';
import { spec as raptor2 } from './raptor-2.data';
import { spec as regent } from './regent.data';
import { spec as revenant } from './revenant.data';
import { spec as rightfulPath } from './rightful-path.data';
import { spec as royalFavor } from './royal-favor.data';
import { spec as seagull } from './seagull.data';
import { spec as shadow } from './shadow.data';
import { spec as tilgorFighter } from './tilgor-fighter.data';
import { trimMesh, trimSpec } from './trim';
import { spec as tug } from './tug.data';
import { spec as urDiviner } from './ur-diviner.data';
import { spec as volantisDock } from './volantis-dock.data';
import { spec as vulture } from './vulture.data';
import { spec as wasteContainer } from './waste-container.data';
import { spec as woodShaft } from './wood-shaft.data';
import { spec as ykantiFreighter } from './ykanti-freighter.data';
import { spec as ykantiFrigate } from './ykanti-frigate.data';

// The hulls of The Black Ship that are built. The data of a ship is small and
// loads with the page. Her shape loads when somebody looks at her.
type Built = {
  spec: HullSpec;
  load: () => Promise<{ geometry(): BufferGeometry; cage?(): BufferGeometry; inner?(): BufferGeometry }>;
};
const asBuilt: Partial<Record<BlackShipHull, Built>> = {
  'tbs-aquilon': { spec: aquilon, load: () => import('./aquilon') },
  'tbs-asteroid-station': { spec: asteroidStation, load: () => import('./asteroid-station') },
  'tbs-beak': { spec: beak, load: () => import('./beak') },
  'tbs-cayston-corvette': { spec: caystonCorvette, load: () => import('./cayston-corvette') },
  'tbs-civil-fighter': { spec: civilFighter, load: () => import('./civil-fighter') },
  'tbs-compost-hauler': { spec: compostHauler, load: () => import('./compost-hauler') },
  'tbs-corvette-escort': { spec: corvetteEscort, load: () => import('./corvette-escort') },
  'tbs-corvette-heavy': { spec: corvetteHeavy, load: () => import('./corvette-heavy') },
  'tbs-corvette-patrol': { spec: corvettePatrol, load: () => import('./corvette-patrol') },
  'tbs-corvus': { spec: corvus, load: () => import('./corvus') },
  'tbs-d22': { spec: d22, load: () => import('./d22') },
  'tbs-defense-satellite': { spec: defenseSatellite, load: () => import('./defense-satellite') },
  'tbs-dragonfly': { spec: dragonfly, load: () => import('./dragonfly') },
  'tbs-drazzan-cruiser': { spec: drazzanCruiser, load: () => import('./drazzan-cruiser') },
  'tbs-drazzan-destroyer': { spec: drazzanDestroyer, load: () => import('./drazzan-destroyer') },
  'tbs-drazzan-fighter': { spec: drazzanFighter, load: () => import('./drazzan-fighter') },
  'tbs-drazzan-gunship': { spec: drazzanGunship, load: () => import('./drazzan-gunship') },
  'tbs-drazzan-pod': { spec: drazzanPod, load: () => import('./drazzan-pod') },
  'tbs-drazzan-shuttle': { spec: drazzanShuttle, load: () => import('./drazzan-shuttle') },
  'tbs-exalted-virtue': { spec: exaltedVirtue, load: () => import('./exalted-virtue') },
  'tbs-freighter': { spec: freighter, load: () => import('./freighter') },
  'tbs-gun-platform': { spec: gunPlatform, load: () => import('./gun-platform') },
  'tbs-harrier': { spec: harrier, load: () => import('./harrier') },
  'tbs-hot-pod': { spec: hotPod, load: () => import('./hot-pod') },
  'tbs-impaler': { spec: impaler, load: () => import('./impaler') },
  'tbs-jammer-post': { spec: jammerPost, load: () => import('./jammer-post') },
  'tbs-life-pod': { spec: lifePod, load: () => import('./life-pod') },
  'tbs-light-destroyer': { spec: lightDestroyer, load: () => import('./light-destroyer') },
  'tbs-longstride': { spec: longstride, load: () => import('./longstride') },
  'tbs-mantis': { spec: mantis, load: () => import('./mantis') },
  'tbs-mauler': { spec: mauler, load: () => import('./mauler') },
  'tbs-mauler-iv': { spec: maulerIv, load: () => import('./mauler-iv') },
  'tbs-mining-drone': { spec: miningDrone, load: () => import('./mining-drone') },
  'tbs-navy-battleship': { spec: navyBattleship, load: () => import('./navy-battleship') },
  'tbs-navy-cruiser': { spec: navyCruiser, load: () => import('./navy-cruiser') },
  'tbs-navy-destroyer': { spec: navyDestroyer, load: () => import('./navy-destroyer') },
  'tbs-navy-frigate': { spec: navyFrigate, load: () => import('./navy-frigate') },
  'tbs-needle': { spec: needle, load: () => import('./needle') },
  'tbs-noir-navio': { spec: noirNavio, load: () => import('./noir-navio') },
  'tbs-orbital-pod': { spec: orbitalPod, load: () => import('./orbital-pod') },
  'tbs-outpost-kaelen': { spec: outpostKaelen, load: () => import('./outpost-kaelen') },
  'tbs-passenger-shuttle': { spec: passengerShuttle, load: () => import('./passenger-shuttle') },
  'tbs-patrol-gunship': { spec: patrolGunship, load: () => import('./patrol-gunship') },
  'tbs-pirate-destroyer': { spec: pirateDestroyer, load: () => import('./pirate-destroyer') },
  'tbs-pirate-fighter': { spec: pirateFighter, load: () => import('./pirate-fighter') },
  'tbs-pirate-gunship': { spec: pirateGunship, load: () => import('./pirate-gunship') },
  'tbs-pirate-heavy-freighter': { spec: pirateHeavyFreighter, load: () => import('./pirate-heavy-freighter') },
  'tbs-pirate-light-freighter': { spec: pirateLightFreighter, load: () => import('./pirate-light-freighter') },
  'tbs-probe': { spec: probe, load: () => import('./probe') },
  'tbs-raptor': { spec: raptor, load: () => import('./raptor') },
  'tbs-raptor-2': { spec: raptor2, load: () => import('./raptor-2') },
  'tbs-regent': { spec: regent, load: () => import('./regent') },
  'tbs-revenant': { spec: revenant, load: () => import('./revenant') },
  'tbs-rightful-path': { spec: rightfulPath, load: () => import('./rightful-path') },
  'tbs-royal-favor': { spec: royalFavor, load: () => import('./royal-favor') },
  'tbs-seagull': { spec: seagull, load: () => import('./seagull') },
  'tbs-shadow': { spec: shadow, load: () => import('./shadow') },
  'tbs-tilgor-fighter': { spec: tilgorFighter, load: () => import('./tilgor-fighter') },
  'tbs-tug': { spec: tug, load: () => import('./tug') },
  'tbs-ur-diviner': { spec: urDiviner, load: () => import('./ur-diviner') },
  'tbs-volantis-dock': { spec: volantisDock, load: () => import('./volantis-dock') },
  'tbs-vulture': { spec: vulture, load: () => import('./vulture') },
  'tbs-waste-container': { spec: wasteContainer, load: () => import('./waste-container') },
  'tbs-wood-shaft': { spec: woodShaft, load: () => import('./wood-shaft') },
  'tbs-ykanti-freighter': { spec: ykantiFreighter, load: () => import('./ykanti-freighter') },
  'tbs-ykanti-frigate': { spec: ykantiFrigate, load: () => import('./ykanti-frigate') },
};
export const builtHulls = Object.keys(asBuilt) as BlackShipHull[];
/** Each at the size of the table, to the metre where her builder was a little off. */
export const hulls: Partial<Record<BlackShipHull, Built>> = Object.fromEntries(
  builtHulls.map((hull) => {
    const { spec, load } = asBuilt[hull]!;
    return [
      hull,
      {
        spec: trimSpec(hull, spec),
        load: async () => {
          const { geometry } = await load();
          return { geometry: () => trimMesh(hull, geometry()) };
        },
      },
    ];
  }),
);

/** Paint over the parts. A pale gun would give a black ship away, and a gray one looks lost on a shell. */
const coats: Partial<Record<BlackShipFleet, number>> = { black: 0x3b3e4a, drazzan: 0x8a7354 };
/** One of these ships as the fitting rules see her. */
export function blackShipShip(hull: BlackShipHull): Ship | undefined {
  const spec = hulls[hull]?.spec;
  if (!spec) return;
  const { name, metres, fleet } = blackShip[hull];
  const { frame, standard } = frameOf(name, metres, spec.mounts, partById);
  const coat = coats[fleet];
  return { id: hull, hull, frame: coat ? { ...frame, coat } : frame, standard };
}
