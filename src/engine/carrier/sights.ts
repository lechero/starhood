import { muzzle } from './ship';

// The places on the outside that are worth a closer look: where the marker
// sits, which way it faces, and where to stand. Plain data, in meters.
export type SightId = 'mouth' | 'tubes' | 'lane' | 'tower' | 'drives';
export type Sight = {
  id: SightId;
  name: string;
  text: string;
  at: [number, number, number];
  out: [number, number, number];
  /** Bearing and height of the camera, and how far off. */
  view: [azimuth: number, polar: number, distance: number];
};
const [tx, ty, tz] = muzzle(6);
export const sights: readonly Sight[] = [
  {
    id: 'mouth',
    name: 'Mouth',
    text: 'The catapult throws the larger craft out of here. The gallery lies behind it, lit from end to end.',
    at: [946, 0, -10],
    out: [1, 0, 0],
    view: [1.33, 1.45, 235],
  },
  {
    id: 'tubes',
    name: 'Thirty tubes',
    text: 'One fighter to a tube, and three more in line behind her. All thirty can fire inside a second.',
    at: [tx, ty, tz],
    out: [0.8, 0.5, 0.35],
    view: [2.1, 1.32, 300],
  },
  {
    id: 'lane',
    name: 'Recovery lane',
    text: 'Open from her stern to her bow. Whoever misses the deck flies on and out, and tries again.',
    at: [-640, 0, 24],
    out: [0, 0, 1],
    view: [-1.62, 1.28, 430],
  },
  {
    id: 'tower',
    name: 'Flight control',
    text: 'One tower over the starboard wall. The glass room under the bridge looks straight down on the lane.',
    at: [-10, -82, 118],
    out: [0.3, 0.2, 1],
    view: [2.35, 1.2, 260],
  },
  {
    id: 'drives',
    name: 'Drives and tail',
    text: 'Three drives a side, outboard of the lane, so nobody lands through her exhaust. The fan under the stern sheds her heat.',
    at: [-912, -212, 11],
    out: [-1, 0, 0.1],
    view: [-0.95, 1.3, 620],
  },
];
