import { deepNeed, SPARE } from './deep-space';
import { engineer } from './engineering';
import { engineIn, engineList, lit, shedOf, type Engine, type Needs } from './engines';
import { engineOutlook, lineOutlook, markOutlook, nextTrip, paysBack, tripOf, worldOf } from './forecast';
import { massOf } from './game';
import { goodsNames } from './goods';
import { leg } from './legs';
import { goodsIn } from './rooms';
import { cr, lineIds, townIds, type EngineId, type Game, type LineId, type TownId } from './types';
import { lines, offerOf, sheet } from './upgrades';
import { engineOffer, markOffer, needHold } from './yard';
import { dateOf, towns, USUAL_JD } from './towns';

// What Pip and the engineer say about the engines. The engineer talks of the
// work: what it is to keep one running. Pip talks of the captain's money and
// of the lane, and every figure Pip names is the one on the card.

export type Voice = 'mirela' | 'ingrid' | 'pip';
/** Who speaks for the engine room. Where nobody stands it is Pip. */
export const voiceOf = (game: Game): Voice => {
  const id = engineer(game)?.id;
  return id === 'mirela-castellan' ? 'mirela' : id ? 'ingrid' : 'pip';
};

/** At the yard, of an engine that is for sale. Where nobody stands at Engineering, Pip has read the manual. */
const choosing: Record<EngineId, Record<Voice, string>> = {
  twins: {
    mirela: 'I know every bolt in them. That is worth something at three in the morning.',
    ingrid: 'I can reach every part of these with one arm. I won’t say that of the others.',
    pip: 'The manual covers these from page one. I’ve read it twice, Captain.',
  },
  lantern: {
    mirela: 'She would burn slow and clean, and I would sleep. Bring something to read, Captain.',
    ingrid: 'Fourteen little bells, and I can reach all of them. Half the wear, too.',
    pip: 'Half the wear, and nobody here to mend it. I like that sum.',
  },
  hotfoot: {
    mirela: 'It is quick because it is not careful. Twice the wear, Captain, and I have two hands.',
    ingrid: 'It shakes. I’d want a free day after every crossing, and you won’t give me one.',
    pip: 'Twice the wear, and nobody walks the rounds. I’ll say it once, quietly.',
  },
  hush: {
    mirela: 'The shrouds are heavy and the work is good. I would like to meet whoever made them.',
    ingrid: 'You can’t reach the throat without taking the shroud off. It hardly ever asks.',
    pip: 'I won’t hear it start. I’ll have to trust the lamp.',
  },
  torch: {
    mirela: 'I will hang it, Captain. When you light it, I will stand well forward.',
    ingrid: 'I can’t reach the top of it from a ladder. I’d still like to try.',
    pip: 'The manual for this one starts with an apology.',
  },
  bonfire: {
    mirela: 'I have read the drawings twice. They are very good, and I do not like them.',
    ingrid: 'I could stand up in the middle of it. I don’t want to be told when it was last lit.',
    pip: 'The manual has one page, Captain, and it says to go a long way off. I think that’s the idea.',
  },
};
/** In the engine room, when all is well, of the engine she flies on. The pair she was built with gets no speech. */
const living: Partial<Record<EngineId, Record<Voice, string>>> = {
  lantern: {
    mirela: 'The Lantern burns like a candle. I have had time to clean all the tools, and then the drawer.',
    ingrid: 'Everything I can reach is in order, Captain. With fourteen bells that took a while.',
    pip: 'Nobody stands at Engineering, and the Lantern hasn’t noticed. It’s that sort of engine.',
  },
  hotfoot: {
    mirela: 'She is sound today. With a Hotfoot I ask again tomorrow.',
    ingrid: 'It’s all in order, and my teeth have stopped humming. Give it a day.',
    pip: 'Nobody stands at Engineering, and we fly a Hotfoot. I’ve put those two facts side by side, Captain.',
  },
  hush: {
    mirela: 'I put my hand on the shroud to be sure the Hush was lit. It was.',
    ingrid: 'All quiet, Captain. I had to check that it was running.',
    pip: 'Nobody stands at Engineering. With the Hush it’s so quiet back there that I keep looking.',
  },
  torch: {
    mirela: 'There are nine of these, and one of them is mine to worry about. Nothing rattles. I listen anyway.',
    ingrid: 'The Torch is in order. I had to borrow a ladder to say so.',
    pip: 'Nobody stands at Engineering, and there’s a Torch in it. I’d like us to hire somebody.',
  },
  bonfire: {
    mirela: 'The Bonfire behaves. I speak to it politely, and I have moved my bunk forward.',
    ingrid: 'It’s all in order. The rings sing a little when it’s lit. I’ve stopped singing back.',
    pip: 'Nobody stands at Engineering, and behind it there’s a Bonfire. I’ve put that in the log, and then I read the log.',
  },
};
const plain: Partial<Record<EngineId, Record<Voice, string>>> = {
  torch: {
    mirela: 'The Torch runs plain. It is safe, and it is a waste of a good fire.',
    ingrid: 'The Torch is on the plain feed. There’s nothing wrong with it. It’s only sad.',
    pip: 'The Torch runs plain. The heavy ice has a label now, so nobody makes tea with it.',
  },
  bonfire: {
    mirela: 'The Bonfire runs plain. So it is a good engine, and not yet the other thing.',
    ingrid: 'The Bonfire is on the plain feed. Half the rings are cold, and I can lean on them.',
    pip: 'The Bonfire runs plain, Captain. It wants helium-3, and that is a long way from here. I think it knows.',
  },
};

