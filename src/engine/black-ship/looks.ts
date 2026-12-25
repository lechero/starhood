import type { BufferGeometry } from 'three';
import type { BlackShipHull } from '../black-ship-fleet';
import type { Bay } from '../exforce/docking';
import type { Pose } from '../new-species/spec';
import { trimMesh } from './trim';

// A page can show a ship in other paint or in another state, or a small thing
// that belongs to her. Every shape is 400 units long, like a hull, and loads
// when somebody presses the button.
export type Look = {
  /** The words on the button. */
  label: string;
  /** What one sees, in a sentence or two. It takes the place of the description. */
  text: string;
  load: () => Promise<BufferGeometry>;
  /** Her guns are not on it, and no engine burns. */
  bare?: true;
  /** Her guns stay on and her engines are cold. */
  dark?: true;
  /** The biowaste inside vents, catches a spark and burns. */
  burns?: true;
  pose?: Pose;
  /** Bays that only this shape has, and the pages of the ships that lie in them. */
  bays?: Bay[];
  docked?: Record<string, string>;
};

export const looks: Partial<Record<BlackShipHull, readonly Look[]>> = {
  'tbs-raptor': [
    {
      label: 'House Cayston’s paint',
      text: 'The same fighter in the worn plates of House Cayston, with one light in four out.',
      load: async () => {
        const [{ geometry }, { cayston }] = await Promise.all([import('./raptor'), import('./navy-kit')]);
        return geometry(cayston);
      },
    },
    {
      label: 'Cockpit pod',
      text: 'The cockpit is a pod of its own. It is thrown clear of a lost fighter and keeps the pilot alive. Three meters long, in a shape of our own.',
      load: async () => (await import('./raptor')).pod(),
      bare: true,
      pose: [0, 0, 0, 0.75, 1.1, 620],
    },
    {
      label: 'Keno Mk2',
      text: 'An ancestor of the Raptor, as a model for a shelf, 20 cm long. Somebody cut the letters LT into the wood under one wing. The design is ours.',
      load: async () => (await import('./keno')).geometry(),
      bare: true,
      pose: [0, 0, -20, 0.8, 1.15, 760],
    },
  ],
  'tbs-patrol-gunship': [
    {
      label: 'House Cayston’s paint',
      text: 'One of the few that House Cayston flies, out of date and due for repair.',
      load: async () => {
        const { geometry, old } = await import('./patrol-gunship');
        return trimMesh('tbs-patrol-gunship', geometry(old));
      },
    },
  ],
  'tbs-drazzan-pod': [
    {
      label: 'Through the wall',
      text: 'Foam has closed the hole round her, and the six petals of the bud are open. This is where twenty raiders come out.',
      load: async () => trimMesh('tbs-drazzan-pod', (await import('./drazzan-pod')).geometry(true)),
      dark: true,
      pose: [80, 0, 0, 0.55, 1.15, 640],
    },
  ],
  'tbs-needle': [
    {
      label: 'On the ground',
      text: 'She lands like a bird, on two legs with three toes ahead and one behind.',
      load: async () => trimMesh('tbs-needle', (await import('./needle')).geometry(true)),
      dark: true,
      pose: [0, 0, -10, 0.72, 1.32, 620],
    },
  ],
  'tbs-pirate-heavy-freighter': [
    {
      label: 'In honest hands',
      text: 'The same type in the paint of a trade guild, whole and without a gun. Houses and the Navy fly it too.',
      load: async () =>
        trimMesh('tbs-pirate-heavy-freighter', (await import('./pirate-heavy-freighter')).geometry(true)),
      bare: true,
    },
  ],
  'tbs-pirate-fighter': [
    {
      label: 'A gang of ten',
      text: 'Ten fighters of one gang. No two are alike, because each was built from what somebody had at hand.',
      load: async () => (await import('./pirate-gang')).geometry(),
      bare: true,
      pose: [-860, 0, 20, 0.6, 0.95, 4500],
    },
  ],
  'tbs-waste-container': [
    {
      label: 'On fire',
      text: 'What a garbage hauler can do to a warship. Methane streams from the relief valve, a spark meets it, and the whole load burns.',
      load: async () => trimMesh('tbs-waste-container', (await import('./waste-container')).geometry()),
      burns: true,
      pose: [0, 0, 40, 0.8, 1.05, 1500],
    },
  ],
};
