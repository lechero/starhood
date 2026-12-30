import { callers, captainOf, type Captain } from './captains';
import { fares } from './fares';
import { haggle } from './crew';
import { deliverPods, freePods, goodsNames, listPrice, ownPods, purchasePods, quoteSell } from './goods';
import { acceptAboard, jobHold, WINDOW_DAYS } from './jobs';
import { note } from './money';
import { towns } from './towns';
import { cr, DAY, dayOf, did, no, pick, roll, type Did, type Game, type GoodsId, type Offer, type Rumour, type TownId } from './types';
import { sheet } from './upgrades';
import { hullQuote, mendHull } from './yard';

type Lot = [goods: GoodsId, unit: number, pods: number];
type Assignment = [title: string, brief: string, goods: GoodsId, pods: number, party?: 'engineers' | 'survey' | 'officer'];
interface Duty {
  stock: Lot[];
  wants: Lot[];
  workshop?: { rate: number; ceiling: number };
  work: [local: Assignment, crossing: Assignment];
  pitch: string;
}

// Orders are from the visitor's perspective. Each ship has its own limited
// supply and demand, even when two ships have the same duty.
const duties: Record<Captain['bridge'], Duty> = {
  command: {
    stock: [['machinery', 168, 5], ['metals', 129, 6]],
    wants: [['food', 122, 8], ['propellant', 105, 6]],
    workshop: { rate: 11, ceiling: 0.8 },
    work: [
      ['Escort the relief officer', 'My relief officer has missed two shuttles. Can you get them and the watch recorder to the station?', 'machinery', 1, 'officer'],
      ['Replace the orbital guard’s rangefinders', 'The other watch is flying blind on one flank. Take these new rangefinders across before their next drill.', 'machinery', 6],
    ],
    pitch: 'We’ve got parts to spare. I need fresh stores before the next watch takes the line.',
  },
  citadel: {
    stock: [['metals', 117, 9], ['machinery', 174, 4]],
    wants: [['pgm', 2480, 2], ['ice', 205, 8]],
    workshop: { rate: 10, ceiling: 0.9 },
    work: [
      ['Return the cracked armour plates', 'Our inspection turned up hairline cracks. The station foundry wants the plates back in one piece.', 'metals', 6],
      ['Take the armourers to the lunar slips', 'Two of my best armourers have a date with a lunar dry dock. Their crates travel with them.', 'metals', 4, 'engineers'],
    ],
    pitch: 'Our forges are running warm. Bring ice for the cooling loops or platinum for the firing contacts.',
  },
  cruiser: {
    stock: [['propellant', 89, 8], ['machinery', 177, 6]],
    wants: [['metals', 165, 6], ['food', 132, 7]],
    workshop: { rate: 12, ceiling: 0.65 },
    work: [
      ['Deliver the gunnery recorder', 'A shot went wide on the range. Get these recorders to the inquiry before the next exercise.', 'machinery', 2],
      ['Carry sealed plasma cells', 'The patrol on the other side needs fresh cells. Keep the seals intact and the crates well clear of heat.', 'propellant', 8],
    ],
    pitch: 'We stripped a reserve launch for parts. The mess would trade the lot for fresh food.',
  },
  watch: {
    stock: [['machinery', 156, 3], ['food', 94, 4]],
    wants: [['metals', 169, 5], ['propellant', 112, 6]],
    work: [
      ['Take the damaged sensor array ashore', 'That gap on the display is a dead panel. The instrument shop wants to see exactly what hit it.', 'machinery', 3],
      ['Deliver the far-side listening buoys', 'The far-side team has a launch window coming up. I need these five buoys there before it closes.', 'machinery', 5],
    ],
    pitch: 'We need clean metal for the sensor sail. The spare receivers are yours if you have room.',
  },
  tender: {
    stock: [['propellant', 65, 12], ['ice', 99, 9]],
    wants: [['machinery', 225, 7], ['food', 125, 9]],
    workshop: { rate: 9, ceiling: 1 },
    work: [
      ['Restock the rescue launches', 'Two rescue launches came back on vapour. Can you run these flasks down to their crews?', 'propellant', 5],
      ['Carry reserve flasks across the Moon lane', 'The next convoy has drawn down its reserve. Take ten sealed flasks across and get the dockmaster’s signature.', 'propellant', 10],
    ],
    pitch: 'These flasks are sealed freight. If you want fuel in your own tank, ask for a fuel transfer.',
  },
  mining: {
    stock: [['iron-nickel', 189, 10], ['ice', 87, 8]],
    wants: [['machinery', 258, 8], ['food', 144, 10]],
    workshop: { rate: 7, ceiling: 1 },
    work: [
      ['Bring the assay cores to the lab', 'We struck a seam that fooled both scanners. Run these four cores to the lab and let them settle the bet.', 'iron-nickel', 4],
      ['Move the cutter crew and their samples', 'Two cutters found a curious vein. Can you take them and their samples to the lunar assay office?', 'iron-nickel', 7, 'engineers'],
    ],
    pitch: 'Fresh off the cutter this shift. We’re short of drill heads and anything green the crew can eat.',
  },
  scout: {
    stock: [['food', 86, 4], ['propellant', 72, 4]],
    wants: [['ice', 211, 3], ['machinery', 239, 3]],
    work: [
      ['Bring the mapping crew home', 'My cabin seats two. Three surveyors and their rocks need a lift back to the station. See my problem?', 'basalt', 2, 'survey'],
      ['Rush the crater samples to the survey office', 'These four cores show the same impact from different angles. The survey team across the lane wants the whole set.', 'basalt', 4],
    ],
    pitch: 'Two seats and a tiny locker. I can swap a few pods before we head out again.',
  },
  research: {
    stock: [['hydrate', 108, 6], ['food', 79, 5]],
    wants: [['basalt', 112, 5], ['ice', 214, 4]],
    work: [
      ['Take the seed vault ashore', 'Our seedlings have outgrown the lab. The station nursery has three beds waiting for them.', 'food', 3],
      ['Deliver frozen cultures to the lunar lab', 'The cultures are ready for a lunar trial. Give my survey team a berth and keep the sample cases cold.', 'hydrate', 5, 'survey'],
    ],
    pitch: 'Our greenhouse can spare a harvest. I’ll pay for clean ice or a few pods of untouched basalt.',
  },
};