/** What the engineer says of an engine at the yard, and who it is. Without an engineer it is Pip. */
export const wordOn = (game: Game, id: EngineId) => ({ mate: engineer(game), text: choosing[id][voiceOf(game)] });
/** What is said in the engine room when nothing is wrong. Nothing: she flies on the pair she was built with. */
export const livesWith = (game: Game) => (lit(game) ? living : plain)[engineIn(game).id]?.[voiceOf(game)];

/** What stays in the purse: the next berth, and the fuel out of here. */
const KEEP = 1_600;
/** As many stops as this by raiders, and Pip talks about the plume. */
const SEEN = 3;
/** With this many cabins the passengers pay for the days. */
const CABINS = 8;
/** From this share of her tanks on one trip, fuel is what stops her. */
const THIRSTY = 0.6;
const tonnes = (kg: number) => (Math.round(kg / 100) / 10).toString();

/** Goods by the pod, in a sentence: "6 hard alloy and 2 work drones". */
export const goodsWords = (goods: NonNullable<Needs['goods']>) => listed(goodsIn(goods).map((id) => goods[id] + ' ' + goodsNames[id].toLowerCase()));
const listed = (words: string[]) => (words.length > 1 ? words.slice(0, -1).join(', ') + ' and ' + words.at(-1) : words.join(''));
const share = (value: number) => Math.round(value * 100) + '%';
/** What a step changes, figure by figure: "Fuel goes further: 134% → 142%". */
export function markChanges(from: Engine, to: Engine) {
  const row = (label: string, a: string, b: string) => (a === b ? [] : [{ label, from: a, to: b }]);
  return [
    ...row('Out of a tonne', share(from.gives), share(to.gives)),
    ...row('Pace', share(from.pace), share(to.pace)),
    ...row('Rating', (from.g < 0 ? '−' : '+') + Math.abs(from.g) + ' g', (to.g < 0 ? '−' : '+') + Math.abs(to.g) + ' g'),
    ...row('Seen', share(from.heat), share(to.heat)),
    ...row('Wear', share(from.wear), share(to.wear)),
    ...(from.feed && to.feed ? row('Fuel to a pod', from.feed.kg / 1000 + ' t', to.feed.kg / 1000 + ' t') : []),
  ];
}
const markEffects = (from: Engine, to: Engine) => markChanges(from, to).map((c) => c.label + ' ' + c.from + ' → ' + c.to).join(', ');

