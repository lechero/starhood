import { goodsNames } from './goods';
import { WINDOW_DAYS, acceptAboard, allowed, jobHold, jobSpace, podRate } from './jobs';
import { grounded, guestsAt, type Guest } from './lounge';
import { note, short } from './money';
import { owners, type OwnerId, type StationOwner } from './owners';
import { jointJob, sharesOf, visitorStanding } from './partners';
import { ranks } from './reputation';
import { PATROLLED_AU } from './raiders';
import { towns, typicalDays } from './towns';
import { cr, DAY, dayOf, daysOf, did, no, pick, roll, type Did, type Game, type GoodsId, type Offer, type Partner, type TownId } from './types';
import { sheet } from './upgrades';
import { flagOf, stationNamed, townAt, visitorHulls, type Flag } from './visitors';

// Joint contracts: loads too big, or too well known, for one small ship. We
// sign for the whole of it and put down the bond. The captains we ask along
// carry their part and keep their share, and what is left of the price is ours.

export type JointKind = 'relief' | 'plant' | 'sealed' | 'bulk';
export interface Posting {
  id: string;
  kind: JointKind;
  title: string;
  owner: StationOwner;
  from: TownId;
  to: TownId;
  goods: GoodsId;
  /** The whole load, and the guns the client wants to see beside it. */
  pods: number;
  guns: number;
  price: number;
  bond: number;
  days: number;
  /** How long a crossing takes, for the terms. */
  crossing: number;
  /** When it comes off the table. */
  until: number;
}

/** What we carry ourselves at least: whoever signs, flies some of it. */
export const OWN_LEAST = 4;
/** The days a courier saves by running ahead to book the berth. */
export const RUNNER_DAYS = 4;

const kinds: Partial<Record<GoodsId, JointKind>> = {
  food: 'relief', filters: 'relief', ice: 'relief', machinery: 'plant', cells: 'plant', ceramics: 'plant', optics: 'sealed', pgm: 'sealed', 'iron-nickel': 'sealed',
};
const titles: Record<JointKind, (goods: string, to: string) => string> = {
  relief: (goods, to) => 'Relief for ' + to + ' · ' + goods,
  plant: (goods, to) => 'A whole plant for ' + to + ' · ' + goods,
  sealed: (goods, to) => 'Sealed cargo for ' + to + ' · ' + goods,
  bulk: (goods, to) => 'The big order for ' + to + ' · ' + goods,
};
/** Which owner puts up a contract beside the station's own. */
const houses: OwnerId[] = ['meridian', 'selene', 'occator', 'halden', 'earth-accord', 'mars-commonwealth'];
const round50 = (n: number) => Math.round(n / 50) * 50;

const windowOf = (at: number) => Math.floor(dayOf(at) / WINDOW_DAYS);

function posting(game: Game, station: string, n: number): Posting | undefined {
  const scene = stationNamed(station);
  if (!scene) return;
  const from = scene.town;
  const window = windowOf(game.at);
  const seed = [game.seed, 'joint', station, window, n] as const;
  const wants = (to: TownId, goods: GoodsId) => towns[to].wants.includes(goods);
  const near = towns[from].lanes, far = towns[from].far ?? [];
  const routes = (list: TownId[]) => towns[from].sells.flatMap((goods) => list.filter((to) => wants(to, goods)).map((to) => ({ goods, to })));
  // The first is on a regular lane, and the second may be for a port further out.
  const list = n && roll(...seed, 'far') < 0.4 && routes(far).length ? routes(far) : routes(near);
  if (!list.length) return;
  const { goods, to } = pick(list, ...seed, 'route');
  const crossing = typicalDays(from, to, game, window * WINDOW_DAYS * DAY);
  const kind = kinds[goods] ?? 'bulk';
  const wild = Math.max(towns[from].au, towns[to].au) > PATROLLED_AU;
  const pods = n ? 40 + Math.floor(roll(...seed, 'pods') * 17) : 26 + Math.floor(roll(...seed, 'pods') * 13);
  const guns = (wild ? 3 : 0) + (kind === 'sealed' ? 2 : 0) + (n && !wild ? 2 : 0) + (wild && kind !== 'sealed' ? n : 0);
  const price = round50(pods * podRate(crossing) * 1.32 + guns * (130 + 24 * crossing));
  return {
    id: ['joint', window, station.replace('station/', '').replace('/', '-'), n].join('-') + '-' + to,
    kind, title: titles[kind](goodsNames[goods], towns[to].name),
    owner: n ? owners[pick(houses, ...seed, 'house')] : scene.owner,
    from, to, goods, pods, guns, price, bond: Math.max(100, round50(price * 0.14)),
    days: allowed(crossing), crossing, until: (window + 1) * WINDOW_DAYS * DAY,
  };
}
/** The contracts on the big table: two for as long as the window of the boards runs. */
export const postings = (game: Game, station: string): Posting[] =>
  [0, 1].flatMap((n) => posting(game, station, n) ?? []).filter((p) => !game.taken.includes(p.id) && !game.jobs.some((j) => j.id === p.id));