export const duty = (captain: Captain) => duties[captain.bridge];
export const homePort = (captain: Captain): TownId => captain.ship.id === 'moon' ? 'shackleton' : 'highport';
const period = (game: Game) => Math.floor(dayOf(game.at) / WINDOW_DAYS);
export const nextSupply = (game: Game) => (period(game) + 1) * WINDOW_DAYS * DAY;
export const shipGoods = (captain: Captain) => [...duty(captain).stock, ...duty(captain).wants].map(([goods]) => goods);
const filled = (game: Game) => game.shipOrders?.period === period(game) ? game.shipOrders.filled : {};

export function tradeQuote(game: Game, captain: Captain, goods: GoodsId) {
  const { stock, wants } = duty(captain);
  const sale = stock.find(([id]) => goods === id);
  const order = sale ?? wants.find(([id]) => goods === id);
  if (!order) return;
  const key = captain.to + '/' + goods;
  const price = Math.round(order[1] * (1 + (sale ? -1 : 1) * haggle(game)));
  const left = Math.max(0, order[2] - (filled(game)[key] ?? 0));
  const space = sale ? freePods(game) : ownPods(game, goods);
  const limit = Math.max(0, Math.min(left, space, sale ? Math.floor(game.purse / price) : Infinity));
  const reason = !left ? (sale ? 'Sold out' : 'Order filled')
    : !space ? (sale ? 'Hold full' : 'None to sell')
    : !limit ? 'Short of credits' : undefined;
  return { key, price, left, limit, buy: !!sale, reason };
}

export function tradePods(game: Game, captain: Captain, goods: GoodsId, pods: number): Did {
  const q = tradeQuote(game, captain, goods);
  if (!q) return no('We have no order for that cargo.');
  if (!Number.isInteger(pods) || pods < 1 || pods > q.limit) return no(q.reason ?? 'Check the number of pods.');
  const total = pods * q.price;
  const next = q.buy
    ? purchasePods(game, captain.ship.name, goods, pods, total)
    : deliverPods(game, captain.ship.name, goods, pods, total).next;
  const orders = filled(game);
  const shipOrders = { period: period(game), filled: { ...orders, [q.key]: (orders[q.key] ?? 0) + pods } };
  const quantity = pods + (pods === 1 ? ' pod' : ' pods') + ' of ' + goodsNames[goods].toLowerCase();
  return did({ ...next, shipOrders }, quantity + (q.buy ? ' aboard. Paid ' : ' received. You earned ') + cr(total) + '.');
}

export function workshopQuote(game: Game, captain: Captain) {
  const shop = duty(captain).workshop;
  if (!shop) return;
  const ceiling = Math.floor(sheet(game).hullPoints * shop.ceiling);
  return { ...hullQuote(game, shop.rate, ceiling - game.hull), ceiling };
}

