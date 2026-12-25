import { expect, it } from 'vitest';
import { isBlackShip } from '../black-ship-fleet';
import { libraryHulls } from '../library';
import { allBays, checkBays } from './bays.check';

const hosts = libraryHulls.filter((id) => isBlackShip(id) && allBays(id).length);

it('finds a bay on every ship of The Black Ship whose model has an open hangar or a dock', () => {
  expect(hosts.map((id) => id.slice(4)).sort()).toEqual([
    'asteroid-station', 'beak', 'cayston-corvette', 'corvette-escort', 'corvette-heavy', 'corvette-patrol', 'corvus',
    'drazzan-cruiser', 'drazzan-destroyer', 'exalted-virtue', 'impaler', 'light-destroyer', 'longstride', 'mauler',
    'navy-battleship', 'navy-cruiser', 'navy-destroyer', 'navy-frigate', 'noir-navio', 'outpost-kaelen',
    'pirate-destroyer', 'pirate-heavy-freighter', 'regent', 'revenant', 'rightful-path', 'shadow', 'volantis-dock',
    'wood-shaft',
  ]); // prettier-ignore
});
checkBays(hosts, {
  // The gunship is longer than any place in her two halls.
  'tbs-drazzan-cruiser': { 'tbs-drazzan-gunship': 'length' },
  // The Seagulls live behind the eight doors, and those are shut.
  'tbs-outpost-kaelen': { 'tbs-seagull': 'beam' },
});
