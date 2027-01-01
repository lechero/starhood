// The new ships of the Earth Navy, which lie at Norfolk, the Navy's harbor on the
// Ring. They are no class of the registry: nobody can buy one or fly one yet. The
// harbor, the encyclopedia and the models all read their sizes here.

export type NavyId = 'yorktown' | 'tarawa' | 'decatur' | 'barracuda' | 'yellowjacket';

export interface NavySheet {
  id: NavyId;
  /** The class, and the ship that lies at Norfolk. */
  class: string;
  ship?: string;
  /** What is painted on her. */
  number: string;
  role: string;
  metres: number;
  crew: number;
  carries: string;
  armament: string;
}

export const navy: Record<NavyId, NavySheet> = {
  yorktown: {
    id: 'yorktown',
    class: 'Yorktown',
    ship: 'EAS Yorktown',
    number: '10',
    role: 'Fleet carrier',
    metres: 960,
    crew: 3200,
    carries: '60 Yellowjackets',
    armament: 'Her fighters, and four close-in guns',
  },
  tarawa: {
    id: 'tarawa',
    class: 'Tarawa',
    ship: 'EAS Tarawa',
    number: '4',
    role: 'Assault ship',
    metres: 640,
    crew: 1100,
    carries: '1,600 marines and their landers',
    armament: 'Two missile boxes and two close-in guns',
  },
  decatur: {
    id: 'decatur',
    class: 'Decatur',
    ship: 'EAS Decatur',
    number: '73',
    role: 'Missile destroyer',
    metres: 390,
    crew: 280,
    carries: 'Two scout drones',
    armament: '96 missile cells, one deck gun and two close-in guns',
  },
  barracuda: {
    id: 'barracuda',
    class: 'Barracuda',
    ship: 'EAS Barracuda',
    number: '21',
    role: 'Attack boat',
    metres: 260,
    crew: 120,
    carries: 'Nothing that she will talk about',
    armament: 'Four torpedo tubes and 12 missile tubes',
  },
  yellowjacket: {
    id: 'yellowjacket',
    class: 'Yellowjacket',
    number: '204',
    role: 'Strike fighter',
    metres: 32,
    crew: 2,
    carries: 'Six missiles',
    armament: 'One cannon and six missiles',
  },
};
export const navyIds = Object.keys(navy) as NavyId[];
