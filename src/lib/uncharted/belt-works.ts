import { freePods, goodsNames, marketPrice, ownCost, ownPods, prices, stow, unstow, wantsHere } from './goods';
import { swingOn } from './market';
import { pay } from './money';
import { towns } from './towns';
import { cr, did, no, HOUR, type Did, type Game, type GoodsId, type TownId } from './types';
import { spoken } from './readings';

// The plants of the belt. A hold carries the same number of pods whatever is in
// them, so it pays to leave the stone behind. Ceres has the water works and the
// filter plant, Vesta the kilns and the lens shop, Psyche the cell line. They
// take ore at the berth and give back what they make of it, for a fee a pod.

export interface Recipe {
  id: string;
  /** The plant that does it, and the port it stands by. */
  plant: string;
  town: TownId;
  from: GoodsId;
  take: number;
  to: GoodsId;
  give: number;
  /** Credits for every pod that goes in. */
  fee: number;
  word: string;
}
export const recipes: Recipe[] = [
  { id: 'ice-works', plant: 'Ahuna Iceworks', town: 'occator', from: 'ice', take: 3, to: 'propellant', give: 2, fee: 12, word: 'Split with sunlight, cooled with the night side.' },
  { id: 'hydrate-works', plant: 'Ahuna Iceworks', town: 'occator', from: 'hydrate', take: 3, to: 'propellant', give: 2, fee: 15, word: 'Baked until the water lets go of the stone.' },
  { id: 'filter-plant', plant: 'Hamak Filter Plant', town: 'occator', from: 'tar', take: 3, to: 'filters', give: 2, fee: 22, word: 'Tar is cooked down to carbon with holes in it. The holes are what you pay for.' },
  { id: 'cell-plant', plant: 'Piazzi Cell Plant', town: 'occator', from: 'cobalt', take: 1, to: 'cells', give: 2, fee: 40, word: 'One pod of cobalt goes a long way in a battery.' },
  { id: 'kilns', plant: 'Marcia Kilns', town: 'rheasilvia', from: 'basalt', take: 3, to: 'ceramics', give: 2, fee: 14, word: 'Melted, spun and fired into tiles that have seen worse than re-entry.' },
  { id: 'lens-shop', plant: 'Aelia Lens Shop', town: 'rheasilvia', from: 'pallasite', take: 1, to: 'optics', give: 5, fee: 90, word: 'The green crystal is cut out of the metal and ground for telescopes.' },
  { id: 'cell-line', plant: 'Psyche Cell Line', town: 'psyche-deep', from: 'cobalt', take: 1, to: 'cells', give: 2, fee: 35, word: 'The night shift does cobalt, because it is blue.' },
];
export const recipesAt = (town: TownId | undefined) => recipes.filter((r) => r.town === town);

/** One batch: everything she has of the ore, as far as it goes into whole lots and the hold takes what comes out. */
export function batch(game: Game, recipe: Recipe) {
  const have = ownPods(game, recipe.from);
  let lots = Math.floor(have / recipe.take);
  const grows = recipe.give - recipe.take;
  if (grows > 0) lots = Math.min(lots, Math.floor(freePods(game) / grows));
  const taken = lots * recipe.take;
  return { lots, have, taken, made: lots * recipe.give, cr: taken * recipe.fee, hours: Math.round(4 + taken * 0.4) };
}
export function refineHold(game: Game, recipe: Recipe): string | undefined {
  if (game.call?.town !== recipe.town) return recipe.plant + ' takes ore at ' + towns[recipe.town].name + '.';
  if (game.busy && game.busy.until > game.at) return game.busy.what + ' first.';
  const b = batch(game, recipe);
  if (b.have < recipe.take) return 'It takes ' + recipe.take + (recipe.take === 1 ? ' pod' : ' pods') + ' of ' + goodsNames[recipe.from].toLowerCase() + ' at least.';
  if (!b.lots) return 'The hold has no room for what comes out.';
}
export function refine(game: Game, id: string): Did {
  const recipe = recipes.find((r) => r.id === id);
  if (!recipe) return no('No such plant.');
  const hold = refineHold(game, recipe);
  if (hold) return no(hold);
  const b = batch(game, recipe);
  const cost = Math.round((ownCost(game, recipe.from) * b.taken) / b.have);
  const paid = pay(game, 'Ore', recipe.plant + ', ' + b.taken + ' pods', b.cr);
  if ('no' in paid) return paid;
  return did(
    {
      ...paid.game,
      hold: stow(unstow(paid.game.hold, recipe.from, b.taken), recipe.to, b.made, cost + b.cr),
      busy: { until: game.at + b.hours * HOUR, what: recipe.plant + ' at work' },
    },
    recipe.plant + ' makes ' + b.made + ' pods of ' + goodsNames[recipe.to].toLowerCase() + ' out of ' + b.taken + '. ' + cr(b.cr) + ', ' + spoken(b.hours * HOUR) + '.',
  );
}

