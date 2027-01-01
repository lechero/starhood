import type { Phase } from '../flight/simulation';
import { cutRoom, firstRoom, kitPrice, kitWords, partsHold, raiseRig, rigHold, roomHold } from './bases';
import { claimBudget, dig, digHold, lastTrip, leftIn, listing, recall, rockUnder, siteOf } from './claims';
import { wagesPerDay } from './crew';
import { hoursLeft } from './game';
import { freePods, goodsNames, listPrice, ores, ownPods, quoteBuy, quoteSell, wantsHere } from './goods';
import { collect, collectHold, storeOf } from './outposts';
import { berthFee, crossingSupplies, fuelCost, portDues, provisionsQuote } from './harbour';
import type { ShoreAdvice } from './highport';
import { forHere, inShort, jobHold, loadHours, payOf, settlement, together } from './jobs';
import { short } from './money';
import { core, craftFor, errandHours, errandName, fileFee, findsAt, fileHold, survey, surveyHold, type FindRow } from './prospecting';
import { isRock, regions, rockOf, surelySolid, type RegionId } from './rocks';
import { cutting, hasRoom, kitPods, missing, RIG, rooms, type Kit } from './rooms';
import { portStop, type PortStop } from './port-clock';
import { stockUp } from './shakedown';
import { placeName, towns, townOn } from './towns';
import { cr, daysOf, no, type Deed, type Did, type Game, type GoodsId, type Offer, type PlaceId, type RoomId } from './types';
import { offerOf } from './upgrades';
import { DRILL_PACK } from './yard';

// Pip past the Moon. At Phobos Yard: the freight, a refit, food for the belt
// and the stores for the long leg. At Occator Exchange: a first claim from the
// cabinet, then a rock of her own, a rig on it and a base inside. Each step is
// worked out from the game as it stands, so the captain may take them in any
// order, and the counters, the Belt board and the ship all say the same thing.

/** What comes next, and where it is done. */
export interface Step {
  at: PlaceId | 'aboard';
  /** What Pip says where it is done. */
  text: string;
  /** What Pip says anywhere else. */
  lead: string;
  pick?: string;
  /** On the Belt board: the thing to press. */
  move?: 'survey' | 'core' | 'dig' | 'rig' | 'fetch' | 'recall' | RoomId;
}
const thingOf = (id: string) => siteOf(id)?.name ?? rockOf(id)?.name ?? 'the rock';
/** The step on a button. */
export function stepName(game: Game, step: Step): string {
  if (step.at !== 'aboard') return placeName(towns[game.call?.town ?? 'occator'], step.at);
  const id = step.pick ?? '';
  switch (step.move) {
    case undefined: return 'Skip ahead';
    case 'survey': return 'Survey ' + regions[id as RegionId].name;
    case 'core': return 'Core ' + thingOf(id);
    case 'dig': return 'Dig at ' + thingOf(id);
    case 'recall': return 'Call the craft in';
    case 'fetch': return 'Bring the ore up';
    case 'rig': return 'Raise the rig on ' + thingOf(id);
    default: return 'Cut the ' + rooms[step.move].name.toLowerCase();
  }
}
/** The step in a word or two, where it is done on a rock in sight. Nothing where the captain has a choice to make at the Belt board. */
export function rockWork(step: Step): string | undefined {
  if (step.at !== 'aboard' || !step.move || !isRock(step.pick ?? '')) return;
  switch (step.move) {
    case 'survey': case 'recall': return;
    case 'core': return 'Take a core';
    case 'dig': return 'Start digging';
    case 'fetch': return 'Bring it up';
    case 'rig': return 'Raise the rig';
    default: return 'Cut the ' + rooms[step.move].name.toLowerCase();
  }
}
/** The parts a step takes out of the hold. */
export const stepKit = (step: Step | undefined): Kit =>
  step?.move === 'rig' ? RIG : step?.move && step.move in rooms ? rooms[step.move as RoomId].kit : {};
