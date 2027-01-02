import { engineer } from './engineering';
import { engineIn, engineList, lit, shedOf } from './engines';
import { engineOutlook, lineOutlook, nextTrip, paysBack, tripOf } from './forecast';
import { cr, lineIds, type EngineId, type Game, type LineId, type TownId } from './types';
import { lines, offerOf, sheet } from './upgrades';
import { engineOffer, needHold } from './yard';
import { towns } from './towns';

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
};
const plain: Record<Voice, string> = {
  mirela: 'The Torch runs plain. It is safe, and it is a waste of a good fire.',
  ingrid: 'The Torch is on the plain feed. There’s nothing wrong with it. It’s only sad.',
  pip: 'The Torch runs plain. The heavy ice has a label now, so nobody makes tea with it.',
};

/** What the engineer says of an engine at the yard, and who it is. Without an engineer it is Pip. */
export const wordOn = (game: Game, id: EngineId) => ({ mate: engineer(game), text: choosing[id][voiceOf(game)] });
/** What is said in the engine room when nothing is wrong. Nothing: she flies on the pair she was built with. */
export const livesWith = (game: Game) => (lit(game) ? living[engineIn(game).id]?.[voiceOf(game)] : plain[voiceOf(game)]);

/** What stays in the purse: the next berth, and the fuel out of here. */
const KEEP = 1_600;
/** As many stops as this by raiders, and Pip talks about the plume. */
const SEEN = 3;
/** With this many cabins the passengers pay for the days. */
const CABINS = 8;
/** From this share of her tanks on one trip, fuel is what stops her. */
const THIRSTY = 0.6;
const tonnes = (kg: number) => (Math.round(kg / 100) / 10).toString();

export interface Counsel<Id> {
  text: string;
  /** What Pip would take. Nothing: to wait. */
  pick?: Id;
}
/** The engine Pip would hang on her here, and why. It is advice: the captain chooses. */
export function engineCounsel(game: Game, town: TownId): Counsel<EngineId> {
  const fitted = shedOf(game).fitted;
  const may = (id: EngineId) => {
    const offer = engineOffer(game, towns[town], id);
    return !offer.fitted && !offer.hold && game.purse - game.owed - offer.price >= KEEP;
  };
  if (fitted === 'torch') return { text: 'We have the best there is, Captain. All it asks for is heavy ice.' };
  if (may('torch')) return { pick: 'torch', text: 'We can pay for the Torch, Captain. ' + engineOutlook(game, town, 'torch').line + ' Every raider on the lane will see it, and then see it leave.' };
  const met = game.tally.meetings;
  if (met >= SEEN && fitted !== 'hush' && may('hush'))
    return { pick: 'hush', text: 'Raiders have found us ' + met + ' times, Captain, and each time they read our plume. The Hush gives them nothing to read.' };
  if (sheet(game).cabins >= CABINS && fitted !== 'hotfoot' && may('hotfoot'))
    return { pick: 'hotfoot', text: 'Passengers pay for the trip and eat by the day. With the Hotfoot it is ' + engineOutlook(game, town, 'hotfoot').line };
  // A tank that one crossing all but empties is what the Lantern is for. With fuel to spare, days are worth more.
  const { fuelKg } = tripOf(game, town, nextTrip(game, town)), tankKg = sheet(game).tankKg;
  if (fitted === 'twins' && fuelKg > THIRSTY * tankKg && may('lantern'))
    return { pick: 'lantern', text: 'Our next trip burns ' + tonnes(fuelKg) + ' t, and the tanks hold ' + tonnes(tankKg) + '. I’d take the Lantern. ' + engineOutlook(game, town, 'lantern').line };
  if (fitted === 'twins' && may('hotfoot'))
    return { pick: 'hotfoot', text: 'We have fuel to spare and never a day, Captain. I’d take the Hotfoot. ' + engineOutlook(game, town, 'hotfoot').line };
  if (fitted !== 'twins') return { text: 'I’d keep the ' + engineIn(game).name + ', Captain. It does what we bought it for.' };
  const cheapest = Math.min(...engineList.filter((e) => e.price).map((e) => e.price));
  return { text: game.purse - game.owed < cheapest + KEEP ? 'None of these is for us yet, Captain. The pair she has will do, and looking is free.' : 'The pair she has will do for now, Captain.' };
}

/** The line Pip would take next here: what earns its price back soonest, or else what helps most on the lane. */
export function lineCounsel(game: Game, town: TownId): Counsel<LineId> {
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
  const safe = offers.reduce((a, b) => (b.odds / b.price > a.odds / a.price ? b : a));
  if (safe.odds > 0) return { pick: safe.id, text: 'What earns money, we have. For the lane I’d take this next, Captain: ' + safe.name.toLowerCase() + ', for ' + cr(safe.price) + '.' };
  return { text: 'There’s nothing here I’d miss, Captain. I’ve looked twice.' };
}
