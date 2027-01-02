import type { Engine } from './engines';
import type { EngineId, GoodsId } from './types';

// An engine can be worked up where it hangs: two steps or three, each a job
// for a yard and each made of what our own plants turn out. A step sharpens
// what the engine is good at and never makes it a different one: the quick one
// stays slower than the next one up, and the cold one still drinks. A figure
// here is what the engine is after the step, so a card reads it off as it is.

export interface Mark {
  /** What is done to it, in three words or so. */
  name: string;
  /** What the yard master says of it. */
  word: string;
  /** What changes on the bells. */
  seen: string;
  /** Her figures after it, where they change. `kg` is the fuel to a pod of what it is fed. */
  to: Partial<Pick<Engine, 'gives' | 'pace' | 'g' | 'heat' | 'wear'>> & { kg?: number };
  /** Kilograms it adds to her. */
  mass: number;
  price: number;
  hours: number;
  /** The yard it takes. */
  yard: 2 | 3;
  goods: Partial<Record<GoodsId, number>>;
}

export const marks: Partial<Record<EngineId, readonly Mark[]>> = {
  twins: [
    {
      name: 'New throats', to: { gives: 1.05, wear: 0.9 }, mass: 40, price: 3_000, hours: 18, yard: 2, goods: { alloy: 4 },
      word: 'We cut the old throats out and press in hard ones. The builder would have, if anybody had paid.',
      seen: 'a blue steel collar on each bell',
    },
    {
      name: 'Matched pair', to: { gives: 1.08, pace: 1.05, wear: 0.8 }, mass: 80, price: 5_500, hours: 24, yard: 2, goods: { alloy: 6, drones: 2 },
      word: 'They never pulled quite alike. Two drones and a week of swearing, and now they do.',
      seen: 'ribs down both bells, and a second collar',
    },
  ],
  lantern: [
    {
      name: 'Hard nozzles', to: { gives: 1.42, wear: 0.45 }, mass: 60, price: 5_000, hours: 24, yard: 2, goods: { alloy: 6 },
      word: 'Fourteen nozzles in our own alloy. It will sip where it used to drink.',
      seen: 'a blue steel collar round each seven',
    },
    {
      name: 'Foil skirts', to: { gives: 1.5, wear: 0.4 }, mass: 90, price: 9_000, hours: 30, yard: 2, goods: { alloy: 8, sheet: 6 },
      word: 'Solar sheet, folded gold side in. The heat goes back where it came from.',
      seen: 'gold foil petals round each seven',
    },
    {
      name: 'Long chambers', to: { gives: 1.6, wear: 0.35 }, mass: 160, price: 15_000, hours: 48, yard: 3, goods: { alloy: 10, drones: 4 },
      word: 'The drones work inside, where a hand does not fit. Nobody has wrung more out of a tonne on ordinary fuel.',
      seen: 'a lit ring at the root of each seven',
    },
  ],
  hotfoot: [
    {
      name: 'Hard throats', to: { pace: 1.4, wear: 1.9 }, mass: 50, price: 6_000, hours: 24, yard: 2, goods: { alloy: 6 },
      word: 'It wanted to run hotter than the metal allowed. Now the metal allows it.',
      seen: 'a blue steel collar on each bell',
    },
    {
      name: 'Bored coolers', to: { pace: 1.44, wear: 1.8 }, mass: 70, price: 10_000, hours: 30, yard: 2, goods: { alloy: 6, bits: 4 },
      word: 'Six hundred holes, each the width of a hair. That is what your drill heads are for, Captain.',
      seen: 'fins between the cooling hoops',
    },
    {
      name: 'Full bore', to: { pace: 1.48, g: 1, wear: 1.8 }, mass: 110, price: 17_000, hours: 48, yard: 3, goods: { alloy: 10, bits: 6 },
      word: 'This is all there is in it. The next thing that is quicker eats heavy ice.',
      seen: 'a gold band at the lip of each bell',
    },
  ],
  hush: [
    {
      name: 'Foil lining', to: { heat: 0.28, wear: 1.2 }, mass: 60, price: 7_000, hours: 24, yard: 2, goods: { sheet: 8 },
      word: 'Eight pods of solar sheet inside a box. From abeam she looks like somebody left a lamp on.',
      seen: 'gold foil round the mouth of each shroud',
    },
    {
      name: 'Second shroud', to: { heat: 0.23, wear: 1.1 }, mass: 180, price: 11_000, hours: 36, yard: 3, goods: { sheet: 8, alloy: 4 },
      word: 'A box round the box. It is heavier, and it is not a clever idea. It works.',
      seen: 'a second plate on each side of the shrouds',
    },
    {
      name: 'Cold return', to: { heat: 0.18, wear: 1 }, mass: 140, price: 18_000, hours: 48, yard: 3, goods: { sheet: 10, drones: 4 },
      word: 'The plume goes out as cold as we can make it. I have lost a ship on my own slip with one of these.',
      seen: 'two more coolant pipes over each shroud',
    },
  ],
  torch: [
    {
      name: 'Hard cage', to: { gives: 1.85, pace: 1.55, kg: 18_000 }, mass: 160, price: 22_000, hours: 72, yard: 3, goods: { alloy: 12, drones: 6 },
      word: 'The old cage bends a little when it is lit. I did not want to mention it before.',
      seen: 'a blue steel hoop round the great bell',
    },
    {
      name: 'Second feed', to: { gives: 1.95, pace: 1.6, kg: 20_000 }, mass: 200, price: 34_000, hours: 96, yard: 3, goods: { alloy: 14, bits: 6, drones: 6 },
      word: 'Two pumps for the heavy ice in place of one. It burns better, and a pod lasts longer. Do not ask me for a third.',
      seen: 'a gold band at the lip, and six pods on the cage',
    },
  ],
};

/** How often an engine can be worked up. */
export const stepsOf = (id: EngineId) => marks[id]?.length ?? 0;
/** An engine after so many steps: its own figures, with those of the last step in their place. */
export function worked(engine: Engine, steps: number): Engine {
  const done = marks[engine.id]?.slice(0, steps) ?? [];
  if (!done.length) return engine;
  const { kg, ...to } = done.at(-1)!.to;
  return {
    ...engine, ...to,
    mass: engine.mass + done.reduce((sum, mark) => sum + mark.mass, 0),
    ...(engine.feed && kg ? { feed: { ...engine.feed, kg } } : {}),
  };
}