/** Do a step that is done from the ship. */
export function doStep(game: Game, step: Step): Did {
  const id = step.pick ?? '';
  switch (step.move) {
    case undefined: return no('Nothing to do but wait.');
    case 'survey': return survey(game, id as RegionId);
    case 'core': return core(game, id);
    case 'dig': return dig(game, Math.max(0, game.craft.findIndex((_, i) => !digHold(game, i, id))), id);
    case 'recall': return recall(game, game.craft.findIndex((c) => c.away?.site === id));
    case 'rig': return raiseRig(game, id);
    case 'fetch': return collect(game, id);
    default: return cutRoom(game, id, step.move);
  }
}
const counters: PlaceId[] = ['harbour', 'jobs', 'exchange', 'yard', 'claims'];
/** The step as the counter she stands at should say it. */
export function shoreSay(step: Step | undefined, place: PlaceId | undefined): ShoreAdvice | undefined {
  if (!step || (place && !counters.includes(place))) return;
  if (step.at === place) return { text: step.text, pick: step.pick };
  return { text: step.lead, door: step.at };
}
const told = (game: Game, first: number, last: number) => !!game.story && (!game.busy || forHere(game).length > 0) && game.story.chapter >= first && game.story.chapter <= last;

/** Work that comes before any other at a port: cargo to hand over, then the bills. */
function arrived(game: Game): Step | undefined {
  const here = game.call!.town;
  const due = forHere(game);
  if (due.length) {
    const pay = due.reduce((sum, job) => sum + settlement(game, job).total, 0);
    return {
      at: 'jobs', pick: due[0].id,
      text: due.length > 1 ? 'Choose “Hand over ' + together(due.length) + '” to collect ' + cr(pay) + '.'
        : 'Choose “Hand over” for “' + inShort(due[0].title) + '” to collect ' + cr(pay) + '.',
      lead: 'We made it, Captain. There’s ' + cr(pay) + ' waiting for us.',
    };
  }
  // Wages run by the day. They are paid when a week has come together, not every hour.
  const paid = game.call!.berthPaid;
  const dues = paid ? portDues(game) : berthFee(game, here);
  if (paid && dues < wagesPerDay(game) * 7) return;
  if (dues > game.purse) return earn(game, dues, paid ? 'wages' : 'docking fees');
  return {
    at: 'harbour', pick: 'bill',
    text: paid ? 'Choose “Crew wages” to pay the ' + cr(dues) + ' we owe.' : 'Choose “Docking fees”, Captain. Then the port is ours.',
    lead: 'We owe ' + cr(dues) + (paid ? ' in wages. Let’s pay the crew first.' : ' in docking fees at ' + towns[here].name + '. Let’s settle that first.'),
  };
}
/** Our own pods that this port buys, the best of them first. */
function cargo(game: Game, kinds: GoodsId[]) {
  const here = game.call!.town;
  return kinds
    .filter((goods) => wantsHere(here, goods) && ownPods(game, goods) >= 1)
    .map((goods) => ({ goods, pods: ownPods(game, goods), gain: quoteSell(game, here, goods, ownPods(game, goods))! }))
    .sort((a, b) => b.gain - a.gain)[0];
}
function sale(game: Game, kinds: GoodsId[], why: string): Step | undefined {
  const best = cargo(game, kinds);
  if (!best) return;
  const what = best.pods + (best.pods === 1 ? ' pod of ' : ' pods of ') + goodsNames[best.goods].toLowerCase();
  return { at: 'exchange', pick: best.goods, text: 'Our ' + what + ' will bring ' + cr(best.gain) + ' here. ' + why, lead: 'We have ' + what + ' to sell. The exchange pays ' + cr(best.gain) + '. ' + why };
}
const FETCH = 6;
/** Short of money: sell what was dug, bring up what a rig dug, dig more, or take a paid run. */
function earn(game: Game, price: number, what: string): Step {
  const lack = cr(short(game, price));
  const ore = sale(game, ores, 'That goes toward the ' + what + '.');
  const enough = (cargo(game, ores)?.gain ?? 0) >= short(game, price);
  // A rig digs by itself. A few pods are not worth the trip down.
  const rig = enough ? undefined : game.deeds.find((d) => (d.outpost?.pods ?? 0) >= FETCH && freePods(game) >= FETCH && !collectHold(game, d.site));
  if (rig) {
    const text = 'The rig on ' + siteOf(rig.site)!.name + ' has ' + Math.floor(rig.outpost!.pods) + ' pods ready. Let’s bring them up and sell them. That goes toward the ' + what + '.';
    return { at: 'aboard', move: 'fetch', pick: rig.site, text, lead: text };
  }
  // While she digs the ore stays in the hold until it is enough, or until no more fits.
  const digger = game.craft.find((c) => c.away?.pods !== undefined && !c.away.task);
  if (digger?.away && freePods(game) > 1 && !enough) {
    const text = digger.name + ' is digging at ' + errandName(digger.away) + '. We’re ' + lack + ' short for the ' + what + ', so let her fill the hold.';
    return { at: 'aboard', text, lead: text };
  }
  if (ore) return ore;
  const claim = game.deeds
    .filter((deed) => leftIn(game, deed) > 0 && siteOf(deed.site)?.near === game.world)
    .sort((a, b) => (listPrice(game.call!.town, siteOf(b.site)!.ore) ?? 0) - (listPrice(game.call!.town, siteOf(a.site)!.ore) ?? 0))[0];
  const index = claim ? game.craft.findIndex((_, i) => !digHold(game, i, claim.site)) : -1;
  if (claim && index >= 0) {
    const text = 'We’re ' + lack + ' short for the ' + what + '. Send ' + game.craft[index].name + ' to dig at ' + siteOf(claim.site)!.name + ' and we’ll sell the ore.';
    return { at: 'aboard', move: 'dig', pick: claim.site, text, lead: text };
  }
  const text = 'We’re ' + lack + ' short for the ' + what + '. Look for a job here, or send the Wren on a paid run from Shuttles.';
  return { at: 'jobs', text, lead: text };
}

