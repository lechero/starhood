import { note } from './money';
import { cr, roll, DAY, HOUR, type FareId, type Game, type PlaceId, type RumourKind, type TownId } from './types';
import { towns, type KeeperId } from './towns';

// Every line a person says on /uncharted, and every line the log writes,
// grouped by who speaks, so the tone is one and a translator can find them.
//
// The rules of a line:
// - One or two sentences, 140 characters at most.
// - A number is a real number of the game, put in through a slot: {time}.
// - It adds the person. It does not read out what the screen shows beside it.
// - Each person has one habit of speech, written above their lines, and keeps it.
// - Nobody here, and nothing they say, comes from another game, book or film.

// ── Slots and the picker ───────────────────────────────────────────────

export type Facts = Readonly<Record<string, string | number | undefined>>;
export type Seed = string | number | readonly (string | number)[];
type Lines = readonly string[];

const SLOT = /\{(\w+)\}/g;
const given = (facts: Facts, slot: string) => facts[slot] !== undefined && facts[slot] !== '';
const whole = (pattern: string, facts: Facts) => [...pattern.matchAll(SLOT)].every((m) => given(facts, m[1]));
const put = (pattern: string, facts: Facts) => pattern.replace(SLOT, (_, slot: string) => String(facts[slot]));

/**
 * Fill the slots of a pattern with the facts. A sentence that needs a fact
 * nobody gave is left out, so a brace is never printed. What is left may be
 * nothing: the picker then says another line.
 */
export function fill(pattern: string, facts: Facts = {}): string {
  if (whole(pattern, facts)) return put(pattern, facts);
  return pattern
    .split(/(?<=[.?!])\s+/)
    .filter((sentence) => whole(sentence, facts))
    .map((sentence) => put(sentence, facts))
    .join(' ');
}

const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Whether a line that was said came from this pattern, whatever facts filled it. */
export const cameFrom = (pattern: string, line: string) =>
  new RegExp('^' + pattern.split(/\{\w+\}/).map(literal).join('[^]*') + '$').test(line);

/**
 * One line of a set, drawn by the seed. A pattern with all its facts comes
 * before one that had to leave a sentence out. What was said last (one line,
 * or several with the latest first) is not said again while the set has
 * another. `plain` is said when no pattern of the set can be filled at all.
 */
export function choose(lines: Lines, facts: Facts = {}, seed: Seed = 0, last?: string | readonly string[], plain = ''): string {
  const ready = lines.filter((line) => whole(line, facts));
  const pool = ready.length ? ready : lines.filter((line) => fill(line, facts));
  if (!pool.length) return plain;
  // A keeper's answer may carry its figure on a second line: only the words count.
  const lately = (last === undefined ? [] : typeof last === 'string' ? [last] : last).map((line) => line.split('\n')[0]);
  const unsaid = pool.filter((pattern) => !lately.some((line) => cameFrom(pattern, line)));
  const others = pool.filter((pattern) => !lately.length || !cameFrom(pattern, lately[0]));
  const from = unsaid.length ? unsaid : others.length ? others : pool;
  const parts = ([] as (string | number)[]).concat(seed);
  return fill(from[Math.floor(roll(...parts) * from.length)], facts);
}

/** The hour on the voyage clock as a harbour office writes it: 06:40. */
export function clock(at: number) {
  const minutes = Math.floor((((at % DAY) + DAY) % DAY) / 60);
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
}

// ── The keepers ────────────────────────────────────────────────────────
//
// Three greetings each, and one line for each result of each command of
// their place. The figure of a result (what was bought, what it cost) is not
// in these lines: the rule that made it says it, and the screen shows it.

/** What can come of a command in each place. */
export const results = {
  harbour: ['fuel', 'stores', 'berth', 'wages', 'renamed', 'full', 'short', 'unpaid'],
  exchange: ['bought', 'sold', 'full', 'short', 'none'],
  yard: ['repaired', 'sound', 'upgraded', 'done', 'bigger', 'drill', 'craft', 'craftSold', 'cradles', 'short'],
  bar: ['round', 'nothing', 'enough', 'hired', 'noBunk', 'letGo', 'short'],
  jobs: ['taken', 'loaded', 'paid', 'tipped', 'late', 'givenBack', 'dropped'],
  claims: ['paper', 'assay', 'above', 'assayed', 'claim', 'back', 'empty', 'gone', 'limit', 'short'],
} as const satisfies Record<PlaceId, readonly string[]>;
export type Result<P extends PlaceId = PlaceId> = (typeof results)[P][number];

type Greetings = readonly [string, string, string];
/** A keeper of a place: greetings, and a line for every result there but the ones that cannot happen at their port. */
type Keeper<P extends PlaceId, Not extends string = never> = { greet: Greetings } & {
  [K in P]: Record<Exclude<Result<K>, Not>, Lines>;
};

// Odile Brandt, harbour master of Highport.
// Habit: she puts things in order. "This first, Captain. Then that."
const odile: Keeper<'harbour'> = {
  greet: [
    'Papers first, Captain. Then whatever you came for.',
    'Sit down first, Captain. Then tell me where you found a Magpie. I have not signed for one in years.',
    'Sign the pier book first, Captain. Then ask. I answer in the order people sign.',
  ],
  harbour: {
    fuel: ['Hose off first, Captain. Then you may sign for it.'],
    stores: ['Count the crates first, Captain. Then sign for them.'],
    berth: ['The berth first, as it should be. Then the rest of your day, Captain.'],
    wages: ['Crew first, Captain. Then everything else. You will do well.'],
    renamed: ['A new name first, Captain. Then a new line in my book. She is entered.'],
    full: ['Look at what she holds first, Captain. Then ask me again.'],
    short: ['Find the money first, Captain. Then come back to this counter.'],
    unpaid: ['The berth first, Captain. Then the lines come off.'],
  },
};