export function shipRepair(game: Game, captain: Captain): Did {
  const q = workshopQuote(game, captain);
  if (!q) return no('We have no repair slip aboard.');
  if (!q.worn) return no('Your hull is sound.');
  if (game.hull >= q.ceiling) return no('You need a full repair slip for the rest.');
  if (!q.points) return no('You need ' + cr(q.rate) + ' for one point of hull.');
  if (game.busy) return no('Finish the work under way first.');
  return did(mendHull(game, captain.ship.name, q), 'We restored ' + q.points + ' hull points for ' + cr(q.cost) + '.');
}

/** A local dispatch and a longer crossing alternate at each ship. The id
 * follows the ordinary board period so accept, cancel and reload agree. */
const route = (game: Game, captain: Captain) =>
  (period(game) + Math.floor(roll(game.seed, captain.to, 'route') * 2)) % 2;

export const briefing = (game: Game, captain: Captain) => duty(captain).work[route(game, captain)][1];

export function mission(game: Game, captain: Captain): Offer {
  const from = homePort(captain);
  const crossing = route(game, captain);
  const to = crossing ? (from === 'highport' ? 'shackleton' : 'highport') : from;
  const [title, , goods, pods, party] = duty(captain).work[crossing];
  const heads = party === 'officer' ? 1 : party === 'survey' ? 3 : party ? 2 : 0;
  return {
    id: 'fleet-' + period(game) + '-' + captain.to, title, from, to, goods, pods, party, heads,
    client: 'Capt. ' + captain.name + ' · ' + captain.ship.name,
    days: crossing ? 4 : 2,
    pay: (crossing ? 565 : 245) + pods * 24 + heads * 75,
  };
}

export type Run = 'cargo' | 'passengers' | 'port';

// A recipient has a reason for calling. Match cargo to that ship’s needs,
// and passengers to its duty. Sister ships always have separate chart keys.
const transfers = {
  command: ['officer', 'relieve the watch'],
  citadel: ['clerk', 'audit the armoury'],
  cruiser: ['engineers', 'realign the plasma mounts'],
  watch: ['engineers', 'patch the sensor sail'],
  tender: ['engineers', 'replace the transfer seals'],
  mining: ['miners', 'start the next cutting shift'],
  scout: ['clerk', 'collect the survey plates'],
  research: ['survey', 'map the next landing site'],
} as const;

export function captainOffer(game: Game, captain: Captain, run: Run, crossing: boolean): Offer {
  if (run === 'port') return mission(game, captain);
  const from = homePort(captain);
  const to = crossing ? (from === 'highport' ? 'shackleton' : 'highport') : from;
  const id = ['dispatch', period(game), captain.to, run, to].join('-');
  const targets = callers.filter((other) => homePort(other) === to && other.to !== captain.to);
  const inventory = duty(captain).stock;
  const requests = targets.flatMap((other) => duty(other).wants.map(([item]) => ({ other, item })));
  const matches = requests.filter(({ item }) => inventory.some(([goods]) => goods === item));
  const order = pick(matches.length ? matches : requests, game.seed, id);
  const receiver = run === 'cargo' ? order.other : pick(targets, game.seed, id, 'crew');
  const party = run === 'passengers' ? transfers[receiver.bridge][0] : undefined;
  const heads = party ? fares[party].heads[0] : 0;
  const goods = party ? (party === 'engineers' ? 'machinery' : undefined) : order.item;
  const pods = party ? (goods ? 2 : 0) : 3 + Math.floor(roll(game.seed, id, 'count') * 5);
  const cargo = party ? fares[party].name : goodsNames[order.item];
  return {
    id, from, to, recipient: receiver.to, party, heads, goods, pods,
    title: cargo + ' for ' + receiver.ship.name,
    client: 'Capt. ' + captain.name + ' · ' + captain.ship.name,
    days: crossing ? 4 : 2,
    pay: (crossing ? 630 : 260) + 32 * pods + 94 * heads,
  };
}

export function dispatchBrief(offer: Offer) {
  const who = captainOf(offer.recipient)!;
  const request = offer.party
    ? 'My people need a lift to ' + who.ship.name + ' to ' + transfers[who.bridge][1] + '.'
    : who.ship.name + ' needs ' + goodsNames[offer.goods!].toLowerCase() + '. We have the shipment ready.';
  return request + ' Hard dock and hand over to Captain ' + who.name + '.';
}

export function missionHold(game: Game, offer: Offer) {
  if (game.jobs.some((j) => j.id === offer.id)) return 'Already aboard';
  if (game.taken.includes(offer.id)) return 'This assignment is closed';
  if (game.busy) return 'Finish the work under way first.';
  return jobHold(game, offer);
}