// ── Phobos Yard ────────────────────────────────────────────────────────

/** What the next crossing asks for in fuel, stores and bills, before anything is spent on her. */
export function crossingBill(game: Game, from: 'phobos-yard' | 'occator', to: 'phobos-yard' | 'occator', fuelKg: number) {
  const trip = crossingSupplies(game, from, to);
  const rich = { ...game, purse: Number.MAX_SAFE_INTEGER };
  return fuelCost(from, Math.max(0, trip.fuelKg - fuelKg)) + provisionsQuote(rich, from, trip.stores).cost + portDues(game);
}
/** Pip at Phobos Yard, from the berth to the course for Ceres. */
export function phobosYardAdvice(game: Game, place: PlaceId | undefined, fuelKg: number, offers: () => Offer[]): ShoreAdvice | undefined {
  if (!told(game, 3, 4) || game.call?.town !== 'phobos-yard' || (place && !counters.includes(place))) return;
  const first = arrived(game) ?? sale(game, ['propellant'], 'It’s what we brought it for.');
  if (first) return shoreSay(first, place);
  const bill = crossingBill(game, 'phobos-yard', 'occator', fuelKg);
  const spare = game.purse - bill;
  const signed = game.jobs.find((j) => !j.recipient && j.from === 'phobos-yard' && j.to === 'occator' && j.pods);
  const offer = signed ? undefined : offers().find((o) => o.id === 'first-food');
  const racks = offerOf(game, 'phobos-yard', 'hold');
  if (!game.tally.refits && racks.next === 1 && racks.price! <= spare) {
    return shoreSay({
      at: 'yard', pick: 'hold',
      text: 'Under Upgrades, fit Hold tier 1 for ' + cr(racks.price!) + '. Eight more pods means more food of our own on top of the freight.',
      lead: 'We can spare ' + cr(spare) + ' after fuel and stores. More racks pay for themselves at Ceres. Let’s see the yard.',
    }, place);
  }
  if (offer && !jobHold(game, offer)) {
    return shoreSay({
      at: 'jobs', pick: offer.id,
      text: 'Take “Food for the belt”: ' + offer.pods + ' pods for ' + cr(payOf(game, offer)) + '. Every meal out there came a long way.',
      lead: 'Occator Exchange pays ' + cr(payOf(game, offer)) + ' for a cargo of food, Captain. Let’s sign for it.',
    }, place);
  }
  if (signed && !signed.loaded) {
    return shoreSay({
      at: 'jobs', pick: signed.id, text: 'Choose “Load it” for ' + signed.pods + ' pods (' + loadHours(game, signed) + ' h).',
      lead: 'Our food for the belt is still on the dock. Let’s get it aboard.',
    }, place);
  }
  const room = Math.min(freePods(game), 8);
  const price = room > 0 ? quoteBuy(game, 'phobos-yard', 'food', room) : undefined;
  if (price && room >= 2 && price <= spare && !ownPods(game, 'food')) {
    return shoreSay({
      at: 'exchange', pick: 'food', text: 'Buy ' + room + ' pods of food for ' + cr(price) + '. Occator pays about three times that.',
      lead: 'There’s room for ' + room + ' pods of our own. Food costs little here and a lot at Ceres. Let’s try the exchange.',
    }, place);
  }
  const trip = crossingSupplies(game, 'phobos-yard', 'occator');
  return stockUp(game, place, fuelKg, 'phobos-yard', 'occator', 'Ceres is about ' + daysOf(trip.days) + ' away. Let’s stock the ship for every one of them.') ??
    { text: 'We’re stocked for Ceres. Past 1.9 AU the patrols turn back, so I’ll keep an ear out.', course: 'occator' };
}

