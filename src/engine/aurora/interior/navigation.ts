import { decks, stations } from './layout';

export type InteriorFocus =
  | { level: 'stack' }
  | { level: 'deck'; deck: number }
  | { level: 'room'; deck: number; room: number }
  | { level: 'bridge' }
  | { level: 'station'; station: number };

type Entry = { name: string; code: string; target: InteriorFocus };
export const bridgeIndex = decks[0].rooms.findIndex((r) => r.fitting === 'bridge');
const deckIndex: Entry[] = decks.map((d, i) => ({ name: d.name, code: d.id, target: { level: 'deck', deck: i } }));
const roomIndex = decks.map((d, deck) =>
  d.rooms.map((r, room): Entry => ({
    name: r.name,
    code: String(room + 1).padStart(2, '0'),
    target: r.fitting === 'bridge' ? { level: 'bridge' } : { level: 'room', deck, room },
  })),
);
const consoleIndex: Entry[] = stations.map((st, i) => ({
  name: st.name,
  code: st.code,
  target: { level: 'station', station: i },
}));

export function choices(f: InteriorFocus) {
  if (f.level === 'stack') return deckIndex;
  if (f.level === 'deck' || f.level === 'room') return roomIndex[f.deck];
  return consoleIndex;
}

export function parentOf(f: InteriorFocus): InteriorFocus | undefined {
  switch (f.level) {
    case 'stack':
      return;
    case 'deck':
      return { level: 'stack' };
    case 'room':
      return deckIndex[f.deck].target;
    case 'bridge':
      return deckIndex[0].target;
    case 'station':
      return { level: 'bridge' };
  }
}

// With no pointer target, follow the command path or enter the largest
// compartment on a lower deck. The directory uses the very same targets.
export function closer(f: InteriorFocus, index?: number): InteriorFocus | undefined {
  if (f.level === 'room' || f.level === 'station') return;
  if (index === undefined && f.level === 'deck') {
    index =
      f.deck === 0
        ? bridgeIndex
        : decks[f.deck].rooms.reduce((best, r, i, rooms) => (r.w * r.h > rooms[best].w * rooms[best].h ? i : best), 0);
  }
  return choices(f)[index ?? 0]?.target;
}
