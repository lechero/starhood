import type { BufferGeometry } from 'three';
import { HullBuilder } from '../aurora/mesh';
import { sculpt, type Sculpture } from './sculpt';
import type { Vec3 } from '../../lib/astro/kepler';

// One file in ./figures is one living species, exported as `figure`. It loads
// when the page of that species opens.
export type Figure = Sculpture & {
  // The head on a finer grid of its own, so that a face can have eyelids. It
  // overlaps the neck of the body, under a collar, a mane or the same skin.
  head?: Sculpture;
  // Height in metres, standing. The height chart uses the same number.
  height: number;
  // Things too thin for clay, in metres: whiskers, antennas, claws, straps.
  // Use `strand` from ./parts, which takes plain points.
  extras?: (b: HullBuilder) => void;
  // Middle of the face, and how far off the camera stands for the portrait.
  face: { at: Vec3; distance: number };
};

// The clay, body and head, and then the thin things on it if there are any.
export function figureMeshes(figure: Figure) {
  const clay = [figure, ...(figure.head ? [figure.head] : [])].map(sculpt);
  let extras: BufferGeometry | undefined;
  if (figure.extras) {
    const b = new HullBuilder();
    figure.extras(b);
    extras = b.geometry();
  }
  return { clay, extras };
}
