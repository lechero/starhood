import { credit, people, workPace } from './crew';
import { book, note, pay } from './money';
import { craftKinds, type CraftKind } from './ship';
import { figure, lines, offerOf, sheet } from './upgrades';
import { cr, did, no, HOUR, type Did, type Game, type LineId, type TownId } from './types';
import { towns } from './towns';
import { answer, crewSay, say, wantedSay } from './words';
import { spoken } from './readings';

// The shipyard and the outfitter: where she is mended and improved. Work
// costs money and hours on the clock, and she cannot cast off from the slip.

/** Credits for a point of hull. Twenty points cost less than the smallest toll, at a yard and at the outfitter. A repair dock asks what the outfitter does. */
export const REPAIR_YARD = 8;
export const REPAIR_OUTFITTER = 9;
const HOURS_A_POINT = 0.5;
export const DRILL_PACK = 500;

const busyUntil = (game: Game, hours: number) => Math.max(game.busy?.until ?? 0, game.at) + hours * HOUR;

export function repairQuote(game: Game, town: TownId, points = Infinity) {
  return hullQuote(game, towns[town].yard >= 2 ? REPAIR_YARD : REPAIR_OUTFITTER, points);
}

export function hullQuote(game: Game, rate: number, points = Infinity) {
  const max = sheet(game).hullPoints;
  const worn = Math.max(0, max - game.hull);
  const mend = Math.max(0, Math.min(worn, points, Math.floor(game.purse / rate)));
  return { points: mend, worn, cost: mend * rate, rate, hours: Math.round(mend * HOURS_A_POINT * workPace(game, true) * 10) / 10, max };
}
export function repair(game: Game, town: TownId, points?: number): Did {
  if (!towns[town].places.includes('yard')) return no('Nobody at ' + towns[town].name + ' mends a hull.');
  const q = repairQuote(game, town, points);
  if (!q.worn) return no(answer(game, town, 'yard', 'sound', 'Her hull is sound: ' + game.hull + ' of ' + q.max + ' points.'));
  if (!q.points) return no(answer(game, town, 'yard', 'short', 'A point of hull costs ' + cr(q.rate) + ' here.'));
  return did(mendHull(game, towns[town].name, q), answer(game, town, 'yard', 'repaired', q.points + ' points mended for ' + cr(q.cost) + '. She is on the slip for ' + spoken(q.hours * HOUR) + '.'));
}

export function mendHull(game: Game, workshop: string, q: ReturnType<typeof hullQuote>) {
  let next = book(game, 'Repair', say.booking('repair', { points: q.points, town: workshop }), -q.cost);
  next = { ...next, hull: next.hull + q.points, busy: { until: busyUntil(game, q.hours), what: 'On the slip for repairs' } };
  next = { ...next, tally: { ...next.tally, mended: next.tally.mended + q.points } };
  return crewSay(credit(next, 'engineer', q.points), 'repair');
}

export function upgrade(game: Game, town: TownId, id: LineId): Did {
  const offer = offerOf(game, town, id);
  if (offer.hold || !offer.next) return no(answer(game, town, 'yard', offer.next ? 'bigger' : 'done', offer.hold ?? 'Fitted as far as it goes.'));
  const fitted = fitLine(game, towns[town].name, offer);
  if ('no' in fitted) return no(answer(game, town, 'yard', 'short', fitted.no));
  return did(fitted.game, answer(game, town, 'yard', 'upgraded', fitted.say));
}

/** Pay for the next tier of a line and put her on the slip for it, whoever's slip it is. */
export function fitLine(game: Game, workshop: string, offer: ReturnType<typeof offerOf>): Did {
  const id = offer.line.id;
  if (offer.hold || !offer.next) return no(offer.hold ?? 'Fitted as far as it goes.');
  const paid = pay(game, 'Refit', say.booking('refit', { part: offer.line.name, tier: offer.next, town: workshop }), offer.price!);
  if ('no' in paid) return paid;
  let next: Game = {
    ...paid.game,
    upgrades: { ...game.upgrades, [id]: offer.next },
    busy: { until: busyUntil(game, offer.hours!), what: 'On the slip: ' + offer.line.name.toLowerCase() },
    tally: { ...paid.game.tally, refits: paid.game.tally.refits + 1 },
  };
  // A stronger frame is a sounder hull from the day it is fitted.
  if (id === 'frame') next = { ...next, hull: next.hull + (offer.to! - offer.from!) };
  const pleased = game.crew.find((m) => people[m.id]?.wants === id);
  if (pleased && !game.upgrades[id]) next = note(next, wantedSay(next, pleased.id), pleased.name);
  return did(
    next,
    offer.line.name + ': ' + offer.from + ' to ' + figure(offer.line, offer.to!) + ' for ' + cr(offer.price!) +
      '. She is on the slip for ' + spoken(offer.hours * HOUR) + (offer.addsKg ? ' and ' + offer.addsKg + ' kg heavier.' : '.'),
  );
}