// ── Occator Exchange ───────────────────────────────────────────────────

/** About what the registrar asks for a rock in the Shallows. */
const ROCK_FEE = 900;
const canDrill = (game: Game) => game.craft.some((c) => c.kind === 'harvester' || c.pack);
const drillFirst = (game: Game): Step => (DRILL_PACK > game.purse ? earn(game, DRILL_PACK, 'drill pack') : {
  at: 'yard', pick: 'craft', text: 'Open Craft and choose “Fit drill pack” under ' + (game.craft.find((c) => c.kind === 'wren')?.name ?? 'the Wren') + '.',
  lead: 'The Wren needs a drill. The outfitter fits one for ' + cr(DRILL_PACK) + '.',
});
/** The rock Pip would core next: one that must be solid first, and of those the biggest. */
export function bestRock(finds: FindRow[]) {
  const keeper = finds.find((f) => f.rock.n === 1);
  return keeper ?? [...finds].sort((a, b) => Number(surelySolid(b.rock)) - Number(surelySolid(a.rock)) || b.rock.metres - a.rock.metres)[0];
}
/** The deed the base belongs on: a solid rock of hers, the one furthest along. */
export const homeRock = (game: Game): Deed | undefined =>
  game.deeds
    .filter((d) => rockUnder(d)?.solid && siteOf(d.site)!.near === game.world && (d.outpost || d.state !== 'empty'))
    .sort((a, b) => (b.base?.rooms.length ?? 0) - (a.base?.rooms.length ?? 0) || Number(!!b.outpost) - Number(!!a.outpost))[0];

