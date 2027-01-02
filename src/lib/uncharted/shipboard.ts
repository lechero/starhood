import { unitOf } from '../../engine/capital-table';
import { addRumour } from './bar';
import { fares } from './fares';
import { duties } from './fleet-orders';
import { callers, captainOf, orbitName, type Captain } from './captains';
import { haggle, startingCrew, wagesPerDay } from './crew';
import { deliverPods, freePods, goodsNames, ownPods, purchasePods, quoteSell, shipPrice } from './goods';
import { acceptAboard, allowed, headRate, jobHold, passageExpenses, podRate, WINDOW_DAYS } from './jobs';
import { note } from './money';
import { privatePremium, rememberTrade, standing } from './reputation';
import { magpie } from './ship';
import { townOn, towns, typicalBurn, typicalDays } from './towns';
import { daysOf, cr, DAY, dayOf, did, no, pick, roll, townIds, type Did, type Game, type GoodsId, type Offer, type Rumour, type TownId } from './types';
import { sheet } from './upgrades';
import { hullQuote, mendHull } from './yard';
import { talkedOf } from './far-ports';

export const duty = (captain: Captain) => duties[unitOf(captain.ship)] ?? duties[captain.bridge];
export const homePort = (captain: Captain): TownId => townOn(captain.ship.id)!.id;
const period = (game: Game) => Math.floor(dayOf(game.at) / WINDOW_DAYS);
export const nextSupply = (game: Game) => (period(game) + 1) * WINDOW_DAYS * DAY;
export const shipGoods = (captain: Captain) => [...duty(captain).stock, ...duty(captain).wants].map(([goods]) => goods);
export const localTender = (captain: Captain) => callers.find((other) => other.ship.id === captain.ship.id && (other.bridge === 'tender' || other.bridge === 'slip'))!;
const filled = (game: Game) => game.shipOrders?.period === period(game) ? game.shipOrders.filled : {};

export function tradeQuote(game: Game, captain: Captain, goods: GoodsId) {
  const { stock, wants } = duty(captain);
  const sale = stock.find(([id]) => goods === id);
  const order = sale ?? wants.find(([id]) => goods === id);
  if (!order) return;
  const key = captain.to + '/' + goods;
  const normal = Math.round(shipPrice(game, homePort(captain), goods, order[1]) * (1 + (sale ? -1 : 1) * haggle(game)));
  const rate = standing(game, captain).rank.rate;
  const personal = Math.round(normal * (1 + (sale ? -rate : rate) / 100));
  // One introduction per buyer and item is enough. Never stack referrals.
  const premium = !sale && game.rumours.some((r) => r.target === captain.to && r.premium === goods && r.until > game.at);
  const price = premium ? privateBid(personal) : personal;
  const left = Math.max(0, order[2] - (filled(game)[key] ?? 0));
  const space = sale ? freePods(game) : ownPods(game, goods);
  const limit = Math.max(0, Math.min(left, space, sale ? Math.floor(game.purse / price) : Infinity));
  const reason = !left ? (sale ? 'Sold out' : 'Order filled')
    : !space ? (sale ? 'Hold full' : 'None to sell')
    : !limit ? 'Short of credits' : undefined;
  return { key, price, normal, premium, left, limit, buy: !!sale, reason };
}

/** A referred buyer recognises the caller and honours the introduction while the order is open. */
export function introduction(game: Game, captain: Captain) {
  const lead = game.rumours.find((r) => r.premium && r.target === captain.to && r.until > game.at &&
    tradeQuote(game, captain, r.premium)?.left);
  if (!lead?.premium) return;
  const sponsor = captainOf(lead.id.split(':')[1]);
  if (sponsor) return game.name + '! Captain ' + sponsor.name + ' put in a word for you. I’ll pay ' +
    privatePremium + '% extra for your ' + goodsNames[lead.premium].toLowerCase() + ' until resupply.';
}