export interface Counsel<Id> {
  text: string;
  /** What Pip would take. Nothing: to wait. */
  pick?: Id;
}
/** The engine Pip would hang on her here, and why. It is advice: the captain chooses. */
export function engineCounsel(game: Game, town: TownId): Counsel<EngineId> {
  const fitted = shedOf(game).fitted, name = engineIn(game).name;
  const may = (id: EngineId) => {
    const offer = engineOffer(game, towns[town], id);
    return !offer.fitted && !offer.hold && game.purse - game.owed - offer.price >= KEEP;
  };
  if (may('bonfire')) return { pick: 'bonfire', text: 'We can pay for the Bonfire, Captain. ' + (engineOutlook(game, town, 'bonfire').line ?? '') + ' It is for where there are no more harbours to count. Nothing else gets there and back before the coffee runs out.' };
  // Work on the one she has comes before another one: it is cheaper, and nothing has to come off.
  const step = markOffer(game, towns[town]);
  if (step && !step.hold && game.purse - game.owed - step.mark.price >= KEEP)
    return { pick: fitted, text: 'What we have aboard is what the yard wants for the ' + name + ', Captain: ' + step.mark.name.toLowerCase() + ', for ' + cr(step.mark.price) + '. ' + (markOutlook(game, town).line ?? markEffects(step.from, step.to) + '.') };
  const bring = step && towns[town].yard >= step.mark.yard ? ' If we bring ' + goodsWords(step.mark.goods) + ', the yard works it up a step.' : '';
  if (fitted === 'bonfire') return { text: 'There is nothing beyond this one, Captain. I asked. They laughed, and then they stopped.' };
  if (fitted === 'torch') return { text: 'We have the best there is for the belt, Captain. All it asks for is heavy ice.' + bring };
  if (may('torch')) return { pick: 'torch', text: 'We can pay for the Torch, Captain. ' + engineOutlook(game, town, 'torch').line + ' Every raider on the lane will see it, and then see it leave.' };
  // Nobody hears a week after the slip that it should have been the other one.
  if (fitted !== 'twins') return { text: 'I’d keep the ' + name + ', Captain. It does what we bought it for.' + bring };
  const met = game.tally.meetings;
  if (met >= SEEN && may('hush'))
    return { pick: 'hush', text: 'Raiders have found us ' + met + ' times, Captain, and each time they read our plume. The Hush gives them nothing to read.' };
  if (sheet(game).cabins >= CABINS && may('hotfoot'))
    return { pick: 'hotfoot', text: 'Passengers pay for the trip and eat by the day. With the Hotfoot it is ' + engineOutlook(game, town, 'hotfoot').line };
  // A tank that one crossing all but empties is what the Lantern is for. With fuel to spare, days are worth more.
  const { fuelKg } = tripOf(game, town, nextTrip(game, town)), tankKg = sheet(game).tankKg;
  if (fuelKg > THIRSTY * tankKg && may('lantern'))
    return { pick: 'lantern', text: 'Our next trip burns ' + tonnes(fuelKg) + ' t, and the tanks hold ' + tonnes(tankKg) + '. I’d take the Lantern. ' + engineOutlook(game, town, 'lantern').line };
  if (may('hotfoot'))
    return { pick: 'hotfoot', text: 'We have fuel to spare and never a day, Captain. I’d take the Hotfoot. ' + engineOutlook(game, town, 'hotfoot').line };
  const cheapest = Math.min(...engineList.filter((e) => e.price).map((e) => e.price));
  return { text: game.purse - game.owed < cheapest + KEEP ? 'None of these is for us yet, Captain. The pair she has will do, and looking is free.' : 'The pair she has will do for now, Captain.' };
}