// Mateus "Tin" Aguiar, barkeeper at Highport.
// Habit: he reads faces. Everybody "has the look of" something.
const tin: Keeper<'bar'> = {
  greet: [
    'You have the look of somebody who has just bought a ship.',
    'You have the look of a captain with a question. Sit anywhere that is not the liner crews’ table.',
    'You have the look of somebody counting rounds. I count them too, and I stop before you do.',
  ],
  bar: {
    round: ['You have the look of somebody who can use this.'],
    nothing: ['You have the look of somebody who has heard it all. Today that is true. Keep your money.'],
    enough: ['You have the look of somebody who has heard enough for one call. So have I.'],
    hired: ['That one has the look of somebody who stays. Do not make me wrong.'],
    noBunk: ['You have the look of somebody who needs a bigger ship, Captain.'],
    letGo: ['That one has the look of somebody who will find a ship again. I will keep a stool free.'],
    short: ['You have the look of an empty purse. I know it well. Come back when it has changed.'],
  },
};

// Halvard Nkemelu, yard master at Highport. His yard fits everything, so nothing is "a job for a bigger yard".
// Habit: he always says where the payment stands.
const halvard: Keeper<'yard', 'bigger'> = {
  greet: [
    'I can fit anything she has room for. Payment before the torch is lit.',
    'A slip is free. It will not be by the afternoon, so pay now and she goes on it now.',
    'She is small, but she is square. Somebody built her properly, and was paid properly for it.',
  ],
  yard: {
    repaired: ['Paid, so the torch is lit. She will be square again when she comes off.'],
    sound: ['Nothing to mend, so nothing to pay. I do not light a torch to look busy.'],
    upgraded: ['Paid in full, so my best fitter has her. She will be worth more when she comes off.'],
    done: ['She has all of that I can fit. I do not take payment for work that is not there.'],
    drill: ['Paid, so it is bolted on. A drill on a shuttle. It is your money, Captain.'],
    craft: ['Paid, so she is yours. Sign for the cradle before my crane moves.'],
    craftSold: ['Half her price, paid now. That is the rate before you ask, and after.'],
    cradles: ['Your cradles are full. I do not take payment for a craft you cannot carry away.'],
    short: ['Payment before the torch is lit. That has not changed since you came in.'],
  },
};

// Petra Ilves, harbour master of Shackleton Port.
// Habit: she weighs everything. A thing is heavy or it is light.
const petra: Keeper<'harbour'> = {
  greet: [
    'Tanker traffic has the right of way. They are heavier than you, and they cannot stop.',
    'Fuel is cheap here because we make it. Leave heavier than you came.',
    'Control weighed you on the way in. I know your ship better than you do now.',
  ],
  harbour: {
    fuel: ['That is the weight I like to see leave here. It is good fuel. We made it ourselves.'],
    stores: ['Food weighs less than people think and runs out sooner. That will do you.'],
    berth: ['Paid. A lighter purse and a clear berth. That is the right way round.'],
    wages: ['A crew that is paid stands lighter on the deck. I can see it from here.'],
    renamed: ['A new name weighs nothing. I have changed it on the board. She is still a Magpie.'],
    full: ['She is as heavy as she gets, Captain. There is no room for more of that.'],
    short: ['Your purse is lighter than the bill. I weighed both.'],
    unpaid: ['The berth is not paid. Nothing that owes this port lifts off it, heavy or light.'],
  },
};

// Babajide Stroud, canteen cook at Shackleton Port.
// Habit: there is food in everything he says.
const babajide: Keeper<'bar'> = {
  greet: [
    'Eat first. Nobody hears anything useful on an empty stomach.',
    'Eggs are real. Do not ask about the bacon.',
    'The slips are letting people go this week, and they all eat breakfast here. So: crew.',
  ],
  bar: {
    round: ['Eat that while it is hot, and listen.'],
    nothing: ['Nothing new came in with the breakfast crowd. Keep your money. Have some toast.'],
    enough: ['That is a full plate of news. More and you stop tasting it. Next call.'],
    hired: ['A good choice. Feed them properly and they will stay.'],
    noBunk: ['You cannot seat more people than you have chairs. A canteen knows that. So does a ship.'],
    letGo: ['I will keep a plate warm for them until somebody else signs them on.'],
    short: ['No money, no news. A slice of toast I can give you, and that is all.'],
  },
};

// Iris Kowalczyk, yard master at Shackleton Port.
// Habit: she talks as a builder. There is a weld, a seam, a plate or a slip in every line.
const iris: Keeper<'yard'> = {
  greet: [
    'I built hulls like yours. Let me look at her seams before you tell me what is wrong.',
    'This yard welds as far as tier {tier} and no further. I will not pretend otherwise.',
    'A Magpie with her first owner’s welds. Somebody has been kind to her.',
  ],
  yard: {
    repaired: ['I will run the new seams myself. You will not find them afterwards.'],
    sound: ['Not a seam out of place. I looked twice, because I like looking.'],
    upgraded: ['Good. I know where her frames will take it. I welded frames like them.'],
    done: ['She has all of that her plates can carry. More would be weight, not work.'],
    bigger: ['My welders are good, but my slip is not that long. I will not start what I cannot finish.'],
    drill: ['A cutting head bolted under the nose and one new seam. She will dig, and she will still fly.'],
    craft: ['Built on this slip, every plate of her. Look after her.'],
    craftSold: ['I will take her back and go over her seams. Half is fair for a used hull.'],
    cradles: ['I could weld you another, but where would you hang her? Every cradle is taken.'],
    short: ['Plate costs money before it is ever welded. Come back when you have it.'],
  },
};

