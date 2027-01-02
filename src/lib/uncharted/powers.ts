import { ownerAt, ownerIds, owners, type OwnerId } from './owners';
import { townIds, type GoodsId, type TownId } from './types';

// Who the powers are: what each of them lives on, what it is short of, whom it
// gets on with, who speaks for it, and what it does for a company it trusts.
// Words and numbers only. What they think of us is in `powers-standing.ts`.

/** What a power can do for a company. `by` is what the usual sum is multiplied with. */
export const favourKinds = ['berth', 'clerk', 'fuel', 'tanks', 'risk', 'rocks', 'yard', 'haste', 'ground', 'fares', 'lane', 'escort', 'assay', 'price', 'pick'] as const;
export type FavourKind = (typeof favourKinds)[number];
export interface Favour {
  kind: FavourKind;
  by: number;
  say: string;
}
export interface Envoy {
  id: string;
  name: string;
  role: string;
  /** What is said to a company it has had enough of, one it knows, and one it trusts. */
  cold: string;
  known: string;
  trusted: string;
}
export interface Power {
  id: OwnerId;
  /** The name as people say it in a sentence. */
  called: string;
  /** Who they are, in one breath. */
  is: string;
  livesOn: string;
  /** What it has too little of. A pod of this counts double. */
  short: GoodsId[];
  friends: OwnerId[];
  foe?: OwnerId;
  envoy: Envoy;
  /** What is waiting at Trusted, and what comes on top for a partner. */
  trusted: Favour;
  partner: Favour;
  /** What a company pays for being in its bad books, where that is not the usual clerk. */
  sour?: Favour;
  /** Where its buyers sit while it has no port we can call at. */
  desk?: TownId;
}

