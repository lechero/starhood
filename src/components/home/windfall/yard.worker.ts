import { buffersOf } from '../plain-shape';
import { buildWindfall, shapesOf } from './build';

self.onmessage = () => {
  const ship = buildWindfall();
  self.postMessage(ship, { transfer: buffersOf(shapesOf(ship)) as ArrayBuffer[] });
};
