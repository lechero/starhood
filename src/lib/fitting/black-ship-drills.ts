import type { Component } from './components';
import type { PartDrill } from './drills';

// Drills for two weapons of The Black Ship: a beam that everybody sees charge,
// and the Hawk. What happens on the range is in engine/fitting/black-ship-drills.ts.

/** A gun that everybody sees charge. */
export const charges = ({ effect }: Component) => effect.kind === 'gun' && !!effect.charge;
export const firesHawks = ({ effect }: Component) => effect.kind === 'launcher' && effect.rounds[0] === 'missile-hawk';

export const blackDrills: readonly PartDrill[] = [
  { id: 'beam', name: 'Pulse beam, at two cruisers', needs: charges },
  { id: 'shared', name: 'Hawks, one target each', needs: firesHawks },
  { id: 'course', name: 'Hawks, on a set course', needs: firesHawks },
  { id: 'sleeper', name: 'Hawks that sleep and wake', needs: firesHawks },
];