// Lucan Mbeki, harbour master of Phobos Yard, a retired commander.
// Habit: he gives the time first, and the answer second.
const lucan: Keeper<'harbour'> = {
  greet: [
    'You berthed at {time}, station time. What do you need?',
    '{time} at the berth. Phobos Yard keeps navy hours. The harbour office keeps mine.',
    'Logged in at {time}. You came the long way with that drive. Good. It teaches patience.',
  ],
  harbour: {
    fuel: ['It is {time}. Tanks closed and logged. A captain who fuels early sleeps well.'],
    stores: ['It is {time}. Stores are aboard. Check the seals yourself. Do not take my word for it.'],
    berth: ['It is {time}. Berth paid and entered. You are in good standing here.'],
    wages: ['It is {time}. Crew paid. In the navy we called that the first duty.'],
    renamed: ['It is {time}. The new name is entered. The old one is struck out, not forgotten.'],
    full: ['It is {time}. She is full. Asking again will not change either of those.'],
    short: ['It is {time}. You cannot pay for that. Come back at any hour when you can.'],
    unpaid: ['It is {time}. The berth is unpaid, and no ship leaves my harbour owing it.'],
  },
};

// Rosalind Achterberg, barkeeper at Phobos Yard.
// Habit: she sorts the world into two kinds, the real kind and the other.
const rosalind: Keeper<'bar'> = {
  greet: [
    'Navy leavers on the left, people who say they are on the right.',
    'A round buys you one true thing. I do not sell the other kind.',
    'Two kinds of captain go on to Ceres. The ones who listened here, and the other kind.',
  ],
  bar: {
    round: ['This is the true kind. I do not sell the other.'],
    nothing: ['Today I have only the other kind, and I do not sell that. Keep your money.'],
    enough: ['There is the kind of news you can use and the kind that is only noise. Any more today would be the second.'],
    hired: ['A real one, not the kind who only says so. You chose well.'],
    noBunk: ['Two kinds of ship: the ones with a free bunk, and yours.'],
    letGo: ['Some captains pay people off properly, and then there is the other kind. I saw which you are.'],
    short: ['The kind who pay sit on the left. The other kind may hold the door on the way out.'],
  },
};

// Emeka Solheim, yard master at Phobos Yard. His yard fits everything, so nothing is "a job for a bigger yard".
// Habit: he opens with an order, as short as he can make it.
const emeka: Keeper<'yard', 'bigger'> = {
  greet: [
    'Look at the wall. Navy parts are for the navy. Everything else on it is for sale.',
    'Spend it on her now. Out past the line there is nobody to sell you anything.',
    'Tell me where she is going. Then I will tell you what she needs.',
  ],
  yard: {
    repaired: ['Leave her with me. She comes off the slip better than she went on.'],
    sound: ['Keep your money. There is nothing on her to mend.'],
    upgraded: ['Stand clear of the slip. You will be glad of this on a day you did not plan for.'],
    done: ['Stop there. She has all of that there is, here or at any yard.'],
    drill: ['Mind the cutting head. It is sharper than anything else you own.'],
    craft: ['Fly her round the yard once before you go. Learn a craft where help is near.'],
    craftSold: ['Take the half. Nobody past Mars will give you more for her.'],
    cradles: ['Count your cradles. I will not sell you a craft you have to leave on my slip.'],
    short: ['Come back with the money. I do not start work on a promise.'],
  },
};

// Yusra Halloran, harbour master of Occator Exchange, who also keeps the key
// of the outfitter's cage. The outfitter has no slip and sells no craft.
// Habit: the yellow line. Everything is on one side of a line or the other.
const yusra: Keeper<'harbour'> & Keeper<'yard', 'craft' | 'craftSold' | 'cradles'> = {
  greet: [
    'Mind the yellow line. It is the only straight thing on Ceres.',
    'Water is cheap and everything else came a long way. Welcome to Occator. Keep this side of the line.',
    'The outfitter is my cousin’s. The prices are his own fault. I only keep the key and the line.',
  ],
  harbour: {
    fuel: ['Hoses stay behind the yellow line. Yours did. You are fuelled.'],
    stores: ['The crates are on your side of the line now. Every meal came a long way, so eat all of it.'],
    berth: ['Paid. You are on the right side of my line and my book.'],
    wages: ['Good. A paid crew walks straight. An unpaid one crosses every line I paint.'],
    renamed: ['I have painted over the old name on the board. The new one sits on a straight line. I measured.'],
    full: ['Full is full. I do not stack past the line, and neither do you.'],
    short: ['Money on this side of the line, goods on that side. One of the two is missing.'],
    unpaid: ['The berth is unpaid. Until it is paid, your ship is on the wrong side of the line.'],
  },
  yard: {
    repaired: ['Hull plates only. My cousin cannot draw a straight line, but he can weld one.'],
    sound: ['Nothing to mend. Even my cousin could not find a crooked line on her.'],
    upgraded: ['It is out of the cage and on your ship. My cousin fitted it, so I checked the lines.'],
    done: ['There is no more of that in the cage, or anywhere. That is where the line is.'],
    bigger: ['That needs a yard with a slip. This is a cage with a key. I know which side of that line I am on.'],
    drill: ['One drill pack, out of the cage. Dig on your own side of the claim line.'],
    short: ['The cage stays locked. Money first: it is the one line my cousin never crosses.'],
  },
};

// Old Benedikt, at the soup counter of Occator Exchange.
// Habit: he answers with a question. Every line of his ends in one.
const benedikt: Keeper<'bar'> = {
  greet: [
    'Soup? Or did you come to ask me something I will answer with a question?',
    'What does a captain want with rumours? What does anybody?',
    'Why stand, when the soup is hot and the news is not going anywhere?',
  ],
  bar: {
    round: ['What did I hear over the pot this morning? Was it this?'],
    nothing: ['Would I take your money for news you have had already? What kind of counter is this?'],
    enough: ['How much can one captain carry in one head? Shall we see next call?'],
    hired: ['Did you ask why they want to leave Ceres? No? Well, who does ask?'],
    noBunk: ['And where would they sleep? In the soup pot?'],
    letGo: ['Ashore on Ceres, with no ship? Do you know what soup costs when you eat it every day?'],
    short: ['Is that all there is in the purse? Then what shall we talk about, the weather?'],
  },
};

