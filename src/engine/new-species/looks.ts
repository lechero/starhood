import type { Look } from '../black-ship/looks';
import type { NewSpeciesHull } from '../new-species-fleet';
import { frigateThrough, lacedaemon, leviathan, nidhogg, omniCarrier, thanatos } from './docks';

// A carrier has ships of her own in her docks and keeps the other doors shut.
// These looks open every door and send her own ships out, so there is room for
// a guest. Each has its own shape and its own bays.

const folded = {
  label: 'Bulkhead folded',
  text: 'The bulkhead between her two shuttle bays folds away. One hall then runs through the ship, long enough for a drop shuttle.',
  bays: frigateThrough,
};
export const looks: Partial<Record<NewSpeciesHull, readonly Look[]>> = {
  'tns-valor': [{ ...folded, load: async () => (await import('./valor')).geometry(true) }],
  'tns-armstrong': [{ ...folded, load: async () => (await import('./armstrong')).geometry(true) }],
  'tns-thanatos': [
    {
      label: 'Docks open',
      text: 'All ten docks are open and her fighters are out. Three frigates of the class of Valor are home.',
      bays: thanatos,
      docked: { 'port-dock-2': 'tns-valor', 'port-dock-4': 'tns-valor', 'starboard-dock-3': 'tns-valor' },
      load: async () => (await import('./thanatos')).geometry(true),
    },
  ],
  'tns-leviathan': [
    {
      label: 'Docks open',
      text: 'All thirty docks are open and her fighters are out. Three destroyers of the class of Liberty are home on this side.',
      bays: leviathan,
      docked: {
        'starboard-upper-dock-4': 'tns-liberty',
        'starboard-middle-dock-2': 'tns-liberty',
        'starboard-lower-dock-5': 'tns-liberty',
      },
      load: async () => (await import('./leviathan')).geometry(true),
    },
  ],
  'tns-lacedaemon': [
    {
      label: 'State dock empty',
      text: 'The dock for visitors lies in her port side alone. A frigate comes in sideways, her bow ahead.',
      bays: lacedaemon,
      load: async () => (await import('./lacedaemon')).geometry(true),
    },
  ],
  'tns-nidhogg': [
    {
      label: 'Dock empty',
      text: 'The only door in her armor, on the port side. Behind it is room for one frigate that brings people and stores.',
      bays: nidhogg,
      load: async () => (await import('./nidhogg')).geometry(3, true),
    },
  ],
  'tns-omni-carrier': [
    {
      label: 'Cells empty',
      text: 'All her frigates are out. The ram of each one is the door of her cell, so now one sees into the 24 cells.',
      bays: omniCarrier,
      load: async () => (await import('./omni-carrier')).geometry(true),
    },
  ],
};