/** A pod carried under charter takes up the same order as one from our own hold. */
export function fillOrder(game: Game, key: string, pods: number): Game {
  const orders = filled(game);
  return { ...game, shipOrders: { period: period(game), filled: { ...orders, [key]: (orders[key] ?? 0) + pods } } };
}

export function tradePods(game: Game, captain: Captain, goods: GoodsId, pods: number): Did {
  const q = tradeQuote(game, captain, goods);
  if (!q) return no('We have no order for that cargo.');
  if (!Number.isInteger(pods) || pods < 1 || pods > q.limit) return no(q.reason ?? 'Check the number of pods.');
  const total = pods * q.price;
  const next = q.buy
    ? purchasePods(game, captain.ship.name, goods, pods, total)
    : deliverPods(game, captain.ship.name, goods, pods, total).next;
  const quantity = pods + (pods === 1 ? ' pod' : ' pods') + ' of ' + goodsNames[goods].toLowerCase();
  const traded = rememberTrade(fillOrder(next, q.key, pods), captain, goods, pods, q.buy, nextSupply(game));
  return did(traded, quantity + (q.buy ? ' aboard. Paid ' : ' received. You earned ') + cr(total) + '.');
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

const crew = startingCrew();
/** Alternate local work and a crossing. Check the entire posting window
 * against a laden Magpie so the same ship offers the same job after a reload. */
function route(game: Game, captain: Captain) {
  if ((period(game) + Math.floor(roll(game.seed, captain.to, 'route') * 2)) % 2 === 0) return 0;
  const to = duty(captain).destination;
  if (!to) return 1;
  const from = homePort(captain);
  for (let day = 0; day <= WINDOW_DAYS; day++) {
    const at = (period(game) * WINDOW_DAYS + day) * DAY;
    if (typicalDays(from, to, game, at) > magpie.provisionsDays || typicalBurn(from, to, game, at) > 1) return 0;
  }
  return 1;
}

export const briefing = (game: Game, captain: Captain) => duty(captain).work[route(game, captain)][1];

export function mission(game: Game, captain: Captain): Offer {
  const from = homePort(captain);
  const crossing = route(game, captain);
  const lane = duty(captain).destination;
  const to = crossing ? lane ?? (from === 'highport' ? 'shackleton' : 'highport') : from;
  const [title, , goods, pods, party] = duty(captain).work[crossing];
  const heads = party === 'officer' ? 1 : party === 'survey' ? 3 : party ? 2 : 0;
  // Keep the original inner patrol rates. Regional captains cover at least
  // a standard crew's expenses and berth, regardless of whom the player hires.
  let days = crossing ? 4 : 2;
  let pay = (crossing ? 565 : 245) + pods * 24 + heads * 75;
  if (crossing && lane) {
    const at = period(game) * WINDOW_DAYS * DAY;
    const duration = typicalDays(from, to, game, at);
    const kilos = typicalBurn(from, to, game, at) * magpie.tankKg;
    const { fuel, wages, provisions } = passageExpenses(from, duration, kilos, wagesPerDay({ crew }), crew.length + 1 + heads);
    const freight = pods * podRate(duration) + (party ? heads * headRate(fares[party], duration) : 0);
    days = allowed(duration);
    pay = Math.max(Math.round(freight), fuel + wages + provisions + towns[to].berthFee + 300);
  }
  return {
    id: 'fleet-' + period(game) + '-' + captain.to, issuer: captain.to, title, from, to, goods, pods, party, heads,
    client: 'Capt. ' + captain.name + ' · ' + captain.ship.name,
    days, pay,
  };
}

export type Run = 'cargo' | 'passengers' | 'port' | 'priority';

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
  garden: ['engineers', 'restart the hydroponics loop'],
  trawler: ['clerk', 'check the cold stores'],
  skimmer: ['survey', 'sample the upper atmosphere'],
  kiln: ['engineers', 'realign the mirrors'],
  quarry: ['miners', 'relieve the quarry crew'],
  separator: ['engineers', 'calibrate the centrifuges'],
  salvage: ['survey', 'chart a wreck'],
  slip: ['engineers', 'inspect the pressure hulls'],
} as const;