// Anselm Rao, registrar of claims at Occator Exchange.
// Habit: he never speaks for himself. He says what the paper says.
const anselm: Keeper<'claims'> = {
  greet: [
    'I do not say a site is good. I say what the paper says.',
    'The cabinet changes while you are away. The paper you read last call may say another name now.',
    'An assay costs a little and takes an afternoon. The paper it gives has never once been wrong.',
  ],
  claims: {
    paper: ['I will read the paper as it is written. I add nothing.'],
    assay: ['This is what the assay paper says. I do not say more than the paper.'],
    above: ['The paper says more than the listing did. I only read it out. The seller can read too.'],
    assayed: ['The assay is on file. A second paper would say what the first one says.'],
    claim: ['The deed says your name now. That is all a deed says. The ground says the rest.'],
    back: ['The paper goes back in the cabinet. It says what is left, and the office pays for that.'],
    empty: ['The paper says empty. The office does not charge to take back nothing.'],
    gone: ['That paper is not in the cabinet today. I cannot sell what I cannot read out.'],
    limit: ['There is a paper for that too: a limit on deeds to one name. You are at it.'],
    short: ['The paper says one price. Your purse says another. I go by the paper.'],
  },
};

// The broker: a clerk in the grey of the exchange, the same at every port.
// Habit: the board. It is never the broker who decides, it is the board.
const broker: Keeper<'exchange'> = {
  greet: [
    'Prices are by the pod. The board moves when you do.',
    'Buying or selling? The board is behind me.',
    'What the board says is what you pay. Nothing is added at the window.',
  ],
  exchange: {
    bought: ['Done, at the board’s price. Watch it now: it has seen you buy.'],
    sold: ['Done. The board has marked it down a little. It always does when somebody sells.'],
    full: ['The board will sell you more than your hold can take. I will not.'],
    short: ['The board does not give credit. Neither does the window.'],
    none: ['The board buys what is yours to sell. Pods promised to a job are not.'],
  },
};

// The shipping agent: a clerk in the blue of the shipping office, the same at every port.
// Habit: "read it". Whatever happens, there is something to read.
const agent: Keeper<'jobs'> = {
  greet: [
    'Postings on the left. Deliveries at the window. Read before you sign.',
    'Take what she can carry, Captain, and read the dates. The office makes no exceptions.',
    'Read what it pays, then read what it costs you. The second number is the one that matters.',
  ],
  jobs: {
    taken: ['It is yours. Read the date once more: the office counts from today.'],
    loaded: ['Read the manifest as it comes aboard. Once the lock is closed it is your manifest.'],
    paid: ['Delivered as written. Read the receipt, then keep it.'],
    tipped: ['Read the last line. Somebody was pleased, and the office passes that on untouched.'],
    late: ['Read the date on the posting, then today’s. The office kept the difference.'],
    givenBack: ['Struck off. Read the next one more slowly before you take it.'],
    dropped: ['The office takes it now. Read the rule: a job given up on the way pays nothing.'],
  },
};

export const keeperVoices = {
  'odile-brandt': odile,
  'tin-aguiar': tin,
  'halvard-nkemelu': halvard,
  'petra-ilves': petra,
  'babajide-stroud': babajide,
  'iris-kowalczyk': iris,
  'lucan-mbeki': lucan,
  'rosalind-achterberg': rosalind,
  'emeka-solheim': emeka,
  'yusra-halloran': yusra,
  'old-benedikt': benedikt,
  'anselm-rao': anselm,
  broker,
  agent,
} satisfies Record<KeeperId, { greet: Greetings }>;

// ── The four officers ──────────────────────────────────────────────────
//
// Eight lines each, for the log: casting off, arriving, a good deal, a bad
// one, a shadow astern, a repair, the upgrade they wanted, and wages late.
// One of them speaks at a time.

export const officerIds = ['junia-vale', 'dov-marchetti', 'sefa-lindqvist', 'mirela-castellan'] as const;
export type OfficerId = (typeof officerIds)[number];
export const officerEvents = ['castOff', 'arrive', 'goodDeal', 'badDeal', 'shadow', 'repair', 'wanted', 'wagesLate'] as const;
export type OfficerEvent = (typeof officerEvents)[number];

