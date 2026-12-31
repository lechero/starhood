// node --import tsx scripts/uncharted-stations.ts > stations.json
// Export the same deck plans and shared layers that /uncharted uses.
import { conversation, moduleArt, representative, stations } from '../src/lib/uncharted/stations';
import { roomPicture } from '../src/lib/uncharted/pictures';
import { callers } from '../src/lib/uncharted/captains';

const plans = stations.map((station) => ({
  ...station,
  floors: station.floors.map((floor) => ({
    ...floor,
    rooms: floor.rooms.map((bay) => {
      const tile = { bay, file: moduleArt(station, bay) };
      // The lounge has no keeper: whoever is in port sits there.
      if (bay === 'airlock' || bay === 'lounge') return tile;
      const contact = conversation(station, bay)!;
      const reply = conversation(station, bay, true)!;
      return {
        ...tile,
        contact: {
          ...contact,
          background: contact.background ?? roomPicture(station.town, bay === 'office' ? representative(station.owner) : bay)!.file,
          reply: reply.portrait !== contact.portrait ? reply.portrait : undefined,
        },
      };
    }),
  })),
}));

console.log(JSON.stringify({
  module: { size: [480, 300], connectors: [[0, 150], [480, 150]], footprint: [1, 1] },
  plans,
  ships: callers.map(({ ship, to, room, name, portrait, background }) => ({
    to, ship: ship.name, kind: ship.kind, orbit: ship.id, captain: name, room, portrait, background,
  })),
}, null, 2));