/** What an ore is, in the list of resources. */
export interface Resource { goods: GoodsId; is: string; where: string }
export const resources: Resource[] = [
  { goods: 'ice', is: 'Frozen water. Drink it, breathe it or burn it.', where: 'Ceres, Pallas, and dark rock that never got warm' },
  { goods: 'hydrate', is: 'Clay with water locked in the crystal.', where: 'Carbon rock, everywhere outside 2.7 AU' },
  { goods: 'iron-nickel', is: 'Metal as it came out of a melted world.', where: 'Psyche, metal rock, and one stony rock in three' },
  { goods: 'basalt', is: 'Old lava. Heavy, common and good for building.', where: 'Vesta and the pieces knocked off her' },
  { goods: 'pgm', is: 'Platinum, palladium and iridium, a few grams in a tonne of metal.', where: 'One metal rock in six on the long belt' },
  { goods: 'ammonia', is: 'Bright salts that farms turn into beans.', where: 'Carbon and dark rock, from a quarter of the way round' },
  { goods: 'tar', is: 'The black stuff comets are painted with. Plastics start here.', where: 'Dark rock' },
  { goods: 'cobalt', is: 'Blue-grey metal that batteries and turbine blades cannot do without.', where: 'Metal and mantle rock' },
  { goods: 'pallasite', is: 'Green olivine crystal set in bright metal, from the edge of a dead world’s core.', where: 'Mantle rock. The best is opposite Ceres' },
  { goods: 'deuterium', is: 'Ice with heavy hydrogen in it, from before the Sun. Reactors run on it.', where: 'Dark rock past 150 degrees, and on the far side' },
  { goods: 'nitrogen', is: 'Frozen air, or four fifths of it. Every dome loses some, and nobody near the Sun has any to spare.', where: 'Frost rock past Neptune' },
  { goods: 'tholin', is: 'Red tar that starlight makes of ice in four billion years. Chemists cannot make it faster.', where: 'Red rock past Neptune, and old comets' },
  { goods: 'comet-ice', is: 'Ice from the Oort cloud that the Sun has never touched. Some study it and some put it in a drink.', where: 'Comets, if one can be stopped' },
  { goods: 'ilmenite', is: 'Black sand of iron, titanium and oxygen. Heat it, and it gives two of them back.', where: 'The seas of our Moon' },
  { goods: 'sulfur', is: 'Yellow, soft, and it melts on a stove. With gravel in it, it is concrete that needs no water.', where: 'Io, where the volcanoes snow it' },
  { goods: 'methane', is: 'The sea of Titan. It burns well, for whoever brings the oxygen.', where: 'Titan, by the hose' },
];
/** The ports that pay most for a good, the best first: on a quiet day, or on the day of the game. */
export const buyersOf = (goods: GoodsId, game?: Game) =>
  (Object.keys(prices) as TownId[]).filter((town) => wantsHere(town, goods)).map((town) => ({ town, name: towns[town].name, price: Math.round(game ? marketPrice(game, town, goods)! : prices[town][goods]![0]), by: game ? swingOn(game, town, goods) : 1 }))
    .sort((a, b) => b.price - a.price);
/** What the plants make of an ore. */
export const madeOf = (goods: GoodsId) => recipes.filter((r) => r.from === goods);