// ── Who comes along ────────────────────────────────────────────────────

/** Houses that do not sign for each other. A captain who trusts us goes anyway, for more. */
const rivals: [OwnerId, OwnerId][] = [
  ['earth-accord', 'mars-commonwealth'], ['halden', 'occator'], ['ironvale', 'freehold'],
  ['earth-accord', 'freehold'], ['mars-commonwealth', 'freehold'], ['meridian', 'ishtar'],
];
export const rivalOf = (flag: Flag, owner: OwnerId) => rivals.some(([a, b]) => (flag === a && owner === b) || (flag === b && owner === a));
const TRUSTED = ranks[2].points;

export interface Ask {
  guest: Guest;
  pods: number;
  guns: number;
  share: number;
  /** Why they will not come. */
  hold?: string;
  /** What moved the price, for the card. */
  why: string[];
}
/** What a captain at the berths wants for coming along on this one. */
export function askOf(game: Game, p: Posting, guest: Guest): Ask {
  const { visitor, berth } = guest;
  const { pods, guns } = visitorHulls[berth];
  const { index, points } = visitorStanding(game, visitor.id);
  const why: string[] = [];
  let rate = [1, 0.95, 0.88, 0.8][index];
  if (index) why.push(ranks[index].name);
  if (townAt(guest.other) === p.to && p.from !== p.to) {
    rate *= 0.75;
    why.push('Bound there anyway');
  }
  if (visitor.flag === p.owner.id) {
    rate *= 0.9;
    why.push('Same house');
  }
  const rival = visitor.flag !== 'independent' && rivalOf(visitor.flag, p.owner.id);
  if (rival) {
    rate *= 1.2;
    why.push('Rival house');
  }
  const work = pods * podRate(p.crossing) + guns * (90 + 16 * p.crossing) + (berth === 'courier' ? 60 + 9 * p.crossing : 0);
  const hold = guest.withUs ? 'Already flying with you.'
    : grounded(guest) ? 'Grounded. ' + visitor.ship + ' is not fit to sail.'
    : rival && points < TRUSTED ? flagOf(visitor.flag).name + ' does not sign for ' + p.owner.name + '. Earn Trusted standing first.'
    : undefined;
  return { guest, pods, guns, share: Math.max(80, Math.round((work * rate) / 10) * 10), hold, why };
}
export const asks = (game: Game, station: string, p: Posting) => guestsAt(game, station).map((guest) => askOf(game, p, guest));