export const officerVoices: Record<OfficerId, Record<OfficerEvent, Lines>> = {
  // Junia Vale, Helm. Second pilot on a liner until a quarrel about a schedule.
  // Habit: she measures everything against the liner she left.
  'junia-vale': {
    castOff: ['On the liner this took a checklist and a meeting. Lines are off. She is yours.'],
    arrive: ['Berthed. On the liner the passengers clapped when we docked. I do not miss it.'],
    goodDeal: ['On the liner nobody told the pilots what the cargo made. I like knowing.'],
    badDeal: ['On the liner a loss like that was somebody else’s desk. Here I can see the desk from mine.'],
    shadow: ['A liner would call the patrol and wait. There is no patrol out here. Tell me which way to point her.'],
    repair: ['On the liner a repair began with forms. Here they started before I found a pen.'],
    wanted: ['A better drive. On the liner I flew a schedule. Now I get to fly a ship.'],
    wagesLate: ['The liner paid late once. Half the pilots left at the next port. I thought you should know.'],
  },
  // Dov Marchetti, Tactical. Gunner on an escort for three contracts.
  // Habit: he counts. The count comes first, and it is the real one.
  'dov-marchetti': {
    castOff: ['{hull} hull points and {hold}. I count before every cast off. It costs nothing.'],
    arrive: ['{hull} hull points at the berth. I count them out and I count them in.'],
    goodDeal: ['{margin} over what they cost. Count it twice, Captain. It is nicer the second time.'],
    badDeal: ['{margin} under what they cost. I have counted worse days than this one.'],
    shadow: ['One ship astern and {hull} hull points under us. Run, fight or pay: say which, and I will do the counting.'],
    repair: ['Back to {hull} hull points. That is a number I can work with.'],
    wanted: ['{hull} hull points now. A ship that can take a hit does not have to run from every fight. Thank you.'],
    wagesLate: ['The crew is owed {owed}. I keep count of that too, Captain. So does everybody else aboard.'],
  },
  // Sefa Lindqvist, Operations. Purser in Highport's lower ring, who knows every clerk.
  // Habit: the book. Whatever happens ends up in it.
  'sefa-lindqvist': {
    castOff: ['The berth is paid and it is in the book. So is everything else you signed. You may go.'],
    arrive: ['Docked. I will have the port fees in the book before the lines are tight.'],
    goodDeal: ['That goes in the right-hand column of the book. I do like the right-hand column.'],
    badDeal: ['That goes in the left-hand column of the book. I will write it small.'],
    shadow: ['Whatever you choose, I have to write it in the book tonight. Choose something I can spell.'],
    repair: ['The yard bill is in the book. It was cheaper than a new hull. I checked.'],
    wanted: ['More racks, more pods to a page. The book will balance the way I like it. Thank you, Captain.'],
    wagesLate: ['The book says the crew is owed {owed}. The book is never wrong, Captain. I keep it.'],
  },
  // Mirela Castellan, Engineer. A fitter from the Shackleton slips, who built hulls like this one.
  // Habit: she speaks for the ship. "She" likes it, or she does not.
  'mirela-castellan': {
    castOff: ['She likes to leave. Hear that? That is every pump agreeing with you.'],
    arrive: ['She is glad of the berth. So are the pumps, and so am I.'],
    goodDeal: ['She does not care what the cargo made. I do. Spend some of it on her.'],
    badDeal: ['She carried it as carefully as a good cargo. Do not blame her for the price.'],
    shadow: ['She can take a hit or two. She would rather not. I would rather not patch her afterwards.'],
    repair: ['She likes a yard that knows her. I will watch their welds all the same.'],
    wanted: ['A second line. She has wanted one since the slips, and so have I. Thank you, Captain.'],
    wagesLate: ['She runs on fuel. The crew runs on wages. One of those gauges is low, Captain.'],
  },
};
/** What anybody else says of the upgrade they wanted. */
const thanks = 'That is the one I wanted. Thank you, Captain.';

// ── The twelve hires ───────────────────────────────────────────────────
//
// Two lines each: what they say of themselves when you meet them in the bar,
// and what they say when they sign on. Each comes back to one subject.

export const hireIds = [
  'caspian-oyelaran', 'marguerite-zeller', 'tobias-renkema',
  'ingrid-mwangi', 'pavo-lindahl', 'noor-aldaine',
  'greta-okonkwo', 'silas-varga', 'amara-dufresne',
  'jorun-keita', 'tamsin-bell', 'ezekiel-moto',
] as const;
export type HireId = (typeof hireIds)[number];
export const hireMoments = ['met', 'hired'] as const;
export type HireMoment = (typeof hireMoments)[number];

export const hireVoices: Record<HireId, Record<HireMoment, Lines>> = {
  // Highport. Caspian, academy pilot: the book.
  'caspian-oyelaran': {
    met: ['I fly by the book. I also wrote two pages of it.'],
    hired: ['Show me her manual. I will hand it back with corrections.'],
  },
  // Marguerite, liner steward: meals on time.
  'marguerite-zeller': {
    met: ['A passenger who is fed on time forgives a great deal.'],
    hired: ['Supper is at the same hour every day from now on. Passengers notice. So do crews.'],
  },
  // Tobias, navy gunner on half pay: his pay and his gun.
  'tobias-renkema': {
    met: ['Half pay is half a life. Give me a gun to look after.'],
    hired: ['Full pay and a gun of my own. I will have it clean by morning.'],
  },
  // Shackleton Port. Ingrid, fitter: what she can reach.
  'ingrid-mwangi': {
    met: ['I can mend what I can reach, and I can reach most of her.'],
    hired: ['Give me a day with her and a list of what rattles. I will reach all of it.'],
  },
  // Pavo, shuttle pilot: the scratches he nearly never makes.
  'pavo-lindahl': {
    met: ['Forty runs a shift, and never once a scratch. Nearly never.'],
    hired: ['Which cradle is mine? I will try to bring it back the same shape.'],
  },
  // Noor, a young purser: mistakes in the manifest.
  'noor-aldaine': {
    met: ['I am cheaper than a mistake in the manifest.'],
    hired: ['I have read your manifest already. It was on the counter. We should talk.'],
  },
  // Phobos Yard. Greta, navy leaver: being paid on time.
  'greta-okonkwo': {
    met: ['I would like to shoot less and be paid on time.'],
    hired: ['Paid on time is all I ask. The shooting I will do if it comes to that.'],
  },
  // Silas, helmsman off the farm transports: tomatoes.
  'silas-varga': {
    met: ['Tomatoes do not like a hard burn. Neither do I.'],
    hired: ['I will fly her as if she were full of tomatoes. You will burn less fuel than you think.'],
  },
  // Amara, who ran a mine crew's canteen: days and heads.
  'amara-dufresne': {
    met: ['I can make forty days of stores taste like thirty.'],
    hired: ['Tell me how many days and how many heads. The rest is my worry now.'],
  },
  // Occator Exchange. Jorun, who dug ice: the dust.
  'jorun-keita': {
    met: ['I can tell good ground by how the dust sits.'],
    hired: ['Take me past a site before you pay for it. I will tell you what the dust says.'],
  },
  // Tamsin, who surveyed for the registrar: the papers she wrote.
  'tamsin-bell': {
    met: ['I wrote some of those papers. Ask me which ones.'],
    hired: ['Buy nothing from that cabinet until I have read it. Some of it is my own writing.'],
  },
  // Ezekiel, a pilot who knows the drift: where the rocks are.
  'ezekiel-moto': {
    met: ['The rocks move. I move a little sooner.'],
    hired: ['Two craft out at once, if you have two. I know where the rocks will be.'],
  },
};