export function signMission(game: Game, captain: Captain, id: string): Did {
  // Rebuild terms from the current posting instead of accepting a UI quote.
  const offer = id.startsWith('dispatch-')
    ? (['cargo', 'passengers'] as const).flatMap((run) =>
      [false, true].map((crossing) => captainOffer(game, captain, run, crossing))).find((job) => job.id === id)
    : mission(game, captain);
  if (!offer || offer.id !== id) return no('That posting has expired.');
  const hold = missionHold(game, offer);
  if (hold) return no(hold);
  const taken = acceptAboard(game, offer);
  if ('no' in taken) return taken;
  const recipient = captainOf(offer.recipient);
  const words = recipient
    ? 'All aboard. Hard dock with ' + recipient.ship.name + ' and hand over to Captain ' + recipient.name + ' within ' + offer.days + ' days.'
    : 'All loaded. Hand over the cargo at the job board in ' + towns[offer.to].name + ' within ' + offer.days + ' days.';
  return did(note(taken.game, words, captain.name), words);
}

type Topic = 'ship' | 'port';
const leadId = (game: Game, captain: Captain, kind: Topic) => [kind, captain.to, period(game)].join(':');
export const heardAboard = (game: Game, captain: Captain, kind: Topic) =>
  game.rumours.find((r) => r.id === leadId(game, captain, kind));

/** Point to another buyer for a pod on sale here. Quotes are dated,
 * since the crew's bargaining skill and exchange prices can change. */
export function askAround(game: Game, captain: Captain, kind: Topic): Did {
  const prior = heardAboard(game, captain, kind);
  if (prior) return did(game, prior.text);
  const id = leadId(game, captain, kind);
  const seed = [game.seed, id] as const;
  const stock = duty(captain).stock;
  let text: string;
  let target: string;
  if (kind === 'ship') {
    const others = callers.filter((other) => other.ship.id === captain.ship.id && other.to !== captain.to);
    const slip = others.find((c) => c.bridge === 'tender');
    const leads = others.flatMap((other) => duty(other).wants.flatMap(([goods]) => {
      const q = tradeQuote(game, other, goods)!;
      return q.left ? [{ other, goods, price: q.price }] : [];
    }));
    const match = leads.filter((lead) => stock.some(([goods]) => lead.goods === goods));
    const lead = pick(match.length ? match : leads, ...seed);
    if (slip && !duty(captain).workshop && game.hull < sheet(game).hullPoints) {
      target = slip.to;
      text = 'Captain ' + slip.name + ' has a full slip on ' + slip.ship.name + '. They charge ' + cr(duty(slip).workshop!.rate) + ' a point. Look for the tender in our orbit.';
    } else if (lead) {
      const { other, goods, price } = lead;
      target = other.to;
      text = 'Captain ' + other.name + ' on ' + other.ship.name + ' was offering ' + cr(price) + ' a pod for ' + goodsNames[goods].toLowerCase() + '. Find them in ' + (other.ship.id === 'earth' ? 'Earth' : 'lunar') + ' orbit.';
    } else {
      const tender = callers.find((other) => other.to !== captain.to && other.bridge === 'tender')!;
      target = tender.to;
      text = tender.ship.name + ' has a full repair slip in ' + (tender.ship.id === 'earth' ? 'Earth' : 'lunar') + ' orbit. Ask Captain ' + tender.name + ' for a quote.';
    }
  } else {
    const ports: TownId[] = ['highport', 'shackleton', 'phobos-yard', 'occator'];
    const routes = stock.flatMap(([goods, price]) => ports
      .filter((town) => towns[town].wants.includes(goods) && listPrice(town, goods)! > price)
      .map((town) => ({ town, goods })));
    const { town, goods } = pick(routes, ...seed);
    target = town;
    const bid = quoteSell(game, town, goods, 1)!;
    text = towns[town].name + ' quoted ' + cr(bid) + ' a pod for ' + goodsNames[goods].toLowerCase() +
      '. The price ' + (bid > tradeQuote(game, captain, goods)!.price ? 'beats ours. Check the cost of the crossing.' : 'has slipped. I’d wait before buying here.');
  }
  const rumour: Rumour = { id, kind: 'price', lead: kind, target, source: captain.ship.name, text, town: homePort(captain), heard: game.at, until: nextSupply(game) };
  const rumours = [rumour, ...game.rumours.filter((r) => r.until > game.at)].slice(0, 30);
  return did(note({ ...game, rumours }, text, captain.name), text);
}