const daysTo = (game: Game, from: TownId, to: TownId) => leg(towns[from].world, towns[to].world, dateOf(game) ?? USUAL_JD, 1, massOf(game).pace).days;
/** The nearest port her stores do not last to. */
function outOfReach(game: Game, town: TownId) {
  const limit = sheet(game).provisionsDays;
  return townIds.filter((to) => to !== town).map((to) => ({ to, days: daysTo(game, town, to) })).filter((t) => t.days * SPARE > limit).sort((a, b) => a.days - b.days)[0];
}
/** What the next trip asks of her that she does not have, and how to come by it here. */
function tripCounsel(game: Game, town: TownId): Counsel<LineId> | undefined {
  const to = nextTrip(game, town);
  const need = deepNeed(game, { way: worldOf(to), world: towns[to].world, days: daysTo(game, town, to) });
  if (!need) return undefined;
  const { line, why } = need, offer = offerOf(game, town, line), name = (offer.late?.name ?? lines[line].name).toLowerCase();
  const lacks = offer.hold ?? needHold(game, offer.late?.needs), short = offer.price! + KEEP - (game.purse - game.owed);
  if (lacks) return { text: why + ' ' + (offer.hold ? name[0].toUpperCase() + name.slice(1) + ' would answer that, and this yard can’t fit it.' : 'For ' + name + ' the yard wants ' + goodsWords(offer.late!.needs.goods ?? {}) + '. Let’s bring them.') };
  if (short > 0) return { text: why + ' I’d save for this, Captain: ' + name + ', for ' + cr(offer.price!) + '.' };
  return { pick: line, text: why + ' I’d take this before anything else, Captain: ' + name + ', for ' + cr(offer.price!) + '.' };
}
/** The line Pip would take next here: what the next trip cannot do without, then what earns its price back soonest, or else what helps most on the lane. */
export function lineCounsel(game: Game, town: TownId): Counsel<LineId> {
  const trip = tripCounsel(game, town);
  if (trip) return trip;
  const offers = lineIds.flatMap((id) => {
    const { next, hold, price, late } = offerOf(game, town, id);
    if (!next || hold || needHold(game, late?.needs) || game.purse - game.owed - price! < KEEP) return [];
    const look = lineOutlook(game, town, id, next);
    const odds = look.changes.filter((c) => c.label.startsWith('Odds')).reduce((n, c) => n + parseInt(c.to) - parseInt(c.from), 0);
    return [{ id, name: late?.name ?? lines[id].name, price: price!, look, odds, trips: paysBack(look, price!) ?? Infinity }];
  });
  if (!offers.length) return { text: 'Let’s keep what’s in the purse for fuel, Captain. The yard will still be here.' };
  const quick = offers.reduce((a, b) => (b.trips < a.trips ? b : a));
  if (quick.trips <= 12)
    return { pick: quick.id, text: 'I’d take this next, Captain: ' + quick.name.toLowerCase() + ', for ' + cr(quick.price) + '. ' + (quick.trips === 1 ? 'One full trip' : quick.trips + ' full trips') + ' to ' + quick.look.way + (quick.trips === 1 ? ' earns' : ' earn') + ' it back, and nothing else here does that sooner.' };
  // With all of that paid for, what is left is to go farther, and to come home with the bells she left with.
  const offered = (id: LineId) => offers.find((o) => o.id === id), garden = offered('provisions'), rain = offered('cooling');
  const far = garden && outOfReach(game, town);
  if (far) return { pick: 'provisions', text: 'Our stores last ' + sheet(game).provisionsDays + ' days, Captain, and ' + towns[far.to].name + ' is ' + Math.round(far.days) + ' away. I’d take ' + garden.name.toLowerCase() + ', for ' + cr(garden.price) + ', and go and look.' };
  if (rain?.name === lines.cooling.late!.name && engineIn(game).wear > 1)
    return { pick: 'cooling', text: 'The ' + engineIn(game).name + ' eats its own bells, Captain. I’d take ' + rain.name.toLowerCase() + ', for ' + cr(rain.price) + ': they wear 40% slower behind them.' };
  const safe = offers.reduce((a, b) => (b.odds / b.price > a.odds / a.price ? b : a));
  if (safe.odds > 0) return { pick: safe.id, text: 'What earns money, we have. For the lane I’d take this next, Captain: ' + safe.name.toLowerCase() + ', for ' + cr(safe.price) + '.' };
  return { text: 'There’s nothing here I’d miss, Captain. I’ve looked twice.' };
}