export function captainOffer(game: Game, captain: Captain, run: Run, crossing: boolean): Offer {
  if (run === 'port') return mission(game, captain);
  const from = homePort(captain);
  const to = crossing && from === 'highport' ? 'shackleton' : crossing && from === 'shackleton' ? 'highport' : from;
  crossing = to !== from;
  const id = ['dispatch', period(game), captain.to, run, to].join('-');
  const targets = callers.filter((other) => homePort(other) === to && other.to !== captain.to);
  const inventory = duty(captain).stock;
  const requests = targets.flatMap((other) => duty(other).wants.map(([item]) => ({ other, item })));
  const matches = requests.filter(({ item }) => inventory.some(([goods]) => goods === item));
  const order = pick(matches.length ? matches : requests, game.seed, id);
  const receiver = run === 'cargo' ? order.other : pick(targets, game.seed, id, 'crew');
  const priority = run === 'priority';
  const party = run === 'cargo' ? undefined : transfers[receiver.bridge][0];
  const heads = party ? fares[party].heads[0] : 0;
  const goods = !party ? order.item : priority ? duty(receiver).wants[0][0] : party === 'engineers' ? 'machinery' : undefined;
  const pods = priority ? 5 : party ? (goods ? 2 : 0) : 3 + Math.floor(roll(game.seed, id, 'count') * 5);
  const cargo = party ? fares[party].name : goodsNames[order.item];
  return {
    id, from, to, issuer: captain.to, recipient: receiver.to, priority, party, heads, goods, pods,
    title: (priority ? 'Priority · ' : '') + cargo + ' for ' + receiver.ship.name,
    client: 'Capt. ' + captain.name + ' · ' + captain.ship.name,
    days: (crossing ? 4 : 2) - (priority ? 1 : 0),
    pay: Math.round(((crossing ? 630 : 260) + 32 * pods + 94 * heads) * (priority ? 1.5 : 1)),
  };
}

export function dispatchBrief(offer: Offer) {
  const who = captainOf(offer.recipient)!;
  if (offer.priority) return 'I saved this one for you. ' +
    'Get my people and their supplies to ' + who.ship.name + ' a day faster and I’ll pay time and a half.';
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
    ? (['cargo', 'passengers', 'priority'] as const).flatMap((run) =>
      [false, true].map((crossing) => captainOffer(game, captain, run, crossing))).find((job) => job.id === id)
    : mission(game, captain);
  if (!offer || offer.id !== id) return no('That posting has expired.');
  const hold = missionHold(game, offer);
  if (hold) return no(hold);
  const taken = acceptAboard(game, offer);
  if ('no' in taken) return taken;
  const recipient = captainOf(offer.recipient);
  const words = recipient
    ? 'All aboard. Hard dock with ' + recipient.ship.name + ' and hand over to Captain ' + recipient.name + ' within ' + daysOf(offer.days) + '.'
    : 'All loaded. Hand over the cargo at the job board in ' + towns[offer.to].name + ' within ' + daysOf(offer.days) + '.';
  return did(note(taken.game, words, captain.name), words);
}

export type Topic = 'ship' | 'port' | 'private';
const privateBid = (price: number) => Math.round(price * (1 + privatePremium / 100));
const leadId = (game: Game, captain: Captain, kind: Topic) => [kind, captain.to, period(game)].join(':');
export const heardAboard = (game: Game, captain: Captain, kind: Topic) =>
  game.rumours.find((r) => r.id === leadId(game, captain, kind));

/** Point to another buyer for a pod on sale here. Quotes are dated,
 * since the crew's bargaining skill and exchange prices can change. */