/** A craft that is out holds up the next step: wait for it, or call it in. */
function waiting(game: Game): Step | undefined {
  const craft = game.craft.find((c) => c.away);
  if (!craft?.away) return;
  const left = hoursLeft(craft.away.until - game.at);
  if (!craft.away.task && game.story!.chapter > 5) {
    const text = 'Call ' + craft.name + ' in from ' + errandName(craft.away) + ' when we have enough ore. I want to look for rocks with her.';
    return { at: 'aboard', move: 'recall', pick: craft.away.site, text, lead: text };
  }
  const text = craft.name + ' is ' + (craft.away.task === 'core' ? 'drilling ' : craft.away.task ? 'surveying ' : 'digging at ') + errandName(craft.away) + ' for another ' + left + '.';
  return { at: 'aboard', text, lead: text };
}
/** What a craft of ours is out for and when she is done, for whoever has nothing else to do at the berth. */
export function craftOut(game: Game): string | undefined {
  const craft = game.craft.find((c) => c.away);
  if (!craft?.away) return;
  if (craft.away.task) return waiting({ ...game, craft: [craft] })!.text;
  return craft.name + ' is digging at ' + errandName(craft.away) + '. She’ll have all we can carry in ' + hoursLeft(lastTrip(game, craft) - game.at) + '. The Belt board can call her in sooner.';
}
const freed = (game: Game): Game => ({ ...game, at: game.busy!.until, busy: undefined });
/** Where Pip’s Skip ahead ends. When there is only more waiting after the unloading, with a drill or a rig at work, one skip covers both. */
export function pipStop(game: Game): PortStop | undefined {
  const stop = portStop(game);
  const past = game.busy?.until;
  if (!past || stop?.until !== past) return stop;
  const then = portStop(game, past);
  const next = then && ceresStep(freed(game));
  return next?.at === 'aboard' && !next.move ? { ...then!, past } : stop;
}
/** While all hands are on one thing nothing else can start, and the Belt board says for how long. */
export function busyStep(game: Game): Step | undefined {
  if (!game.busy || !game.story || game.story.chapter < 5 || !game.call) return;
  if (pipStop(game)?.past) return ceresStep(freed(game));
  const text = game.busy.what + '. That’s another ' + hoursLeft(game.busy.until - game.at) + '.';
  return { at: 'aboard', text, lead: text };
}
/** From an empty plot to a rock on paper. */
function prospect(game: Game): Step {
  const finds = findsAt(game, game.world).filter((f) => !f.filed);
  const cored = finds.find((f) => f.cored && f.rock.site && f.rock.solid);
  if (cored) {
    const fee = fileFee(cored.rock);
    if (fee > game.purse) return earn(game, fee, 'filing fee');
    const { name, site } = cored.rock;
    return {
      at: 'claims', pick: cored.id, text: fileHold(game, cored.id) ?? 'Under Finds, put ' + name + ' on paper for ' + cr(fee) + '. Then nobody else can.',
      lead: name + ' has ' + goodsNames[site!.ore].toLowerCase() + ' in it, and it’s one solid piece. Let’s file our claim for ' + cr(fee) + '.',
    };
  }
  const busy = craftFor(game, 'ceres', false).index < 0 ? waiting(game) : undefined;
  if (busy) return busy;
  const next = bestRock(finds.filter((f) => !f.cored && (surelySolid(f.rock) || f.rock.n === 1)));
  if (next) {
    if (!canDrill(game)) return drillFirst(game);
    const text = next.rock.name + ' turns once in ' + (next.rock.spin < 1 ? Math.round(next.rock.spin * 60) + ' minutes' : next.rock.spin + ' hours') + '. A heap of rubble would fly apart, so it’s one solid piece. Send the drill for a core.';
    return { at: 'aboard', move: 'core', pick: next.id, text, lead: 'Back aboard, Captain. ' + text };
  }
  const open = (['shallows', 'long-drift', 'kettle-dark'] as RegionId[]).find((id) => regions[id].near === game.world && !surveyHold(game, id));
  if (!open) return { at: 'aboard', text: 'Every region here is on the plot. Core what we have not cored yet, or try Vesta.', lead: 'I’d like another look at the plot, Captain. Back aboard, open Belt.' };
  const region = regions[open];
  const again = findsAt(game, game.world).length > 0;
  const text = (again ? 'Nothing on the plot is worth a base yet. Survey ' : 'Survey ') + region.name + ' with the Wren. ' + region.word + ' She’s back in ' + errandHours(game, 'survey', region) + ' h.';
  return { at: 'aboard', move: 'survey', pick: open, text, lead: again ? 'Nothing on the plot is worth a base yet. Let’s look at another region.' : 'The best rocks aren’t in the cabinet, Captain. Back aboard, open Belt and we’ll look for our own.' };
}
/** Parts for the next piece of work, or the work itself once they are in the hold. */
function work(game: Game, deed: Deed, kit: Kit, what: string, hold: string | undefined, move: Step['move'], text: string): Step {
  const lacks = missing(game, kit);
  const pods = kitPods(lacks);
  const name = siteOf(deed.site)!.name;
  if (pods) {
    const price = kitPrice(lacks);
    if (price > game.purse) return earn(game, price, what);
    if (pods > freePods(game)) return sale(game, [...ores, 'food'], 'We need the room for parts.') ?? { at: 'exchange', text: 'We need ' + pods + ' free pods for the parts.', lead: 'The hold is too full for the parts. Let’s sell something.' };
    return {
      at: 'yard', pick: 'parts', text: partsHold(game, kit) ?? 'Under Parts, buy what the ' + what + (what.endsWith('s') ? ' need: ' : ' needs: ') + kitWords(lacks) + '. ' + cr(price) + ' for all of it.',
      lead: 'For the ' + what + ' we lack ' + kitWords(lacks) + '. The outfitter has it for ' + cr(price) + '.',
    };
  }
  return { at: 'aboard', move, pick: deed.site, text: hold ?? text, lead: 'We have everything for the ' + what + '. Back aboard, open Belt and pick ' + name + '.' };
}
function settle(game: Game): Step | undefined {
  const deed = homeRock(game);
  if (!deed) return prospect(game);
  const { name } = siteOf(deed.site)!;
  if (!deed.outpost) return work(game, deed, RIG, 'rig', rigHold(game, deed.site), 'rig', 'Everything is aboard. Raise the rig on ' + name + ' and it digs while we get on with the shaft.');
  if (deed.outpost.ready > game.at) {
    const text = 'The rig stands on ' + name + ' in ' + hoursLeft(deed.outpost.ready - game.at) + '.';
    return { at: 'aboard', text, lead: text };
  }
  const now = cutting(deed);
  if (now) {
    // The drill needs nobody. The Wren can earn the first room in the meantime.
    const next = kitPrice(missing(game, rooms.vault.kit));
    const work = now.id === 'shaft' && next > game.purse ? earn(game, next, 'first room') : undefined;
    if (work && work.at !== 'jobs') return work;
    const text = 'The drill is on the ' + rooms[now.id].name.toLowerCase() + ' in ' + name + ' for another ' + hoursLeft(now.ready - game.at) + '. We can wait, or fly a job and come back.';
    return { at: 'aboard', text, lead: text };
  }
  if (!hasRoom(deed, 'shaft')) return work(game, deed, rooms.shaft.kit, 'shaft', roomHold(game, deed.site, 'shaft'), 'shaft', 'Cut the shaft in ' + name + '. ' + rooms.shaft.does);
  if (deed.base!.cut > 1) return;
  const room = firstRoom(game);
  return work(game, deed, rooms[room].kit, rooms[room].name.toLowerCase(), roomHold(game, deed.site, room), room, 'The shaft is open. Cut the ' + rooms[room].name.toLowerCase() + ' next. ' + rooms[room].does);
}
/** With a base of her own the captain picks the way. Pip only speaks up for ore that lies about. */
function keepStore(game: Game): Step | undefined {
  const full = game.deeds.find((d) => d.outpost && d.outpost.pods >= storeOf(d) && !collectHold(game, d.site));
  if (full) {
    const text = 'The store on ' + siteOf(full.site)!.name + ' is full, so the drill has stopped. Let’s bring the ore up.';
    return { at: 'aboard', move: 'fetch', pick: full.site, text, lead: text };
  }
  return game.craft.some((c) => c.away) ? undefined : sale(game, ores, 'Our own ore, from our own ground.');
}
/** The next step at Ceres, from the first claim to the first room, and what the base brings in after that. */
export function ceresStep(game: Game): Step | undefined {
  if (!told(game, 4, 8) || game.call?.town !== 'occator') return;
  if (game.story!.chapter === 8) return keepStore(game);
  const first = arrived(game) ?? (game.story!.chapter < 7 ? sale(game, ['food', 'machinery', 'filters', 'cells'], 'Everything is dear out here.') : undefined);
  if (first) return first;
  if (game.story!.chapter === 7) return settle(game);
  if (game.story!.chapter === 6) return prospect(game);
  // Chapter 5: a paper from the cabinet, a drill, and the first ore.
  if (!game.deeds.length && !game.tally.dug) {
    const cheap = listing(game).filter((s) => s.ring === 'ground' || s.ring === 'drift').sort((a, b) => claimBudget(game, b).left - claimBudget(game, a).left)[0];
    if (!cheap) return { at: 'claims', text: 'Nothing small in the cabinet today. It changes every six days.', lead: 'Let’s see what the claims office has.' };
    const { price, pack, left } = claimBudget(game, cheap);
    if (left < 0) {
      if (!game.tally.places.includes('claims')) return { at: 'claims', text: 'Even the smallest paper is ' + cr(price) + ' today.', lead: 'Let’s see what a claim costs at the claims office.' };
      // A rock nobody has filed costs a fee, not a price. Looking for one costs nothing.
      return game.purse >= (pack || 0) + ROCK_FEE ? prospect(game) : earn(game, price + pack, 'first claim');
    }
    return {
      at: 'claims', pick: cheap.id, text: cheap.name + ' is the one I’d buy: ' + goodsNames[cheap.ore].toLowerCase() + ' for ' + cr(price) + '. It leaves us ' + cr(left) + (pack ? ' after the drill pack.' : '.'),
      lead: 'The registrar has a small claim we can afford. Let’s look at the paper.',
    };
  }
  if (!game.tally.dug) {
    if (!canDrill(game)) return drillFirst(game);
    const busy = waiting(game);
    if (busy) return busy;
    const deed = game.deeds.find((d) => siteOf(d.site)?.near === 'ceres' && leftIn(game, d) > 0);
    if (!deed) return;
    const text = 'Send the Wren to ' + siteOf(deed.site)!.name + '. She brings two pods a trip and goes back until the hold is full.';
    return { at: 'aboard', move: 'dig', pick: deed.site, text, lead: 'The drill is fitted. Back aboard, open Belt and send the Wren to ' + siteOf(deed.site)!.name + '.' };
  }
  if (!game.tally.oreSold) return sale(game, ores, 'The first we ever dug.');
}
/** Pip at the counters of Occator Exchange. */
export const occatorAdvice = (game: Game, place: PlaceId | undefined) => shoreSay(ceresStep(game), place);

