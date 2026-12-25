import { expect, it } from 'vitest';
import { libraryHulls } from '../library';
import { isNewSpecies } from '../new-species-fleet';
import { allBays, checkBays } from './bays.check';

const hosts = libraryHulls.filter((id) => isNewSpecies(id) && allBays(id).length);

it('finds a bay on every ship of The New Species whose model has an open hangar or a dock', () => {
  expect([...hosts].sort()).toEqual([
    'tns-armstrong', 'tns-gont-cruiser', 'tns-hss-aurora', 'tns-lacedaemon', 'tns-leviathan', 'tns-liberty',
    'tns-nidhogg', 'tns-ninel', 'tns-omni-carrier', 'tns-thanatos', 'tns-tripoli', 'tns-urona-3', 'tns-valor',
  ]); // prettier-ignore
});
checkBays(hosts);
