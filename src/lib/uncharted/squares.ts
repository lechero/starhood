import type { Picture } from './pictures';
import { towns, type KeeperId, type Town } from './towns';
import type { PlaceId, TownId } from './types';

// Each point marks the feet of a keeper on the uncropped painting, in percent
// from the left and top. The labels go below the feet. towns.ts owns the doors.
export type Spots = Partial<Record<PlaceId, [number, number]>>;
export type Square = Picture & { spots: Spots };

function square(id: TownId, scene: string, spots: Spots): Square {
  return {
    file: `/uncharted/towns/${id}.webp`,
    small: `/uncharted/towns/${id}-small.webp`,
    alt: towns[id].name + ' · ' + scene,
    spots,
  };
}

export const squareArt: Record<TownId, Square> = {
  highport: square('highport', 'An orbital tram crosses the view of Earth between a blue control room and a welding bay.', {
    harbour: [26, 45], yard: [79, 45], bar: [18, 79], jobs: [46, 85], exchange: [83, 81],
  }),
  shackleton: square('shackleton', 'A shuttle is welded above a steaming canteen under the rim of a lunar crater.', {
    yard: [24, 47], harbour: [54, 48], exchange: [83, 47], bar: [23, 81], jobs: [79, 82],
  }),
  'phobos-yard': square('phobos-yard', 'A blue job terminal glows between the control tower and the repair cranes under a red Martian sky.', {
    harbour: [21, 47], jobs: [49, 49], yard: [80, 48], exchange: [23, 79], bar: [76, 80],
  }),
  occator: square('occator', 'A glass cargo hall overlooks a steaming soup counter and the glowing asteroid map at the registry.', {
    harbour: [22, 53], exchange: [53, 52], yard: [81, 52], bar: [22, 83], jobs: [53, 85], claims: [78, 82],
  }),
  ishtar: square('ishtar', 'Golden clouds light the elevated rail line, the canteen and the greenhouses of the aerostat.', {
    harbour: [22, 49], exchange: [80, 48], bar: [21, 83], jobs: [80, 82],
  }),
  terminator: square('terminator', 'Sunlit mirrors rise above the repair gantry, a glowing furnace and a line of metal ingots.', {
    yard: [20, 53], harbour: [50, 55], exchange: [84, 54], bar: [23, 85], jobs: [76, 85],
  }),
  rheasilvia: square('rheasilvia', 'An ore wheel towers over the freight lift and the blue crystal hologram in the registry.', {
    harbour: [15, 42], exchange: [43, 53], yard: [80, 51], bar: [21, 83], jobs: [55, 85], claims: [78, 84],
  }),
  'psyche-deep': square('psyche-deep', 'An open shaft divides the control tower and the cargo racks, with a crane above the canteen.', {
    harbour: [23, 48], exchange: [79, 50], bar: [24, 80], jobs: [78, 82],
  }),
  'pallas-freehold': square('pallas-freehold', 'Violet light spills from the bazaar between the relay tower and a bay full of stripped hulls.', {
    harbour: [21, 47], exchange: [49, 49], yard: [80, 47], bar: [23, 80], jobs: [50, 84], claims: [82, 81],
  }),
};

export const keeperSprite = (id: KeeperId) => `/uncharted/keepers/${id}.webp`;

// A second desk run by the harbour master is marked with a ship hologram.
export function stallArt(town: Town, place: PlaceId) {
  const keeper = town.keepers[place];
  if (!keeper || (place === 'yard' && keeper === town.keepers.harbour)) return;
  return keeperSprite(keeper);
}