export const powers: Record<OwnerId, Power> = {
  'earth-accord': {
    id: 'earth-accord', called: 'the Accord',
    is: 'Nine billion people, one Assembly, and a form for everything.',
    livesOn: 'Chips, tools and taxes', short: ['metals', 'ceramics', 'filters'],
    friends: ['selene', 'meridian'], foe: 'mars-commonwealth',
    envoy: { id: 'hadiza-fairweather', name: 'Hadiza Fairweather', role: 'Secretary for supply',
      cold: 'Your file is open on my desk, Captain. I had hoped to close it.',
      known: 'We pay what we said, when we said. Somebody has to fill in the form first.',
      trusted: 'Your name goes through the Assembly without a question. Do you know how rare that is?' },
    trusted: { kind: 'berth', by: 0.5, say: 'Half the docking fee at Highport and Terminator' },
    partner: { kind: 'clerk', by: 0, say: 'No clerk keeps a share of what our lines trade there' },
  },
  'mars-commonwealth': {
    id: 'mars-commonwealth', called: 'the Commonwealth',
    is: 'Forty domes that left home, and will not be told when to open a window.',
    livesOn: 'Food and filters, grown under glass', short: ['ice', 'ammonia', 'machinery'],
    friends: ['occator', 'jovian'], foe: 'earth-accord',
    envoy: { id: 'torvald-nakagawa', name: 'Torvald Nakagawa', role: 'Minister of water',
      cold: 'We remember who sold to whom, Captain. It is a dry planet, and a long evening.',
      known: 'Bring water and we talk. Bring ammonia and we sing.',
      trusted: 'The slip at Phobos is yours when you need it. I moved a frigate for you.' },
    trusted: { kind: 'haste', by: 0.5, say: 'A slot at Phobos Yard: a refit there takes half the days' },
    partner: { kind: 'yard', by: 0.8, say: 'And it costs a fifth less' },
  },
  selene: {
    id: 'selene', called: 'Selene',
    is: 'The company that is the Moon. It sells the fuel and builds the ships, and would like both bills paid.',
    livesOn: 'Propellant and new hulls', short: ['food', 'electronics', 'hydrate'],
    friends: ['earth-accord'], foe: 'ishtar',
    envoy: { id: 'anneke-sorrentino', name: 'Anneke Sorrentino', role: 'Director of the slips',
      cold: 'We build for customers. I am told you used to be one.',
      known: 'Fuel, hull, keys. You would be surprised how many come for only one of them.',
      trusted: 'I kept one back for you. Nobody has sat in the chair yet.' },
    trusted: { kind: 'fuel', by: 0.5, say: 'Our lines fuel at Shackleton for half' },
    partner: { kind: 'pick', by: 1, say: 'First pick of a hull: each dealer keeps one back for us that is nearly new' },
  },
  meridian: {
    id: 'meridian', called: 'Meridian',
    is: 'Liners that leave on the minute, with a band in the second-class lounge.',
    livesOn: 'Tickets', short: ['filters', 'plastics'],
    friends: ['earth-accord', 'ironvale'], foe: 'longline', desk: 'highport',
    envoy: { id: 'oriel-castagna', name: 'Oriel Castagna', role: 'Commodore of the line',
      cold: 'You take our passengers, Captain, and you have no band.',
      known: 'We fly to where people want to be. If you fly to where they have to be, we can share a timetable.',
      trusted: 'Our counters sell your tickets now. Do try to leave on time.' },
    trusted: { kind: 'fares', by: 1.15, say: 'Its counters sell our tickets: fares are 15% higher' },
    partner: { kind: 'fares', by: 1.3, say: 'Fares are 30% higher' },
    sour: { kind: 'fares', by: 0.85, say: 'Its counters warn people off: our fares are 15% lower' },
  },
  halden: {
    id: 'halden', called: 'Halden',
    is: 'Three shifts on two worlds of metal. It digs, it ships, and it reads the small print.',
    livesOn: 'Ore, metals and glass', short: ['food', 'machinery', 'medicine'],
    friends: ['earth-accord'], foe: 'occator',
    envoy: { id: 'brannock-steyn', name: 'Brannock Steyn', role: 'Chief of shafts',
      cold: 'That was our ground, whatever the paper says. I walked it.',
      known: 'Nine hundred people and one baker. Bring flour and I will find you the time.',
      trusted: 'I have marked the seams we will never get to. Better you than anybody else.' },
    trusted: { kind: 'ground', by: 0.85, say: 'Claims near Vesta and Psyche for 15% less' },
    partner: { kind: 'clerk', by: 0, say: 'No clerk keeps a share at Rheasilvia or Psyche Deep' },
  },
  occator: {
    id: 'occator', called: 'the Water Company',
    is: 'It sells water to both sides of every quarrel, and has not lost one yet.',
    livesOn: 'Ice, and the fuel made of it', short: ['machinery', 'food', 'filters'],
    friends: ['mars-commonwealth'], foe: 'halden',
    envoy: { id: 'idris-bello', name: 'Idris Bello', role: 'Head of sales',
      cold: 'We sell water to everybody, Captain. To some of them more slowly.',
      known: 'Ice I have. Anything that was ever warm, I buy.',
      trusted: 'The clerks have a list of who pays no share here. It is a short list. You are on it, or nearly.' },
    trusted: { kind: 'ground', by: 0.85, say: 'Claims on Ceres and round it for 15% less' },
    partner: { kind: 'clerk', by: 0, say: 'No clerk keeps a share at Occator Exchange' },
  },
  ironvale: {
    id: 'ironvale', called: 'Ironvale',
    is: 'Cutters for hire. It keeps the raiders off, and would be lost without them.',
    livesOn: 'Fear, by the month', short: ['cells', 'electronics'],
    friends: ['meridian'], foe: 'freehold', desk: 'phobos-yard',
    envoy: { id: 'ulrike-quist', name: 'Ulrike Quist', role: 'Captain of contracts',
      cold: 'You drink with the people we are paid to shoot at. It makes the accounts untidy.',
      known: 'You can fly without us. Most people do it once.',
      trusted: 'My crews ask for your ships. You feed them, I hear.' },
    trusted: { kind: 'escort', by: 0.5, say: 'A cutter beside a ship of ours costs half' },
    partner: { kind: 'escort', by: 0, say: 'A cutter beside a ship of ours costs nothing' },
    sour: { kind: 'escort', by: 1.5, say: 'A cutter costs half as much again' },
  },
  ishtar: {
    id: 'ishtar', called: 'the co-op',
    is: 'A raft above the clouds of Venus, where the price of a hose is put to the vote.',
    livesOn: 'Propellant, filters and plastics, out of thin air', short: ['machinery', 'metals', 'ice'],
    friends: ['freehold'], foe: 'selene',
    envoy: { id: 'tove-adeleke', name: 'Tove Adeleke', role: 'Speaker of the raft, this month',
      cold: 'It went to a vote. I am sorry. I voted for you, if it helps.',
      known: 'Nobody is in charge here. That is why it takes so long, and why it holds.',
      trusted: 'Carried, with two against. They are always against.' },
    trusted: { kind: 'price', by: 1.08, say: 'It pays our lines 8% more for what it is short of' },
    partner: { kind: 'price', by: 1.15, say: 'It pays 15% more' },
  },
  freehold: {
    id: 'freehold', called: 'the Freehold',
    is: 'A port with no flag. Everybody there has left something, and nobody asks what.',
    livesOn: 'Wrecks, and no questions', short: ['medicine', 'electronics', 'cells'],
    friends: ['ishtar'], foe: 'ironvale',
    envoy: { id: 'keziah-marrable', name: 'Keziah Marrable', role: 'Keeps the book of who owes whom',
      cold: 'I have you down in the long column. It is a long winter out here.',
      known: 'No names. I have yours, but I have not written it down.',
      trusted: 'I had a word with some people about your ships. They were very understanding.' },
    trusted: { kind: 'risk', by: 0.5, say: 'Raiders come half as often for our lines' },
    partner: { kind: 'risk', by: 0.2, say: 'Raiders come a fifth as often' },
  },
  jovian: {
    id: 'jovian', called: 'the League',
    is: 'The moons of Jupiter under one roof, and everybody under it in a lead vest.',
    livesOn: 'Helium out of the clouds, and heavy ice', short: ['machinery', 'food', 'sheet'],
    friends: ['mars-commonwealth'], foe: 'titan-assembly', desk: 'occator',
    envoy: { id: 'ansgar-olufemi', name: 'Ansgar Olufemi', role: 'Tribune of the moons',
      cold: 'We are far away, Captain. It is easy not to hear you.',
      known: 'There is a planet outside my window that fills it. You stop complaining about the rent.',
      trusted: 'I told the tanker crews that you are one of ours. They will not take your money for the first hose.' },
    trusted: { kind: 'tanks', by: 0.85, say: 'Its tankers serve us: fuel for all our lines is 15% cheaper' },
    partner: { kind: 'tanks', by: 0.7, say: 'Fuel for all our lines is 30% cheaper' },
  },
  'titan-assembly': {
    id: 'titan-assembly', called: 'the Assembly',
    is: 'The only other world with weather. They hold their meetings outdoors, in coats.',
    livesOn: 'Nitrogen, and tar by the lake', short: ['medicine', 'glass', 'drones'],
    friends: ['longline'], foe: 'jovian', desk: 'occator',
    envoy: { id: 'solveig-anand', name: 'Solveig Anand', role: 'Voice of the Assembly',
      cold: 'It rains here, Captain. We are used to being let down.',
      known: 'We have seas and no swimmers, and air and no breath. What we lack fits in a hold.',
      trusted: 'The children drew your ships. One of them has wings. Do not correct it.' },
    trusted: { kind: 'price', by: 1.1, say: 'Its buyers pay our lines 10% more for what it is short of' },
    partner: { kind: 'price', by: 1.2, say: 'They pay 20% more' },
  },
  longline: {
    id: 'longline', called: 'Longline',
    is: 'The freight line past Saturn. Its crews sign on single and come home grandparents.',
    livesOn: 'Long hauls nobody else would quote for', short: ['cells', 'electronics', 'food'],
    friends: ['titan-assembly'], foe: 'meridian', desk: 'rheasilvia',
    envoy: { id: 'farrow-vanterpool', name: 'Farrow Vanterpool', role: 'Line captain, ashore for now',
      cold: 'Out past Saturn you have one reputation, and it gets there before you.',
      known: 'People ask what we do all day. We arrive, Captain. It just takes a while.',
      trusted: 'These are our own courses. Burn a little earlier, and trust the second number.' },
    trusted: { kind: 'lane', by: 0.95, say: 'Its charts: every leg to the belt or past it takes 5% fewer days' },
    partner: { kind: 'lane', by: 0.9, say: 'Every such leg takes 10% fewer days' },
  },
  'far-wardens': {
    id: 'far-wardens', called: 'the Wardens',
    is: 'They keep the last lights on, out where the Sun is only a star. Nobody asked them to.',
    livesOn: 'What ships leave them', short: ['medicine', 'cells', 'ice'],
    friends: ['freehold', 'longline'], desk: 'pallas-freehold',
    envoy: { id: 'hollis-amundrud', name: 'Hollis Amundrud', role: 'Keeper of the last light',
      cold: 'The light is on for you as well. It is only that nobody will come to the door.',
      known: 'It is quiet here. You would like it for a week.',
      trusted: 'We have surveys older than your company. Take them. They only gather frost.' },
    trusted: { kind: 'assay', by: 0, say: 'Their old surveys: an assay costs nothing' },
    partner: { kind: 'rocks', by: 0.5, say: 'They watch our rocks: raiders come half as often on the way there' },
  },
};
export const powerList = ownerIds.map((id) => powers[id]);
export const isPower = (id: string | undefined): id is OwnerId => !!id && (ownerIds as readonly string[]).includes(id);
export const nameOf = (id: OwnerId) => owners[id].name;
/** For the start of a sentence. */
export const Called = (id: OwnerId) => powers[id].called[0].toUpperCase() + powers[id].called.slice(1);

