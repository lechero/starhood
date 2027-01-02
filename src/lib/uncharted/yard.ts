import { hasBay } from './bays';
import { rankOf, ranks } from './company';
import { credit, people, workPace } from './crew';
import { marks, stepsOf } from './engine-marks';
import { engineAt, engines, markOf, ownsEngine, shedOf, type Needs } from './engines';
import { goodsNames, ownPods, unstow } from './goods';
import { book, note, pay } from './money';
import { goodsIn } from './rooms';
import { craftKinds, type CraftKind } from './ship';
import { figure, lines, offerOf, sheet } from './upgrades';
import { cr, did, no, HOUR, type Did, type EngineId, type Game, type LineId, type TownId } from './types';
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

/** Why money alone does not buy it here, or nothing: a rank in the register, a slip of our own, or goods we bring. */
export function needHold(game: Game, needs?: Needs): string | undefined {
  if (!needs) return;
  if (needs.rank && (!game.company || rankOf(game).n < needs.rank))
    return 'The yard does this for “' + ranks[needs.rank].name + '” in the register, or higher. ' + (game.company ? 'We are “' + rankOf(game).name + '”.' : 'We are not in it.');
  if (needs.slip && !game.deeds.some((deed) => hasBay(deed, 'slip', game.at))) return 'This is built on a slip of our own, and we have none at work.';
  const wants = goodsIn(needs.goods ?? {});
  if (wants.some((goods) => ownPods(game, goods) < needs.goods![goods]!))
    return 'The yard wants our own ' + wants.map((goods) => needs.goods![goods] + ' ' + goodsNames[goods].toLowerCase()).join(' and ') +
      ' in the hold, in pods. We have ' + wants.map((goods) => ownPods(game, goods)).join(' and ') + '.';
}
const bring = (game: Game, needs?: Needs): Game['hold'] =>
  goodsIn(needs?.goods ?? {}).reduce((hold, goods) => unstow(hold, goods, needs!.goods![goods]!), game.hold);

/** Hanging an engine on her that we own already. The yards keep what is not on her mounts. */
export const REHANG = { price: 900, hours: 24 };
/** What a yard says to an engine: its price here, its hours, and why it will not. */
export function engineOffer(game: Game, { yard }: { yard: number }, id: EngineId) {
  const engine = engines[id], owned = ownsEngine(game, id), fitted = shedOf(game).fitted === id;
  const hold = fitted ? 'On her mounts now.'
    : yard < 2 ? 'An engine is a job for a yard.'
    : yard < engine.yard ? 'That is a job for Highport or Phobos Yard.'
    : owned ? undefined : needHold(game, engine.needs);
  return { engine, owned, fitted, ...(owned ? REHANG : { price: engine.price, hours: engine.hours }), hold };
}
export function fitEngine(game: Game, town: TownId, id: EngineId): Did {
  const { engine, owned, fitted, price, hours, hold } = engineOffer(game, towns[town], id);
  if (hold) return no(fitted ? hold : answer(game, town, 'yard', 'bigger', hold));
  const paid = pay(game, 'Refit', say.booking('engine', { engine: engine.name, town: towns[town].name }), price);
  if ('no' in paid) return no(answer(game, town, 'yard', 'short', paid.no));
  const shed = shedOf(game);
  // What is left in the burner of one is nothing to the other: they are not fed the same.
  const other = engine.feed && shed.owned.some((had) => had !== id && engines[had].feed);
  return did(
    {
      ...paid.game,
      hold: owned ? game.hold : bring(game, engine.needs),
      engines: { ...shed, fitted: id, owned: owned ? shed.owned : [...shed.owned, id], ...(other ? { burnt: undefined } : {}) },
      busy: { until: busyUntil(game, hours), what: 'On the slip: engines' },
      tally: { ...paid.game.tally, refits: paid.game.tally.refits + 1 },
    },
    answer(game, town, 'yard', 'upgraded', engine.name + ' on her mounts for ' + cr(price) + '. She is on the slip for ' + spoken(hours * HOUR) + '. The yards keep the old one for us.'),
  );
}

/** What a yard says to working up the engine on her mounts: how far it has come, the next step and why it will not. Nothing: it is as far as it goes, or there is no such work on it. */
export function markOffer(game: Game, { yard }: { yard: number }) {
  const { fitted } = shedOf(game), done = markOf(game), mark = marks[fitted]?.[done];
  if (!mark) return;
  const hold = yard < 2 ? 'An engine is a job for a yard.' : yard < mark.yard ? 'That is a job for Highport or Phobos Yard.' : needHold(game, { goods: mark.goods });
  return { mark, done, of: stepsOf(fitted), from: engineAt(fitted, done), to: engineAt(fitted, done + 1), hold };
}
/** The engine on her mounts is worked up a step. It is done on the slip, with what we bring. */
export function workUp(game: Game, town: TownId): Did {
  const offer = markOffer(game, towns[town]);
  if (!offer) return no('There is nothing more to get out of it.');
  const { mark, done, of, to, hold } = offer;
  if (hold) return no(answer(game, town, 'yard', 'bigger', hold));
  const paid = pay(game, 'Refit', say.booking('engine', { engine: to.name + ', ' + mark.name.toLowerCase(), town: towns[town].name }), mark.price);
  if ('no' in paid) return no(answer(game, town, 'yard', 'short', paid.no));
  const shed = shedOf(game);
  return did(
    {
      ...paid.game,
      hold: bring(game, { goods: mark.goods }),
      engines: { ...shed, marks: { ...shed.marks, [shed.fitted]: done + 1 } },
      busy: { until: busyUntil(game, mark.hours), what: 'On the slip: engines' },
      tally: { ...paid.game.tally, refits: paid.game.tally.refits + 1 },
    },
    answer(game, town, 'yard', 'upgraded', mark.name + ' for the ' + to.name + ', for ' + cr(mark.price) + '. She is on the slip for ' + spoken(mark.hours * HOUR) + '. That is step ' + (done + 1) + ' of ' + of + '.'),
  );
}

export function upgrade(game: Game, town: TownId, id: LineId): Did {
  const offer = offerOf(game, town, id);
  if (offer.hold || !offer.next) return no(answer(game, town, 'yard', offer.next ? 'bigger' : 'done', offer.hold ?? 'Fitted as far as it goes.'));
  const lacks = needHold(game, offer.late?.needs);
  if (lacks) return no(answer(game, town, 'yard', 'short', lacks));
  const fitted = fitLine(game, towns[town].name, offer);
  if ('no' in fitted) return no(answer(game, town, 'yard', 'short', fitted.no));
  return did(fitted.game, answer(game, town, 'yard', 'upgraded', fitted.say));
}

/** Pay for the next tier of a line and put her on the slip for it, whoever's slip it is. */
export function fitLine(game: Game, workshop: string, offer: ReturnType<typeof offerOf>): Did {
  const id = offer.line.id;
  const hold = offer.hold ?? needHold(game, offer.late?.needs);
  if (hold || !offer.next) return no(hold ?? 'Fitted as far as it goes.');
  const paid = pay(game, 'Refit', say.booking('refit', { part: offer.line.name, tier: offer.next, town: workshop }), offer.price!);
  if ('no' in paid) return paid;
  let next: Game = {
    ...paid.game,
    upgrades: { ...game.upgrades, [id]: offer.next },
    hold: bring(game, offer.late?.needs),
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
