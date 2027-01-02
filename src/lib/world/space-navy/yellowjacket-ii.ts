import type { SpaceNavySheet } from './types';

export const yellowjacketII: SpaceNavySheet = {
  id: 'yellowjacket-ii',
  class: 'Yellowjacket Block II',
  number: '311',
  role: 'Strike fighter',
  metres: 32,
  crew: 2,
  carries: 'Eight missiles',
  armament: 'Two cannons and eight missiles',
  before: 'yellowjacket',
  room: { beam: 26, up: 8, down: 6 },
  ready: false,
};