// ── Where they are ─────────────────────────────────────────────────────

let homes: Partial<Record<OwnerId, TownId[]>> | undefined;
/** The ports that fly its flag. One without a port yet has a desk at somebody else’s. */
export function homesOf(id: OwnerId): TownId[] {
  homes ??= Object.fromEntries(ownerIds.map((power) => [power, townIds.filter((town) => ownerAt(town).id === power)]));
  return homes[id]!;
}
/** Where its people buy: its own ports, or that desk. */
export const buysAt = (id: OwnerId): TownId[] => (homesOf(id).length ? homesOf(id) : powers[id].desk ? [powers[id].desk] : []);
/** The powers that have a desk at a port of another. */
export const desksAt = (town: TownId): OwnerId[] => ownerIds.filter((id) => !homesOf(id).length && powers[id].desk === town);
export const shortOf = (id: OwnerId, goods: GoodsId) => powers[id].short.includes(goods);
/** Whose ground a claim is on, by the world it is near. */
export const groundOf = (near: string | undefined): OwnerId | undefined =>
  near === 'ceres' ? 'occator' : near === 'vesta' || near === 'psyche' ? 'halden' : near === 'pallas' ? 'freehold' : undefined;
/** The ports Meridian flies to. A liner of ours between two of them takes its passengers. */
export const meridianPorts: readonly TownId[] = ['highport', 'shackleton', 'phobos-yard', 'ishtar'];
export const meridianSay = 'Highport, Shackleton, Phobos Yard and Ishtar';

