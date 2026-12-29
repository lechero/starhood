import type { Passage } from '../../engine/ship-ports';
import { captainOf, type Captain } from './captains';
import { buy, deliverPods, goodsNames, listPrice, ownPods, quoteBuy } from './goods';
import { acceptAboard, jobHold, payOf } from './jobs';
import { book, note } from './money';
import { privateTrust, priorityTrust, ranks, rememberRescue, rememberTrade } from './reputation';
import { duty, homePort, nextSupply } from './shipboard';
import { towns } from './towns';
import { cr, DAY, did, HOUR, no, pick, type CaptainMemory, type Did, type Game, type Hail, type HailKind, type Offer } from './types';

export const channels = {
  distress: { title: 'Distress call', trust: ranks[1].points, hours: 18 },
  urgent: { title: 'Urgent mission', trust: priorityTrust, hours: 12 },
  trade: { title: 'Exclusive deal', trust: privateTrust, hours: 36 },
};
export const hailEnd = (hail: Hail) => hail.at + channels[hail.kind].hours * HOUR;
const keyOf = (hail: Hail) => ['hail', hail.from, hail.at].join('-');
const tier = (trust: number): HailKind => trust >= privateTrust ? 'trade' : trust >= priorityTrust ? 'urgent' : 'distress';

// Open with the newest privilege, then cycle through the calls that captain can make.
function nextKind(memory: CaptainMemory): HailKind {
  const prior = memory.hailed;
  const best = tier(memory.trust);
  if (!prior || tier(prior.trust) !== best) return best;
  if (prior.kind === 'distress') return best;
  return prior.kind === 'trade' ? 'urgent' : 'distress';
}

/** The local relay delivers one call at a time. Never interrupt a burn, a story signal or a fight. */
export function receiveHail(game: Game, phase: string): Game {
  if (game.hail) {
    if (game.at < hailEnd(game.hail)) return game;
    const who = captainOf(game.hail.from);
    return note({ ...game, hail: undefined }, channels[game.hail.kind].title + ' closed without a penalty.', who?.name);
  }
  if (!game.contacts || !game.call || !game.inPort || game.busy || game.meeting || game.signal ||
      (phase !== 'parked' && phase !== 'arrived')) return game;
  let caller: Captain | undefined;
  let chosen: CaptainMemory | undefined;
  for (const [key, memory] of Object.entries(game.contacts)) {
    const prior = memory.hailed;
    if (prior && game.at - prior.at < 6 * HOUR) return game;
    if (memory.trust < channels.distress.trust) continue;
    if (prior && game.at - prior.at < 2 * DAY && tier(prior.trust) === tier(memory.trust)) continue;
    const who = captainOf(key);
    if (!who || who.ship.id !== game.world || game.jobs.some((j) => j.recipient === key)) continue;
    // A captain who hasn't called lately gets the line first.
    const last = prior?.at ?? -1;
    const other = chosen?.hailed?.at ?? -1;
    if (chosen && (last > other || (last === other && memory.at <= chosen.at))) continue;
    caller = who;
    chosen = memory;
  }
  if (!caller || !chosen) return game;
  const hail: Hail = { from: caller.to, at: game.at, kind: nextKind(chosen) };
  const hailed = { kind: hail.kind, at: game.at, trust: chosen.trust };
  const contacts = { ...game.contacts, [caller.to]: { ...chosen, hailed } };
  return note({ ...game, contacts, hail }, channels[hail.kind].title + ' from ' + caller.ship.name + '. Open Status to answer.', caller.name);
}

const damage: Record<Captain['bridge'], string> = {
  command: 'The flag deck is losing pressure', citadel: 'Our armoury airlock is leaking',
  cruiser: 'A coolant line burst under the guns', watch: 'The sensor mast tore a seal',
  tender: 'Our transfer collar split a seal', mining: 'A drill head punched through the bay wall',
  scout: 'A micrometeor came through our cabin roof', research: 'Our sample lock won’t seal',
  garden: 'The greenhouse is venting air', trawler: 'Our cold store has a cracked feed line',
  skimmer: 'A scoop ruptured the intake duct', kiln: 'A heat shield tore loose over the kiln',
  quarry: 'A loose slab breached the loading bay', separator: 'The centrifuge cracked its casing',
  salvage: 'A cutter nicked our pressure hull', slip: 'A tug scraped through the repair bay wall',
};

const tradePods = 2;
export const rescuePay = 260;
export const plateBonus = 90;

/** Only the caller, kind and clock are saved. Rebuild the same manifest and firm bid from those
 * terms, even after a restock or a change to the local market. */
