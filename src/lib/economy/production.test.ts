import { describe, expect, it } from 'vitest';
import { Exchange } from './dispatch';
import { SECONDS_PER_DAY as DAY } from '../astro/constants';

describe('station production', () => {
  it('only makes lunar propellant when water is physically on the shelves and fuel has room', () => {
    const world = new Exchange(2461200.5, 0);
    for (const bins of world.markets) for (const bin of bins) bin.stock = 0;
    const [fuel, water] = world.markets[1];
    water.inbound = 6;
    world.step(); // opening auction
    expect(world.step().time).toBe(DAY / 4);
    expect(fuel.stock).toBe(0);
    expect(water.inbound).toBe(6);
    water.stock = 6;
    water.inbound = 0;
    world.step();
    expect(fuel.stock).toBe(1.5);
    expect(water.stock).toBe(4.5);
    fuel.stock = 2 * fuel.target;
    world.step();
    expect(water.stock).toBe(4.5);
  });
});