/** The small craft this yard sells, with its price here. Shackleton gives a first captain a tenth off. */
export function craftOn(town: TownId, game: Game) {
  const { yard } = towns[town];
  return (Object.keys(craftKinds) as CraftKind[])
    .filter((kind) => yard >= 2 && craftKinds[kind].yard <= yard && (kind !== 'fighter' || (town === 'phobos-yard' && game.tally.meetings >= 3)))
    .map((kind) => ({ kind, ...craftKinds[kind], price: Math.round(craftKinds[kind].price * (town === 'shackleton' ? 0.9 : 1)) }));
}
const names = ['One', 'Two', 'Three', 'Four'];
export function buyCraft(game: Game, town: TownId, kind: CraftKind): Did {
  const offer = craftOn(town, game).find((c) => c.kind === kind);
  if (!offer) return no(towns[town].name + ' does not sell one.');
  if (game.craft.length >= sheet(game).cradles) return no(answer(game, town, 'yard', 'cradles', 'Both cradles are taken. A cradle upgrade adds one.'));
  const paid = pay(game, 'Craft', say.booking('craft', { craft: offer.name, town: towns[town].name }), offer.price);
  if ('no' in paid) return no(answer(game, town, 'yard', 'short', paid.no));
  const prefix = { wren: 'Wren ', lark: 'Lark ', harvester: 'Harvester ', fighter: 'Fighter ' }[kind];
  const name = prefix + names.find((suffix) => !game.craft.some((c) => c.name === prefix + suffix));
  return did({ ...paid.game, craft: [...game.craft, { kind, name }] }, answer(game, town, 'yard', 'craft', name + ' is in the cradle for ' + cr(offer.price) + '.'));
}
export function craftSale(game: Game, town: TownId, index: number) {
  const craft = game.craft[index];
  if (!craft) return { price: 0, hold: 'That cradle is empty.' };
  const price = Math.round((craftKinds[craft.kind].price + (craft.pack ? DRILL_PACK : 0)) / 2);
  // Selling a lower cradle would renumber every shuttle above it.
  const hold = game.shuttle?.runs.some(run => run.cradle >= index) ? 'Wait for the shuttle to return first.'
    : craft.away ? craft.name + ' is away. Recall it first.'
    : towns[town].yard === 1 ? 'The outfitter does not deal in craft.'
    : !towns[town].yard ? 'Nobody at ' + towns[town].name + ' deals in craft.' : undefined;
  return { price, hold };
}
export function sellCraft(game: Game, town: TownId, index: number): Did {
  const craft = game.craft[index];
  const { price: gain, hold } = craftSale(game, town, index);
  if (hold) return no(hold);
  const next = book(game, 'Craft', say.booking('craftSold', { craft: craft.name, town: towns[town].name }), gain);
  return did({ ...next, craft: next.craft.filter((_, i) => i !== index) }, answer(game, town, 'yard', 'craftSold', craft.name + ' sold back for ' + cr(gain) + ', half her price.'));
}
/** A drill pack turns a Wren into a digger. Any yard fits one, and the outfitter. */
export function fitDrill(game: Game, town: TownId, index: number): Did {
  if (game.shuttle?.runs.some((run) => run.cradle === index)) return no('Wait for the shuttle to return first.');
  const craft = game.craft[index];
  if (!craft || craft.kind !== 'wren') return no('A drill pack goes on a Wren.');
  if (craft.pack) return no(craft.name + ' carries one already.');
  if (craft.away) return no(craft.name + ' is away.');
  if (!towns[town].places.includes('yard')) return no('Nobody at ' + towns[town].name + ' fits one.');
  const paid = pay(game, 'Craft', say.booking('drill', { craft: craft.name, town: towns[town].name }), DRILL_PACK);
  if ('no' in paid) return no(answer(game, town, 'yard', 'short', paid.no));
  return did(
    { ...paid.game, craft: game.craft.map((c, i) => (i === index ? { ...c, pack: 'drill' as const } : c)) },
    answer(game, town, 'yard', 'drill', craft.name + ' carries a drill pack: a cutting head, an arm and a hopper. ' + cr(DRILL_PACK) + '.'),
  );
}
export { lines };
