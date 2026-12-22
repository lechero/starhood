import { Group } from 'three';
import { Parts, sides, dark, white, gold, cyan, blue, silver } from '../outposts/parts';
import { capacity } from '../../lib/flight/ship-freight';
import { petrelMetres } from './airframes';

export const podX = (i: number) => -14 + 6.18 * i;
export const rackHeight = petrelMetres * 1.74 + 2.35;

export function podRack() {
  const rack = new Parts();
  for (const s of [-1, 1]) {
    rack.box(-4.73, s * 4.2, rackHeight - 3.04, 25.82, 1.71, 1.27, dark);
    rack.box(-4.73, s * 4.2, rackHeight - 2.43, 25.82, 1.24, 0.13, white);
  }
  for (let i = 0; i < capacity; i++) rack.box(podX(i), 0, rackHeight - 3.15, 5.75, 10, 1.6, blue);
  const rails = rack.build('Pod rails');
  const pods = Array.from({ length: capacity }, () => {
    const p = new Parts();
    p.box(0, 0, 0, 5.5, 10, 4.52, gold);
    for (const s of sides) {
      p.box(0, s * 4.6, 0, 5.72, 0.88, 4.69, dark);
      p.box(0, s * 5.12, 0.13, 4.61, 0.3, 3.81, silver);
      p.box(0, s * 5.3, 0.51, 2.78, 0.14, 0.51, cyan, 0, true);
      for (let j = -2; j <= 2; j++) p.box(s * 2.76, j * 1.53, 0, 0.19, 0.28, 4.32, blue);
    }
    p.box(0, 0, 2.29, 4.68, 6.95, 0.22, white);
    p.box(0, 0, 2.41, 1.24, 5.41, 0.2, blue);
    return p.build('Freight pod');
  });

  return { rails, pods };
}

// The exterior model uses keel units, the berth and rig use metres.
export function deckFreight() {
  const { rails, pods } = podRack();
  const root = new Group();
  root.add(rails, ...pods);
  root.scale.setScalar(1 / petrelMetres);
  pods.forEach((g, i) => g.position.set(podX(i), 0, rackHeight));
  return {
    root,
    show(count: number) {
      root.visible = count > 0;
      pods.forEach((g, i) => (g.visible = i < count));
    },
  };
}