// ── Passengers ─────────────────────────────────────────────────────────
//
// A party is a kind, not a person: the log tells what they do, three ways.
// Coming aboard, going ashore pleased, and going ashore not pleased.

export const fareMoods = ['aboard', 'pleased', 'sour'] as const;
export type FareMood = (typeof fareMoods)[number];

export const fareVoices: Record<FareId, Record<FareMood, Lines>> = {
  survey: {
    aboard: ['The survey team stacks its cases in the passage and apologises to each of them.'],
    pleased: ['The cases came through without a mark. The team leader counts them twice and tips.'],
    sour: ['The cases rode in the cabins with them. They pay, and say nothing about it.'],
  },
  clerk: {
    aboard: ['The clerk asks when you arrive, writes it down, and asks again at supper.'],
    pleased: ['On the day. The clerk shows you the page where it was written down.'],
    sour: ['Late. The clerk corrects the page in front of you and pays to the credit.'],
  },
  // Miners never tip and never complain: "not pleased" is only what they do every time.
  miners: {
    aboard: ['The miners find their bunks and are asleep before the lock is closed.'],
    pleased: ['The miners wake up, thank the cook and go.'],
    sour: ['The miners wake up, shoulder their bags and go. Nobody complains. Nobody ever does.'],
  },
  family: {
    aboard: ['A family comes aboard with everything they own in six bags and one very quiet child.'],
    pleased: [
      'A quiet crossing. The child gives {mate} a drawing of the ship. It has too many engines.',
      'A quiet crossing. The child leaves a drawing of the ship on the bunk. It has too many engines.',
    ],
    sour: ['They heard the guns. They pay in full and leave without looking back.'],
  },
  officer: {
    aboard: ['The officer looks at your guns, says nothing, and offers to stand a watch with Tactical.'],
    pleased: ['Straight there. The officer shakes hands with each of the crew by name.'],
    sour: ['You called somewhere on the way. The officer pays and reminds you what leave is for.'],
  },
  nameless: {
    aboard: ['One passenger, one bag, no name. Paid for the cabin furthest from the lock.'],
    pleased: ['Gone before the harbour master looked up. The cabin is clean and there is a tip on the bunk.'],
    sour: ['Your passenger watched you pay the berth first, sighed, and left by the long way.'],
  },
  engineers: {
    aboard: ['Two engineers check the lashings on their crates themselves, then check them again.'],
    pleased: ['Crates and engineers both arrive in one piece. They buy the crew a round.'],
    sour: ['The engineers pay what was agreed, to the credit, and say nothing more.'],
  },
};

// ── Rumours ────────────────────────────────────────────────────────────
//
// Five ways to say each kind. A rumour is a fact of the game on that day:
// every number and name in it comes in through a slot.
//   price: {goods} {cargo} (the same, in small letters) {to} {here} {there}
//   job:   {town} {job} {pay}
//   claim: {site}
//   raider: {raider} {line} (where the patrols stop, in AU)
//   crew:  {name} {town} {desk} {wage} {was} (a sentence of its own, with its full stop)

export const rumourPatterns: Record<RumourKind, Lines> = {
  price: [
    '{goods} is short at {to}: {there} a pod there, {here} here.',
    '{to} is paying {there} a pod for {cargo}, on a quiet day.',
    'Buy {cargo} here at {here} and carry it to {to}. They give {there}.',
    'A pod of {cargo} is {here} at this port and {there} at {to}. The rest is fuel and wages.',
    'Somebody will carry {cargo} to {to} this month, for {there} a pod. It may as well be you.',
  ],
  job: [
    '{town} has a posting: {job}, {pay}.',
    'The board at {town} is paying {pay} for this: {job}.',
    'Nobody at {town} has taken this one yet: {job}. It pays {pay}.',
    'If you are bound for {town}, look at the board there. {job}: {pay}.',
    '{pay} is waiting at {town} for whoever takes it. The posting reads: {job}.',
  ],
  claim: [
    '{site} is better than its paper. Whoever surveyed it was in a hurry.',
    'The paper on {site} is too modest. An assay would show it.',
    'If I had the money I would buy {site} before anybody assays it.',
    'They say there is more in {site} than the registrar has on file.',
    '{site} holds more than its paper says. The office will not tell you so. It only reads the paper out.',
  ],
  raider: [
    '{raider} works the lane past Mars. A full hold draws her, an empty one does not.',
    '{raider} has been seen out past {line} AU, where the patrols stop. Inside that line nobody has ever met her.',
    '{raider} takes a toll and goes. Pay it and you keep the hold. The crews who argued tell it differently.',
    'A light ship gets clear of {raider} more often than a full one. Pods dropped astern help too.',
    '{raider} meets a ship once on a crossing and not again. After that the lane is yours as far as the next port.',
  ],
  crew: [
    '{name} is looking for a berth at {town}. {was}',
    '{name} is at {town} without a ship, and would sign on as {desk} for {wage} a day.',
    'If you call at {town}, ask for {name}. {was}',
    'You are short of crew? {town} has {name}, who wants {wage} a day and a bunk.',
    'Somebody at {town} is worth a bunk: {name}. {was}',
  ],
};
/** Said when a rumour has lost its fact. It tells nothing, so it is never untrue. */
const noRumour = 'Nothing I would put my name to today.';

// ── The log ────────────────────────────────────────────────────────────
//
// One pattern for each thing the log writes down by itself: every arrival,
// every departure and what happens between them.