// ── Under way ──────────────────────────────────────────────────────────

/** What Pip says on the two long legs of the story. */
export function longLeg(game: Game, phase: Phase, target: string, left: number): string | undefined {
  const chapter = game.story?.chapter;
  const port = townOn(target);
  if (game.inPort || !port || !((chapter === 3 && target === 'mars') || (chapter === 4 && target === 'ceres'))) return;
  const days = hoursLeft(left);
  if (phase === 'braking' && left < 86_400) return 'Braking for ' + port.name + '. Junia has the berth. I’ll have the manifest ready.';
  if (phase === 'flipping') return 'We’re turning her round. From here the engines point at ' + port.worldName + ' and slow us down.';
  if (target === 'ceres' && (game.raids.au ?? 0) > 1.9) {
    const past = 'We’re past 1.9 AU and the patrols have turned back. ' + port.worldName + ' in ' + days + '. ';
    if (game.tally.shaken && game.raids.met < 0) return port.worldName + ' in ' + days + ', and nobody behind us any more. I’ve looked twice.';
    return past + (game.quiet || game.raids.met < 0 ? 'If anyone lights a drive behind us, I’ll say so.' : 'Out here they hunt by heat. We can run quiet, if the stores allow it.');
  }
  if (phase === 'braking') return 'Engines first, all the way down to ' + port.worldName + '. ' + days + ' to go.';
  if (phase === 'accelerating' || phase === 'coasting') return port.worldName + ' in ' + days + '. Fuel and stores both cover it. I checked again while you were asleep.';
}