export function askAround(game: Game, captain: Captain, kind: Topic): Did {
  if (kind === 'private' && !standing(game, captain).privateLead) return no('Only a Confidant can ask for a private lead.');
  const prior = heardAboard(game, captain, kind);
  if (prior) return did(game, prior.text);
  const id = leadId(game, captain, kind);
  const seed = [game.seed, id] as const;
  const stock = duty(captain).stock.map(([goods]) => ({ goods, ...tradeQuote(game, captain, goods)! }));
  const available = stock.filter((q) => q.left > 0);
  let text: string;
  let target: string | undefined;
  let premium: GoodsId | undefined;
  if (kind === 'ship' || kind === 'private') {
    const others = callers.filter((other) => other.ship.id === captain.ship.id && other.to !== captain.to);
    const slip = localTender(captain);
    const leads = others.flatMap((other) => duty(other).wants.flatMap(([goods]) => {
      const q = tradeQuote(game, other, goods)!;
      return q.left ? [{ other, goods, price: q.price }] : [];
    }));
    const match = leads.filter((lead) => available.some(({ goods }) => lead.goods === goods) || ownPods(game, lead.goods));
    const lead = pick(match.length ? match : leads, ...seed);
    if (kind === 'private') {
      if (!lead) return no('My contacts have filled their orders. Come back after the supply run.');
      const { other, goods } = lead;
      target = other.to;
      premium = goods;
      const bid = tradeQuote(game, other, goods)!;
      const price = bid.premium ? bid.price : privateBid(bid.price);
      text = 'Keep this between us, ' + game.name + '. Captain ' + other.name + ' on ' + other.ship.name +
        ' will pay you ' + privatePremium + '% extra for ' + goodsNames[goods].toLowerCase() + ' until resupply. ' +
        cr(price) + ' per pod, up to ' + bid.left + ' while the order lasts.';
    } else if (!duty(captain).workshop && game.hull < sheet(game).hullPoints) {
      target = slip.to;
      text = 'Captain ' + slip.name + ' has a full slip on ' + slip.ship.name + '. They charge ' + cr(duty(slip).workshop!.rate) + ' a point. Look for the full slip in our orbit.';
    } else if (lead) {
      const { other, goods, price } = lead;
      target = other.to;
      text = 'Captain ' + other.name + ' on ' + other.ship.name + ' was offering ' + cr(price) + ' a pod for ' + goodsNames[goods].toLowerCase() + '. Find them in ' + orbitName(other.ship.id) + ' orbit.';
    } else {
      text = 'The local buyers have filled their orders. Ask again after the next supply run.';
    }
  } else {
    // Use the same one-pod bid as the station counter, including the crew's
    // bargaining skill and the effect of cargo already sold there.
    const routes = (available.length ? available : stock).flatMap(({ goods, price }) => talkedOf(game).flatMap((town) => {
      const bid = quoteSell(game, town, goods, 1);
      return bid === undefined ? [] : [{ town, goods, bid, price }];
    }));
    const profitable = routes.filter((r) => r.bid > r.price);
    const lanes = towns[homePort(captain)].lanes;
    const nearby = profitable.filter((r) => lanes.includes(r.town));
    const { town, goods, bid, price } = pick(nearby.length ? nearby : profitable.length ? profitable : routes, ...seed);
    target = town;
    text = towns[town].name + ' quoted ' + cr(bid) + ' a pod for ' + goodsNames[goods].toLowerCase() +
      '. ' + (!available.length ? 'We’re sold out until the next supply run.'
        : bid > price ? 'That beats our price. Check the cost of the crossing.' : 'The price has slipped. I’d wait before buying here.');
  }
  const rumour: Rumour = { id, kind: 'price', lead: kind === 'port' ? 'port' : 'ship', target, premium, source: captain.ship.name, text, town: homePort(captain), heard: game.at, until: nextSupply(game) };
  const rumours = addRumour(game, rumour);
  return did(note({ ...game, rumours }, text, captain.name), text);
}