export const logPatterns = {
  berthed: ['Berthed at {town}.'],
  berthedOwing: ['Berthed at {town}. The crew is still owed {owed}.'],
  castOff: ['Cast off from {town}.'],
  noPort: ['She lies at {world}. No port here.'],
  favourReturned: ['The agent of the Calliope has paid your berth. The favour is returned.'],
  towed: ['A tug brought her in on {hull} hull points. The tow cost {fee}.'],
  patched: ['A coolant pump let go. A patch plate holds it: {patches} left in the locker.'],
  lashed: ['A coolant pump let go, and there is no patch plate aboard. It is lashed up: {hours} h of work at the next berth.'],
  signal: ['A signal: the liner Calliope asks you to relay her mail to Mars.'],
  shortRations: ['The stores are empty. Short rations until the next port: every skill counts one lower.'],
  unanswered: ['Nobody answered. {what}'],
  mailFee: ['The Calliope pays {fee} for the relay, and thanks you by name.'],
  mailFavour: ['The Calliope owes you one. Her agent at Phobos Yard will know your name.'],
  shadow: ['A shadow astern. {raider} is coming up from behind. {word}'],
  limping: ['Her hull is at {hull} points and may not be risked further. A tug brings her in for {fee}, and a yard must see her before she casts off.'],
  clear: ['Clear of {raider}.'],
  caught: ['{raider} caught her.'],
  drivenOff: ['{raider} was driven off.'],
  beaten: ['{raider} had the better of it.'],
  tollPaid: ['Paid {raider} and went on.'],
  stripped: ['{raider} took what there was.'],
  craftBackEmpty: ['{craft} is back in the cradle: {site} is empty.'],
  craftBackFull: ['{craft} is back in the cradle: the hold is full.'],
  grown: ['{name} is better at the work: {desk} {skill}.'],
} as const satisfies Record<string, Lines>;
export type LogEvent = keyof typeof logPatterns;

// One pattern for each booking: the words beside an amount in the ledger.
// They are labels, so they carry no full stop.
export const bookingPatterns = {
  fuel: ['{tonnes} t of fuel at {town}'],
  stores: ['Stores for {heads} at {town}'],
  berth: ['Berth at {town}'],
  wages: ['Wages for {crew} at {rate} a day'],
  wagesArrival: ['Wages for {days}, paid at {town}'],
  wagesPort: ['Wages for {days} in port'],
  paidOff: ['Paid off {name}'],
  renamed: ['Renamed her {name}'],
  bought: ['Bought {pods} pods of {cargo} at {town}'],
  sold: ['Sold {pods} pods of {cargo} at {town}'],
  delivered: ['{job}'],
  deliveredLate: ['{job}, {late} late'],
  advance: ['Advance on {job}'],
  advanceBack: ['Advance returned: {job}'],
  mail: ['Mail relayed for the liner Calliope'],
  repair: ['{points} hull points at {town}'],
  tow: ['Tow into {town}'],
  refit: ['{part} to tier {tier} at {town}'],
  craft: ['{craft} at {town}'],
  craftSold: ['Sold {craft} at {town}'],
  drill: ['Drill pack for {craft} at {town}'],
  assay: ['Assay of {site}'],
  deed: ['Deed of {site}'],
  deedBack: ['Deed of {site} handed back'],
  toll: ['Toll to {raider}'],
  salvage: ['Salvage from {raider}'],
  round: ['A round at {town}'],
} as const satisfies Record<string, Lines>;
export type BookingEvent = keyof typeof bookingPatterns;
/** Written when an entry has lost its facts. */
const noEntry = 'Entered in the log.';

// ── Who says what ──────────────────────────────────────────────────────

type AnyKeeper = { greet: Greetings } & { [P in PlaceId]?: Partial<Record<string, Lines>> };
const keeperOf = (id: KeeperId): AnyKeeper => keeperVoices[id];
export const isOfficer = (id: string): id is OfficerId => (officerIds as readonly string[]).includes(id);
export const isHire = (id: string): id is HireId => (hireIds as readonly string[]).includes(id);

/**
 * The pickers. Each takes the facts for the slots, a seed, and the line said
 * last, and gives one line. The same seed gives the same line, so a reload
 * hears what it heard.
 */
export const say = {
  /** What a keeper says as you come in. */
  greeting: (id: KeeperId, facts: Facts = {}, seed: Seed = 0, last?: string | readonly string[]) =>
    choose(keeperOf(id).greet, facts, seed, last),
  /** What a keeper says of a result in their place. Nothing, if it cannot happen there. */
  keeper: <P extends PlaceId>(id: KeeperId, place: P, result: Result<P>, facts: Facts = {}, seed: Seed = 0, last?: string | readonly string[]) =>
    choose(keeperOf(id)[place]?.[result] ?? [], facts, seed, last),
  /** What an officer says of an event, for the log. */
  officer: (id: OfficerId, event: OfficerEvent, facts: Facts = {}, seed: Seed = 0, last?: string | readonly string[]) =>
    choose(officerVoices[id][event], facts, seed, last),
  /** What somebody looking for a berth says when met, and when hired. */
  hire: (id: HireId, moment: HireMoment, facts: Facts = {}, seed: Seed = 0, last?: string | readonly string[]) =>
    choose(hireVoices[id][moment], facts, seed, last),
  /** What a party of passengers does as it comes aboard or goes ashore. */
  fare: (kind: FareId, mood: FareMood, facts: Facts = {}, seed: Seed = 0, last?: string | readonly string[]) =>
    choose(fareVoices[kind][mood], facts, seed, last),
  /** A rumour of a kind, with its facts. Give the rumours told lately as `last` and it finds another way to say it. */
  rumour: (kind: RumourKind, facts: Facts, seed: Seed = 0, last?: string | readonly string[]) =>
    choose(rumourPatterns[kind], facts, seed, last, noRumour),
  /** What the log writes of an event. */
  log: (event: LogEvent, facts: Facts = {}) => choose(logPatterns[event], facts, 0, undefined, noEntry),
  /** The words beside an amount in the ledger. */
  booking: (event: BookingEvent, facts: Facts = {}) => choose(bookingPatterns[event], facts, 0, undefined, noEntry),
};

// ── For the rules ──────────────────────────────────────────────────────
//
// The rules know the game, so they ask here with the game in hand.

/**
 * What the keeper of a place says of a result there, and then the figure on
 * a line of its own. A room shows both as one quote. `apart` splits them for
 * a room that shows the figure beside the words.
 */