export interface Team {
  partners: Ask[];
  /** What the ships of the team can carry and shoot with, ours counted. */
  pods: number;
  guns: number;
  /** What we load ourselves. */
  own: number;
  ownGuns: number;
  shares: number;
  /** What is left for us, with the bond apart. */
  net: number;
  days: number;
  hold?: string;
}
/** A team as it stands: what it can do, what it costs, and the one thing that is still missing. */
export function teamFor(game: Game, station: string, p: Posting, ids: readonly string[]): Team {
  const partners = asks(game, station, p).filter((a) => ids.includes(a.guest.visitor.id));
  const theirs = partners.reduce((n, a) => n + a.pods, 0);
  const space = Math.max(0, jobSpace(game).pods);
  const own = Math.max(OWN_LEAST, Math.min(space, p.pods - theirs));
  const ownGuns = sheet(game).mounts;
  const guns = ownGuns + partners.reduce((n, a) => n + a.guns, 0);
  const pods = theirs + Math.min(space, Math.max(own, space));
  const shares = sharesOf(partners);
  const net = p.price - shares;
  const missing = short(game, p.bond);
  const hold = jointJob(game) ? 'You have a joint contract in hand. Bring that one in first.'
    : !partners.length ? 'Ask somebody along. No one ship carries this.'
    : partners.find((a) => a.hold)?.hold
    ?? (space < OWN_LEAST ? 'Keep ' + OWN_LEAST + ' pods free in your own hold.'
    : theirs + own < p.pods ? 'Room for ' + (p.pods - theirs - own) + ' more pods is missing.'
    : guns < p.guns ? (p.guns - guns === 1 ? 'One more gun is' : p.guns - guns + ' more guns are') + ' missing.'
    : net <= 0 ? 'Their shares eat the whole price.'
    : missing ? 'The bond is ' + cr(p.bond) + ', and you are ' + cr(missing) + ' short.'
    : game.busy && game.busy.until > game.at ? 'Finish the work under way first.'
    : jobHold(game, offerOf(p, station, partners, own, net)));
  return { partners, pods, guns, own, ownGuns, shares, net, days: daysFor(p, partners), hold };
}
/** The team that leaves us the most, or nobody when this port cannot fill the contract today. */
export function bestTeam(game: Game, station: string, p: Posting): string[] | undefined {
  const free = asks(game, station, p).filter((a) => !a.hold).map((a) => a.guest.visitor.id);
  const teams = free.reduce<string[][]>((all, id) => [...all, ...all.map((team) => [...team, id])], [[]]);
  return teams.map((ids) => ({ ids, team: teamFor(game, station, p, ids) }))
    .filter(({ team }) => !team.hold).sort((a, b) => b.team.net - a.team.net)[0]?.ids;
}
const daysFor = (p: Posting, partners: Ask[]) => p.days + (partners.some((a) => a.guest.berth === 'courier') ? RUNNER_DAYS : 0);

function offerOf(p: Posting, station: string, team: Ask[], own: number, net: number): Offer {
  const partners: Partner[] = team.map(({ guest: { visitor }, pods, guns, share }) => ({ id: visitor.id, name: visitor.name, ship: visitor.ship, pods, guns, share }));
  return {
    id: p.id, title: p.title, client: p.owner.name, from: p.from, to: p.to, goods: p.goods, pods: own, heads: 0,
    pay: net, days: daysFor(p, team), bond: p.bond, joint: { station, pods: p.pods, price: p.price, partners },
  };
}

/** Sign for the whole load. The bond is paid, our part comes aboard, and the partners wait at their berths. */
export function signJoint(game: Game, station: string, id: string, ids: readonly string[]): Did {
  if (game.call?.town !== stationNamed(station)?.town) return no('Joint contracts are signed in the Lounge.');
  // The terms are read again from the table and the timetable, never from the page.
  const p = postings(game, station).find((x) => x.id === id);
  if (!p) return no('That contract is off the table.');
  const team = teamFor(game, station, p, ids);
  if (team.partners.length !== ids.length) return no('Somebody has cast off. Ask around again.');
  if (team.hold) return no(team.hold);
  const signed = acceptAboard(game, offerOf(p, station, team.partners, team.own, team.net));
  if ('no' in signed) return signed;
  const names = team.partners.map((a) => a.guest.visitor.ship);
  const crew = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : names[0];
  const words = crew + (names.length > 1 ? ' fly' : ' flies') + ' with you to ' + towns[p.to].name + '. ' + team.own + ' pods come aboard ' + game.name +
    '. Hand over at the job board within ' + daysOf(team.days) + ' for ' + cr(team.net) + ' and the bond.';
  return did(note(signed.game, 'Joint contract signed: ' + p.title + ', with ' + crew + '.'), words);
}
