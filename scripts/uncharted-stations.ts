// node --import tsx scripts/uncharted-stations.ts > stations.json
// Export the same deck plans and shared layers that /uncharted uses.
import { conversation, moduleArt, stations } from '../src/lib/uncharted/stations';

const plans = stations.map((station) => ({
  ...station,
  floors: station.floors.map((floor) => ({
    ...floor,
    rooms: floor.rooms.map((bay) => ({
      bay, file: moduleArt(station.world, bay),
      contact: bay === 'airlock' ? undefined : conversation(station, bay),
    })),
  })),
}));

console.log(JSON.stringify({
  module: { size: [480, 300], connectors: [[0, 150], [480, 150]], footprint: [1, 1] },
  plans,
}, null, 2));