export function answer<P extends PlaceId>(
  game: Pick<Game, 'seed' | 'at'>, town: TownId | undefined, place: P, result: Result<P>, figure = '', facts: Facts = {},
): string {
  const keeper = town && towns[town].keepers[place];
  const words = keeper ? say.keeper(keeper, place, result, { time: clock(game.at), ...facts }, [game.seed, game.at, place, result]) : '';
  return [words, figure].filter(Boolean).join('\n');
}
/** The two halves of a keeper's answer: their own words, and the figure. */
export function apart(said: string) {
  const [words, ...figure] = said.split('\n');
  return { words, figure: figure.join(' ') };
}

/** What the crew can count at any moment: the facts for an officer's line. */
function standing(game: Pick<Game, 'hull' | 'hold' | 'owed'>): Facts {
  const pods = game.hold.reduce((n, lot) => n + lot.pods, 0);
  return {
    hull: game.hull,
    hold: pods === 0 ? 'an empty hold' : pods === 1 ? '1 pod in the hold' : pods + ' pods in the hold',
    owed: cr(game.owed),
  };
}
/** An event is not spoken of twice within this long. */
const QUIET = 6 * HOUR;

/**
 * One of the officers aboard has a word about an event, in the log. It is
 * not the officer who had the last word on it, and nobody speaks of the
 * same event twice in six hours. With no officer aboard nothing is said.
 */
export function crewSay(game: Game, event: OfficerEvent, facts: Facts = {}): Game {
  const aboard = game.crew.filter((mate) => isOfficer(mate.id));
  if (!aboard.length) return game;
  const patterns = officerIds.flatMap((id) => officerVoices[id][event]);
  const before = game.log.find((entry) => entry.who !== undefined && patterns.some((pattern) => cameFrom(pattern, entry.text)));
  if (before && game.at - before.at < QUIET) return game;
  const others = aboard.filter((mate) => mate.name !== before?.who);
  const from = others.length ? others : aboard;
  const mate = from[Math.floor(roll(game.seed, 'word', event, game.at) * from.length)];
  const text = say.officer(mate.id as OfficerId, event, { ...standing(game), ...facts }, [game.seed, event, game.at], before?.text);
  return text ? note(game, text, mate.name) : game;
}
/** A sale over or under what the pods cost gets a word from the crew. */
export const afterDeal = (game: Game, gain: number, cost: number): Game =>
  !cost || gain === cost ? game : crewSay(game, gain > cost ? 'goodDeal' : 'badDeal', { margin: cr(Math.abs(gain - cost)) });
/** What a mate says of the upgrade they wanted: an officer in their own way, anybody else plainly. */
export const wantedSay = (game: Game, id: string): string =>
  isOfficer(id) ? say.officer(id, 'wanted', standing(game), [game.seed, 'wanted', id]) : thanks;
/** What somebody says at a moment of being hired, or their own word for it if they are not one of the twelve. */
export const hireSay = (id: string, moment: HireMoment, otherwise: string): string =>
  isHire(id) ? say.hire(id, moment, {}, id) : otherwise;
/** What a party does as it comes aboard or goes ashore, with a name from the crew where the line wants one. */
export function fareSay(game: Pick<Game, 'seed' | 'crew'>, kind: FareId, mood: FareMood, job: string | number = ''): string {
  const mate = game.crew.find((m) => m.station === 'engineer') ?? game.crew[0];
  return say.fare(kind, mood, { mate: mate?.name.split(' ')[0] }, [game.seed, kind, mood, job]);
}

// ── For the screens ────────────────────────────────────────────────────

/** The greeting for this keeper on this call: the same one for a reload. Give the last one heard and it is another. */
export const greeting = (keeper: KeeperId, town: TownId, call: number, seed: number, last?: string) =>
  say.greeting(keeper, { time: clock(call), tier: towns[town].yard }, [seed, 'greet', keeper, town, Math.round(call)], last);

/** What a place is for, in a line under its name. */
export const placeLines: Record<PlaceId, string> = {
  harbour: 'Fuel, stores, the berth and her papers',
  exchange: 'Buy and sell by the pod',
  yard: 'Repairs, upgrades and small craft',
  bar: 'Rumours that are true, and crew for hire',
  jobs: 'Cargo and passengers to carry',
  claims: 'Ground in the belt, for sale',
};
/** Every greeting of every keeper, as written: some carry a slot. */
export const allGreetings = {} as Record<KeeperId, readonly string[]>;
for (const id of Object.keys(keeperVoices) as KeeperId[]) allGreetings[id] = keeperOf(id).greet;

/** Every line of this file with who says it and when, for a count and a read-through. */
export function allLines(): { group: string; who: string; when: string; text: string }[] {
  const out: { group: string; who: string; when: string; text: string }[] = [];
  const add = (group: string, who: string, when: string, lines: Lines) => lines.forEach((text) => out.push({ group, who, when, text }));
  for (const id of Object.keys(keeperVoices) as KeeperId[]) {
    const { greet, ...places } = keeperOf(id);
    add('greetings', id, 'greet', greet);
    for (const [place, voice] of Object.entries(places))
      for (const [result, lines] of Object.entries(voice ?? {})) add('keepers', id, place + '.' + result, lines ?? []);
  }
  for (const id of officerIds) for (const event of officerEvents) add('officers', id, event, officerVoices[id][event]);
  for (const id of hireIds) for (const moment of hireMoments) add('hires', id, moment, hireVoices[id][moment]);
  for (const [kind, moods] of Object.entries(fareVoices)) for (const mood of fareMoods) add('passengers', kind, mood, moods[mood]);
  for (const [kind, lines] of Object.entries(rumourPatterns)) add('rumours', kind, 'told', lines);
  for (const [event, lines] of Object.entries(logPatterns)) add('log', 'log', event, lines);
  for (const [event, lines] of Object.entries(bookingPatterns)) add('bookings', 'ledger', event, lines);
  return out;
}