// ── The people inside ──────────────────────────────────────────────────
// Neither government is of one mind. A company that is trusted can stand with
// one of three, and sell to it for more. The other two remember for a year.

export interface Member {
  id: string;
  of: OwnerId;
  name: string;
  is: string;
  /** What it buys from us for a tenth more, at the ports of the power. */
  wants: GoodsId[];
}
export const MEMBER_PAYS = 1.1;
export const members: Member[] = [
  { id: 'deltas', of: 'earth-accord', name: 'The Deltas', is: 'River countries behind high dikes. They feed half the ground, and count every filter.', wants: ['filters', 'plastics', 'ceramics'] },
  { id: 'northern-yards', of: 'earth-accord', name: 'The Northern Yards', is: 'Steel, cranes and a long memory. They built the first plate of the Ring.', wants: ['metals', 'iron-nickel', 'sections', 'alloy'] },
  { id: 'sunbelt', of: 'earth-accord', name: 'The Sunbelt', is: 'Deserts under glass, and the lights of every city. They buy whatever makes a current.', wants: ['sheet', 'deuterium', 'cobalt'] },
  { id: 'hellas', of: 'mars-commonwealth', name: 'Hellas Basin', is: 'The low ground, where the air is thickest and the tomatoes are best.', wants: ['ammonia', 'ice', 'glass'] },
  { id: 'deep-domes', of: 'mars-commonwealth', name: 'The Deep Domes', is: 'Towns in the canyon wall. Old, crowded, and the first to cough.', wants: ['medicine', 'drones', 'plastics'] },
  { id: 'lift-foot', of: 'mars-commonwealth', name: 'Lift Foot', is: 'The town under the lift. Everything Mars buys stops there first, and so does some of the money.', wants: ['cells', 'metals', 'sections'] },
];
export const membersOf = (id: OwnerId) => members.filter((m) => m.of === id);
export const memberOf = (id: string | undefined) => members.find((m) => m.id === id);