export function incomingHail(game: Game) {
  const hail = game.hail;
  if (!hail || game.at < hail.at || game.at >= hailEnd(hail)) return;
  const captain = captainOf(hail.from);
  const memory = game.contacts?.[hail.from];
  if (!captain || !memory || memory.trust < channels[hail.kind].trust ||
      memory.hailed?.at !== hail.at || memory.hailed.kind !== hail.kind) return;
  const port = homePort(captain);
  const ship = captain.ship.name;
  const id = keyOf(hail);
  const common = { captain, id, port, ship, until: hailEnd(hail), accepted: !!hail.accepted };
  if (hail.kind === 'distress') {
    return { ...common, kind: hail.kind, pay: rescuePay,
      words: game.name + ', are you there? ' + damage[captain.bridge] + '. We need your crew on the other side of this hatch.' };
  }
  const available = towns[port].sells;
  const wanted = available.filter((item) => duty(captain).wants.some(([goods]) => goods === item));
  const goods = pick(wanted.length ? wanted : available, game.seed, id);
  const cargo = goodsNames[goods].toLowerCase();
  if (hail.kind === 'urgent') {
    const job: Offer = {
      id, title: 'Urgent · ' + goodsNames[goods] + ' for ' + ship, client: 'Capt. ' + captain.name,
      from: port, to: port, recipient: captain.to, goods, pods: 3, heads: 0, days: 1, pay: 640,
    };
    return { ...common, kind: hail.kind, job, pay: payOf(game, job),
      words: game.name + ', my courier missed the launch. I’ve left three sealed pods of ' + cargo + ' for you at ' +
        towns[port].name + '. Can you get them to me within a day?' };
  }
  const pay = 2 * tradePods * listPrice(port, goods)! + 180;
  const have = ownPods(game, goods);
  const need = Math.max(0, tradePods - have);
  const cost = need && game.call?.town === port ? quoteBuy(game, port, goods, need) : undefined;
  return { ...common, kind: hail.kind, goods, have, need, cost, pay, pods: tradePods,
    words: game.name + ', I’m holding this order just for you. Bring me two pods of ' + cargo +
      ' and I’ll pay ' + cr(pay) + ' for the pair. You can buy them at ' + towns[port].name + '.' };
}

export type IncomingHail = NonNullable<ReturnType<typeof incomingHail>>;

export function replyHold(game: Game, call: IncomingHail) {
  if (call.kind !== 'urgent') return;
  if (game.call?.town !== call.port || !game.inPort) return 'Return to ' + towns[call.port].name + ' to load.';
  if (game.busy) return 'Finish the current work first.';
  return jobHold(game, call.job);
}

export function answerHail(game: Game, id: string, accept: boolean): Did {
  const call = incomingHail(game);
  if (!call || call.id !== id) return no('That call is closed.');
  const closed = { ...game, hail: undefined };
  if (!accept) return did(note(closed, 'You passed on the ' + channels[call.kind].title.toLowerCase() + '.', call.captain.name), 'Understood. Safe flying.');
  if (call.accepted) return no('You’ve already answered.');
  const hold = replyHold(game, call);
  if (hold) return no(hold);
  if (call.kind === 'urgent') {
    const loaded = acceptAboard(closed, call.job);
    if ('no' in loaded) return loaded;
    return did(note(loaded.game, call.job.title + ' aboard. Hard dock within one day.', call.captain.name), loaded.say);
  }
  const reply = call.kind === 'trade' ? 'The order is yours.' : 'We’ll keep the collar clear for you.';
  return did(note({ ...game, hail: { ...game.hail!, accepted: true } }, reply, call.captain.name), reply);
}

export function supplyDeal(game: Game, id: string): Did {
  const call = incomingHail(game);
  if (!call || call.id !== id || !call.accepted || call.kind !== 'trade' || !call.cost || !game.inPort)
    return no('Check the order at the local exchange.');
  return buy(game, call.port, call.goods, call.need);
}

/** Settle only against the live collar and personal cargo, never freight held for a job. */
export function finishHail(game: Game, id: string, passage?: Passage, plate = false): Did {
  const call = incomingHail(game);
  if (!call || call.id !== id || !call.accepted || call.kind === 'urgent') return no('No open agreement.');
  const { captain, ship, pay } = call;
  if (game.inPort || game.call || game.world !== captain.ship.id ||
      passage?.state !== 'keeping' || !passage.hardDock || passage.to !== captain.to)
    return no('Hard dock with ' + ship + ' first.');
  if (game.busy) return no('Finish the current work first.');
  const closed = { ...game, hail: undefined };
  if (call.kind === 'trade') {
    if (call.need) return no('Bring two pods of your own ' + goodsNames[call.goods].toLowerCase() + '.');
    const sold = deliverPods(closed, ship, call.goods, call.pods, pay).next;
    const next = rememberTrade(sold, captain, call.goods, call.pods, false, nextSupply(game));
    const reply = 'Just as we agreed. Your ' + cr(pay) + ' is on the wire.';
    return did(note(next, reply, captain.name), reply);
  }
  if (plate && !game.bench.patches) return no('You have no spare plate.');
  const amount = pay + (plate ? plateBonus : 0);
  const bench = plate ? { ...game.bench, patches: game.bench.patches - 1 } : game.bench;
  const busy = { until: game.at + (plate ? 0.25 : 1.5) * HOUR, what: 'Emergency repairs on ' + ship };
  const paid = book({ ...closed, busy, bench }, 'Repair', 'Emergency repairs on ' + ship, amount);
  const reply = 'Pressure’s holding. You got us home, ' + game.name + '. I’ve sent ' + cr(amount) + '.';
  return did(note(rememberRescue(paid, captain), reply, captain.name), reply);
}
