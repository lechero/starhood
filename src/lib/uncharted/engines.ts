import { engineIds, type EngineId, type EngineShed, type Game, type GoodsId } from './types';

// What stands on Windfall's drive mounts. Each engine is better at one thing
// and worse at another, and none of it is a figure for show: `gives` and
// `pace` go into the mass the planner flies her on, `g` into her rating,
// `heat` into what a raider sees, `wear` into the rounds. The pair she was
// built with is 1 in everything, so a ship that never changed flies as before.

/** What an engine does while it burns. */
export interface Burner {
  /** Speed out of a tonne, beside the pair she was built with: fuel, and with a full tank days. */
  gives: number;
  /** How fast she cruises when the planner sets the times. */
  pace: number;
  /** What a raider sees of it. */
  heat: number;
}
/** What a yard asks beside money: a name in the register, goods aboard, or a slip of our own. */
export interface Needs {
  /** The place of the rank in `ranks` of `company.ts`. */
  rank?: number;
  goods?: Partial<Record<GoodsId, number>>;
  slip?: boolean;
}
export interface Engine extends Burner {
  id: EngineId;
  name: string;
  /** What it is for, in three words or fewer. */
  kind: string;
  /** Added to the g rating of her bells. */
  g: number;
  /** Points of wear for a tonne, beside the pair she was built with. */
  wear: number;
  /** Kilograms beside the pair she was built with. */
  mass: number;
  price: number;
  hours: number;
  /** The yard it takes. */
  yard: 2 | 3;
  needs?: Needs;
  /** Good at, and bad at. */
  good: string;
  bad: string;
  /** What the yard master says of it. */
  word: string;
  /** What changes on the hull. */
  seen: string;
  /** Burns heavy ice: kilograms of fuel to a pod, and how it runs without. */
  ice?: { kg: number; plain: Burner };
}

export const engines: Record<EngineId, Engine> = {
  twins: {
    id: 'twins', name: 'Builder’s pair', kind: 'As built', gives: 1, pace: 1, g: 0, heat: 1, wear: 1, mass: 0, price: 0, hours: 24, yard: 2,
    good: 'No surprises', bad: 'No surprises',
    word: 'What the builder put in. It does everything, and nobody has ever written a song about it.',
    seen: 'two plain bells',
  },
  lantern: {
    id: 'lantern', name: 'Lantern', kind: 'Long burn', gives: 1.34, pace: 0.92, g: -0.5, heat: 0.7, wear: 0.5, mass: 350, price: 12_000, hours: 36, yard: 2,
    good: 'A third less fuel, half the wear', bad: 'Slower, half a g less',
    word: 'It sips. Ore haulers swear by it, and they have the time to.',
    seen: 'a cluster of seven slim bells on each mount, and a long pale plume',
  },
  hotfoot: {
    id: 'hotfoot', name: 'Hotfoot', kind: 'Sprint', gives: 1.08, pace: 1.35, g: 0.5, heat: 1.7, wear: 2, mass: 200, price: 16_000, hours: 36, yard: 2,
    good: 'A quarter fewer days, half a g more', bad: 'More fuel, twice the wear, seen from afar',
    word: 'A courier’s engine. You will be early, and everybody will have watched you come.',
    seen: 'two wide bells with cooling hoops, and a short orange plume',
  },
  hush: {
    id: 'hush', name: 'Hush', kind: 'Cold', gives: 0.94, pace: 1, g: 0, heat: 0.34, wear: 1.2, mass: 600, price: 20_000, hours: 48, yard: 3,
    good: 'Raiders do not see it burn at 1 g', bad: 'More fuel, and it is heavy',
    word: 'It cools its own plume behind a shroud. The Navy asks who buys these. I say: people who like quiet.',
    seen: 'square shrouds round both bells, and a dim blue plume',
  },
  torch: {
    id: 'torch', name: 'Torch', kind: 'Heavy ice', gives: 1.75, pace: 1.5, g: 0.5, heat: 2.2, wear: 1.5, mass: 1_400, price: 68_000, hours: 120, yard: 3,
    needs: { rank: 2, goods: { deuterium: 1 } },
    ice: { kg: 16_000, plain: { gives: 0.95, pace: 1, heat: 1.2 } },
    good: 'The quickest there is, on less fuel', bad: 'Eats heavy ice, and the whole lane sees it',
    word: 'There are nine of these. Feed it heavy ice and hold on to something. Without, it is an expensive stove.',
    seen: 'one great bell on a cage across both mounts, and a white plume twice her length',
  },
};
export const engineList = engineIds.map((id) => engines[id]);

type WithEngines = Pick<Game, 'engines'>;
export const shedOf = (game: WithEngines): EngineShed => game.engines ?? { fitted: 'twins', owned: ['twins'] };
export const engineIn = (game: WithEngines): Engine => engines[shedOf(game).fitted];
export const ownsEngine = (game: WithEngines, id: EngineId) => shedOf(game).owned.includes(id);

/** Whether the torch has heavy ice to burn, and may. Any other engine is always lit. */
export function lit(game: WithEngines & { hold?: Game['hold'] }) {
  const { ice } = engineIn(game), shed = shedOf(game);
  return !ice || (!shed.plain && (!!shed.burnt || !!game.hold?.some((lot) => lot.goods === 'deuterium' && !lot.job)));
}
/** What her engine does as it stands: fed, or plain. */
export const burnerOf = (game: WithEngines & { hold?: Game['hold'] }): Burner => {
  const engine = engineIn(game);
  return lit(game) ? engine : engine.ice!.plain;
};
