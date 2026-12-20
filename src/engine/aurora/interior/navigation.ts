import { decks, stations, engineSpaces } from './layout';

export type InteriorFocus =
  | { level: 'stack' }
  | { level: 'deck'; deck: number }
  | { level: 'room'; deck: number; room: number }
  | { level: 'bridge' }
  | { level: 'station'; station: number };

type Entry = { name: string; code: string; target: InteriorFocus };
export const bridgeIndex = decks[0].rooms.findIndex((r) => r.fitting === 'bridge');
export function findRoom(name: string): Extract<InteriorFocus, { level: 'room' }> {
  for (const [deck, d] of decks.entries()) {
    const room = d.rooms.findIndex((r) => r.name === name);
    if (room >= 0) return { level: 'room', deck, room };
  }
  throw Error('Unknown compartment ' + name);
}
export const engineering = findRoom('Main engineering');
export const flightGallery = { level: 'deck', deck: 1 } as const;
export const landmarks: { name: string; x: number; y: number; z: number; color: number; target: InteriorFocus }[] = [
  { name: 'Bridge', x: 71, y: 0, z: 13, color: 0x8bf6ff, target: { level: 'bridge' } },
  { name: 'Engineering', x: -74, y: 0, z: 15, color: 0x7edaff, target: engineering },
  { name: 'Flight bays', x: 54, y: -15, z: 8, color: 0xffbf6c, target: flightGallery },
  { name: 'Shuttle hangar', x: 39, y: 0, z: 8, color: 0xffca83, target: findRoom('Main hangar') },
  { name: 'Main drives', x: -106, y: -13, z: 4, color: 0x96edff, target: findRoom('Drive 4') },
  { name: 'Gunnery', x: 5, y: -14, z: 10, color: 0xffa692, target: findRoom('Gunnery control') },
];
export function engineeringSpace(f: InteriorFocus) {
  return f.level === 'room' ? engineSpaces.find((s) => s.deck === f.deck && s.index === f.room) : undefined;
}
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
    if (f.deck === engineering.deck) return engineering;
    if (f.deck === 1) return findRoom('Main hangar');
    index =
      f.deck === 0
        ? bridgeIndex
        : decks[f.deck].rooms.reduce((best, r, i, rooms) => (r.w * r.h > rooms[best].w * rooms[best].h ? i : best), 0);
  }
  return choices(f)[index ?? 0]?.target;
}
