import { partById } from '../../lib/fitting/components';
import { layout } from '../../lib/fitting/hardpoints';
import { blackShip, type BlackShipHull } from '../black-ship-fleet';
import { hulls } from './hulls';

// The story counts its fighters, so they have to fit into the ships that carry
// them. Every size here comes from the fleet table and from the parts.

/** How the Principality counts its fighters. The first two are in the book, the others on the wiki. */
export const wings = { squadron: 5, wedge: 20, wing: 80, talon: 240 } as const;

/** Metres to walk round a parked craft, metres to spare in a door, and metres of deck over a hangar. */
const ROUND = 1,
  SPARE = 2,
  DECK = 10;

/** Floor in square metres, and the least door in metres, for some craft of one type. */
export function hangarNeed(craft: BlackShipHull, count: number) {
  const { metres, beam, height } = blackShip[craft];
  return {
    floor: count * (metres + 2 * ROUND) * (beam + 2 * ROUND),
    door: [beam + SPARE, height + SPARE] as const,
  };
}

export type Hangar = {
  /** Floors one above the other, or side by side, and what each measures along and across. */
  decks: number;
  floor: readonly [number, number];
  craft: readonly (readonly [BlackShipHull, number])[];
};
/** Who carries what. The numbers of craft are those of the book and the wiki, and the floors are ours. */
export const hangars: Partial<Record<BlackShipHull, Hangar>> = {
  'tbs-corvus': { decks: 1, floor: [110, 80], craft: [['tbs-raptor', 20]] },
  'tbs-noir-navio': { decks: 2, floor: [220, 100], craft: [['tbs-raptor', 100]] },
  'tbs-impaler': {
    decks: 4,
    floor: [350, 100],
    craft: [
      ['tbs-raptor', 160],
      ['tbs-aquilon', 16],
      ['tbs-mauler-iv', 12],
    ],
  },
  'tbs-exalted-virtue': {
    decks: 3,
    floor: [265, 100],
    craft: [
      ['tbs-raptor', 120],
      ['tbs-royal-favor', 1],
      ['tbs-compost-hauler', 1],
    ],
  },
  'tbs-regent': { decks: 4, floor: [350, 150], craft: [['tbs-raptor', 480]] },
  'tbs-drazzan-destroyer': { decks: 2, floor: [260, 110], craft: [['tbs-drazzan-fighter', 75]] },
  'tbs-drazzan-cruiser': { decks: 4, floor: [320, 180], craft: [['tbs-drazzan-fighter', 250]] },
  'tbs-longstride': { decks: 4, floor: [340, 160], craft: [['tbs-needle', 300]] },
};

/** The largest mouth she has as built, in metres wide and high. The long side of a bay runs along the hull. */
export function mouthOf(hull: BlackShipHull): readonly [number, number] | undefined {
  const spec = hulls[hull]?.spec;
  if (!spec) return;
  const rooms = Object.values(layout(spec.mounts).standard.fit).flatMap((id) => {
    const effect = partById(id)?.effect;
    return effect?.kind === 'hold' && effect.takes === 'fighters' ? [effect.room] : [];
  });
  const [long, , high] = rooms.sort((a, b) => b[0] - a[0])[0] ?? [];
  return long && high ? [long, high] : undefined;
}

/** Why the craft of a ship do not fit into her, or ''. */
export function hangarIssue(hull: BlackShipHull, { decks, floor, craft }: Hangar, mouth = mouthOf(hull)): string {
  const { metres, beam, height } = blackShip[hull];
  const needs = craft.map(([id, count]) => hangarNeed(id, count));
  const floors = needs.reduce((sum, need) => sum + need.floor, 0),
    has = decks * floor[0] * floor[1];
  if (floors > has) return `The craft need ${Math.round(floors)} m² and the decks have ${has}.`;
  if (floor[0] > metres / 2 || floor[1] > beam * 0.8) return 'The floor is larger than the hull round it.';
  const tall = Math.max(...craft.map(([id]) => blackShip[id].height));
  if (decks * (tall + SPARE + DECK) > height * 0.8) return 'The decks are higher than the hull.';
  if (!mouth) return 'She has no hangar mouth.';
  const tight = needs.find(({ door }) => door[0] > mouth[0] || door[1] > mouth[1]);
  return tight ? `A craft needs a door of ${tight.door.map((v) => v.toFixed(1)).join(' by ')} m.` : '';
}
