import { dateAt } from './readings';
import { towns } from './towns';
import { DAY, pick, roll, townIds, type Game, type GoodsId, type TownId } from './types';
import { talkedOf } from './far-ports';

// Prices that move. Every port has something going on for some weeks now and
// then: it builds, it runs short, or somebody filled its warehouse. Then it pays
// more for two or three goods, or less. What happens and when follows from the
// save and the date alone, so it can be told beforehand, a forecast meets it on
// the right day, and nothing is drawn at the moment of a sale.

export type SwingKind = 'project' | 'shortage' | 'flood';
type Row = [name: string, kind: SwingKind, goods: GoodsId[], word: string];
/** What can happen at each port: five ways to pay more, and three to pay less. Only goods it buys, and for a flood also goods it sells. */
export const happenings: Record<TownId, { up: Row[]; down: Row[] }> = {
  highport: {
    up: [
      ['a hotel with a view', 'project', ['sections', 'plastics', 'filters'], 'Forty rooms, and every one of them was sold with a window.'],
      ['new panels for the day side', 'project', ['sheet', 'metals'], 'The old ones came from the lowest bidder. So will these.'],
      ['slow taps', 'shortage', ['ice', 'filters'], 'Somebody counted the baths and forgot the swimming pool.'],
      ['a school for heat shields', 'project', ['ceramics', 'alloy'], 'They learn by breaking tiles. It goes well.'],
      ['a strike at the foundry', 'shortage', ['metals', 'iron-nickel', 'alloy'], 'The foundry wants shorter shifts. Highport wants plate.'],
    ],
    down: [
      ['a convoy that came early', 'flood', ['metals', 'ceramics'], 'Nine ships, one berth, and all of them had the same idea.'],
      ['last year’s machines', 'flood', ['machinery'], 'There is a new model. It is the old one in green.'],
      ['a warehouse sale', 'flood', ['plastics', 'sheet'], 'The owner retired. The goods did not.'],
    ],
  },
  shackleton: {
    up: [
      ['a hull laid down', 'project', ['sections', 'drones'], 'She is longer than the hall. They began with the hall.'],
      ['a deeper well', 'project', ['bits', 'machinery'], 'There is ice further down. There always is.'],
      ['a greenhouse in the crater', 'project', ['glass', 'ammonia', 'filters'], 'Tomatoes, in the dark, on the Moon. Somebody signed for it.'],
      ['empty shelves in the mess', 'shortage', ['food', 'filters'], 'The cook has announced a week of soup. It is the third.'],
      ['a mast of solar sheet', 'project', ['sheet', 'electronics'], 'The sun only ever comes in from the side here, so they build up.'],
    ],
    down: [
      ['a double order', 'flood', ['electronics', 'optics'], 'Two clerks, one form, and nobody wants to say who.'],
      ['cells by the crate', 'flood', ['cells'], 'The works made them all night. Nobody had told it to stop.'],
      ['a good month in the quarry', 'flood', ['basalt', 'glass'], 'The Moon has stone of its own, and this month it noticed.'],
    ],
  },
  'phobos-yard': {
    up: [
      ['a second dome', 'project', ['glass', 'sections'], 'The first one leaks a little. They will learn from it, they say.'],
      ['a fever on the slips', 'shortage', ['medicine', 'electronics'], 'It is only a cold. It is everybody’s cold, and the thermometers are back-ordered.'],
      ['three refits at once', 'project', ['machinery', 'ceramics', 'optics'], 'Three captains were promised the same slip.'],
      ['a cold winter down on Mars', 'shortage', ['propellant', 'cells', 'sheet'], 'It is always cold down there. This year they wrote in about it.'],
      ['a new warehouse', 'project', ['plastics', 'metals', 'drones'], 'To keep what is in the old one. Nobody has looked in the old one.'],
    ],
    down: [
      ['a bumper harvest', 'flood', ['food'], 'Mars had a good year for beans. Mars had nothing but beans.'],
      ['a scrapped liner', 'flood', ['metals', 'electronics'], 'She was cut up on the slip, and everything in her is for sale.'],
      ['a bankrupt outfitter', 'flood', ['machinery', 'optics'], 'He bought high. Now it is everybody’s turn.'],
    ],
  },
  occator: {
    up: [
      ['a new gallery under the ice', 'project', ['bits', 'drones', 'machinery'], 'The Water Company digs where it always dug: a little to the left.'],
      ['a clinic for the belt', 'project', ['medicine', 'glass'], 'It has four beds, and a waiting list with a waiting list.'],
      ['dark weeks at the sun farm', 'shortage', ['sheet', 'cells'], 'Somebody drove a tractor through it. He had the lights off, to save power.'],
      ['a late supply ship', 'shortage', ['food', 'filters'], 'She is not lost. She is being careful.'],
      ['a harbour crane', 'project', ['alloy', 'electronics'], 'The old one is held up by what it is holding.'],
    ],
    down: [
      ['a fleet of prospectors', 'flood', ['iron-nickel', 'basalt', 'tar'], 'They all found the same rock.'],
      ['full water tanks', 'flood', ['plastics', 'cells'], 'Everything that could hold water was bought. Then it was filled.'],
      ['a charter that fell through', 'flood', ['machinery', 'electronics'], 'The cargo came. The people who ordered it did not.'],
    ],
  },
  ishtar: {
    up: [
      ['a third gas cell', 'project', ['sections', 'machinery'], 'The raft sank two metres last year. They prefer to go up.'],
      ['acid in the paint', 'shortage', ['ceramics', 'glass'], 'The clouds eat everything that is not tile. They are patient about it.'],
      ['a ward full of sunburn', 'shortage', ['medicine', 'ammonia'], 'The sun deck was the tourist board’s idea.'],
      ['a sail for the long night', 'project', ['sheet', 'metals'], 'Four days of light, four days of none. They have stopped being surprised.'],
      ['a wedding in the co-op', 'project', ['food', 'ice'], 'All six hundred are invited. All six hundred said yes.'],
    ],
    down: [
      ['a good month at the still', 'flood', ['plastics', 'propellant'], 'The clouds were thick, and nobody turned it off.'],
      ['a gift from the home world', 'flood', ['food', 'electronics'], 'Forty tonnes of it, and a card.'],
      ['a cracked order book', 'flood', ['metals', 'tar'], 'The book said one. The one had friends.'],
    ],
  },
  terminator: {
    up: [
      ['a new pair of legs', 'project', ['alloy', 'bits'], 'The foundry walks, or it melts. It walks better with two.'],
      ['a furnace that wants feeding', 'shortage', ['iron-nickel', 'cobalt'], 'They let it go out once. It took a year.'],
      ['dry wells', 'shortage', ['ice', 'hydrate', 'filters'], 'It is four hundred degrees outside. People drink.'],
      ['a track for the crawlers', 'project', ['drones', 'machinery'], 'The crawlers go in front of the foundry, and then quickly to the side.'],
      ['a new canteen', 'project', ['food', 'cells'], 'The old one fell behind, and the sun caught up with it.'],
    ],
    down: [
      ['a record quarter', 'flood', ['metals', 'ceramics'], 'They have a banner for it. The goods are under the banner.'],
      ['a trader with a grudge', 'flood', ['iron-nickel', 'tar'], 'He sells at a loss, to spite another one who does the same.'],
      ['a wrong turn', 'flood', ['electronics', 'basalt'], 'Three ships bound for somewhere cooler.'],
    ],
  },
  rheasilvia: {
    up: [
      ['a fourth shift', 'project', ['food', 'filters', 'cells'], 'Halden counted the hours in a day again, and found one.'],
      ['a seam behind hard rock', 'project', ['bits', 'machinery'], 'The rock has won so far.'],
      ['a cough in the lower levels', 'shortage', ['medicine', 'filters'], 'The company says that it is dust. The dust says nothing.'],
      ['a flooded sorting hall', 'shortage', ['drones', 'electronics'], 'The drones can do everything but swim.'],
      ['lamps for the long shaft', 'project', ['sheet', 'plastics'], 'Twenty kilometres down, and until now they shared a lamp.'],
    ],
    down: [
      ['a mountain of spoil', 'flood', ['glass', 'ceramics'], 'They had to put it somewhere. They put a price on it.'],
      ['a visit from the auditors', 'flood', ['machinery', 'sheet'], 'What the books do not know has to be gone by Friday.'],
      ['two seams at once', 'flood', ['iron-nickel', 'metals'], 'Both shifts won the prize, and the ore lies in the corridor.'],
    ],
  },
  'psyche-deep': {
    up: [
      ['a lift to the second level', 'project', ['drones', 'machinery'], 'The stairs have four thousand steps. Somebody counted, and then asked for a lift.'],
      ['a siege by raiders', 'shortage', ['food', 'medicine', 'propellant'], 'Three weeks without a ship. They are eating the good biscuits.'],
      ['lights for the landing field', 'project', ['sheet', 'glass'], 'So that the next pilot sees the hill.'],
      ['blunt drills', 'shortage', ['bits'], 'The world is made of metal. So were the drills.'],
      ['a new air plant', 'project', ['filters', 'plastics', 'electronics'], 'The old one works. One can hear it from the surface.'],
    ],
    down: [
      ['a rich month below', 'flood', ['alloy', 'cobalt'], 'They cannot stop now. It is coming out by itself.'],
      ['a captured raider', 'flood', ['food', 'optics'], 'Her hold is being sold, with the labels of nine other ships.'],
      ['a guild sale', 'flood', ['cells', 'electronics'], 'Twice a year the guild empties its cupboards, and is surprised each time.'],
    ],
  },
  'pallas-freehold': {
    up: [
      ['a hull that nobody ordered', 'project', ['sections', 'alloy'], 'Ask who she is for, and the price goes up.'],
      ['a feud with a doctor', 'shortage', ['medicine'], 'He left. He took the cupboard.'],
      ['a wall against the neighbours', 'project', ['drones', 'glass', 'metals'], 'With windows, so that one can see what they are up to.'],
      ['a quarrel over the well', 'shortage', ['ice', 'hydrate'], 'Both sides won. The well did not.'],
      ['a prison with better walls', 'project', ['bits', 'plastics'], 'The last one had a tunnel. The new one is to have it from the start.'],
    ],
    down: [
      ['a good season for raiding', 'flood', ['electronics', 'ceramics'], 'No papers, no questions, and far too much of it.'],
      ['a boarded farm ship', 'flood', ['food'], 'They had hoped for gold. It was leeks.'],
      ['a run on the bank', 'flood', ['pgm', 'cobalt'], 'Everybody wants credits, and everybody has metal.'],
    ],
  },
  callisto: {
    up: [
      ['a second roof', 'project', ['sections', 'glass'], 'Jupiter found the gap in the first one.'],
      ['a storm in the belts', 'shortage', ['medicine', 'electronics'], 'Everybody’s badge went the same colour. It was not a good colour.'],
      ['a ferry for Europa', 'project', ['alloy', 'ceramics', 'optics'], 'Europa has nothing to sell and a very good view of it.'],
      ['a harvest under lamps', 'shortage', ['food', 'cells'], 'The lamps went out on a Sunday. Nobody noticed until the salad.'],
      ['a drill for the deep ocean', 'project', ['machinery', 'drones'], 'There is a sea down there, under a hundred kilometres of reasons not to.'],
    ],
    down: [
      ['a convoy from Ceres', 'flood', ['machinery', 'food'], 'Two in one month. People came out to look.'],
      ['an unlucky skimmer', 'flood', ['helium3', 'plastics'], 'Her tanks are fine. It is only the skimmer that is for sale by the kilo.'],
      ['a cleared warehouse', 'flood', ['filters', 'cells'], 'They had forgotten the door. Behind the door was the year before last.'],
    ],
  },
  titan: {
    up: [
      ['a boat with a mast', 'project', ['alloy', 'metals'], 'She has a deck, a mast and a minibar. The sea is two metres deep there.'],
      ['a flu in the lower town', 'shortage', ['medicine', 'filters'], 'One doctor, nine hundred noses.'],
      ['a lighthouse', 'project', ['optics', 'glass', 'cells'], 'It reaches forty metres in the haze. They want another forty.'],
      ['a late freighter', 'shortage', ['food', 'electronics'], 'Late by a year. She is still on the board as “delayed”.'],
      ['a road to the south', 'project', ['drones', 'machinery', 'sections'], 'There is nothing in the south. Now one can go and see it.'],
    ],
    down: [
      ['a good run on the clouds', 'flood', ['helium3', 'propellant'], 'The skimmers all came back. Nobody had planned for that.'],
      ['an auction on the quay', 'flood', ['machinery', 'sections'], 'A mine went under. In this case, under the sea.'],
      ['too much of one thing', 'flood', ['ceramics', 'metals'], 'The Assembly voted for it twice, by mistake.'],
    ],
  },
  titania: {
    up: [
      ['a pump that stopped', 'shortage', ['machinery', 'alloy'], 'It had run for eleven years. It stopped during dinner.'],
      ['a new tank farm', 'project', ['sections', 'metals'], 'The timetable says spring. It does not say which.'],
      ['a cinema', 'project', ['optics', 'glass', 'electronics'], 'The window was very good, but there was only the one film.'],
      ['empty tins', 'shortage', ['food', 'medicine'], 'Thirty people are looking at one tin. Nobody is saying anything.'],
      ['skimmers for the far side', 'project', ['drones', 'plastics', 'cells'], 'The far side will be the near side in forty years, so there is time.'],
    ],
    down: [
      ['a double delivery', 'flood', ['food', 'filters'], 'Longline sent it twice. The bill, too.'],
      ['a good year for the wells', 'flood', ['helium3', 'ice'], 'Every tank is full, and the cook keeps some of it in the bath.'],
      ['a laid-up liner', 'flood', ['electronics', 'glass'], 'She came for the view. She is staying for parts.'],
    ],
  },
  triton: {
    up: [
      ['a long ship in the dock', 'project', ['alloy', 'machinery', 'sections'], 'She is home after eight years, and she has a list.'],
      ['a geyser under the store', 'shortage', ['food', 'cells'], 'The store went up. It has not come down yet.'],
      ['a crew that came in old', 'shortage', ['medicine', 'optics'], 'They left with good knees and good eyes.'],
      ['dark engines', 'shortage', ['helium3', 'electronics'], 'Two long ships, and not enough to light one.'],
      ['a tower for the geyser watch', 'project', ['metals', 'glass', 'drones'], 'The last tower was put too near. They learned a lot from it.'],
    ],
    down: [
      ['a long ship sold for parts', 'flood', ['machinery', 'metals'], 'Her name has been taken off. Everybody still uses it.'],
      ['a soft summer', 'flood', ['nitrogen', 'tholin'], 'The ground is coming off by itself.'],
      ['an order from long ago', 'flood', ['plastics', 'filters'], 'It arrived. The man who signed for it has retired.'],
    ],
  },
  pluto: {
    up: [
      ['a second window', 'project', ['glass', 'optics'], 'Eleven wardens, one window. There had been words.'],
      ['a pump with a cough', 'shortage', ['machinery', 'filters'], 'They take turns sitting up with it.'],
      ['the last of the tea', 'shortage', ['food', 'medicine'], 'The wardens do not panic. They have written a short note.'],
      ['a better ear for the dark', 'project', ['electronics', 'drones'], 'The listening post has heard something. It was the kettle.'],
      ['a lamp that flickers', 'shortage', ['helium3', 'cells'], 'Nobody has slept since Tuesday, and out here Tuesday lasts a while.'],
    ],
    down: [
      ['two ships in one year', 'flood', ['food', 'plastics'], 'Two! There is a photograph of it.'],
      ['a gift from a long ship', 'flood', ['electronics', 'optics'], 'She was lighter for leaving it, and they were too polite to ask.'],
      ['a thaw on the heart', 'flood', ['nitrogen', 'comet-ice'], 'It went up half a degree. They opened a door and it came in.'],
    ],
  },
};

export interface Swing {
  id: string;
  town: TownId;
  kind: SwingKind;
  /** What goes on, to stand behind a price: “a second dome”. */
  name: string;
  word: string;
  goods: GoodsId[];
  /** What its price is multiplied by. */
  by: number;
  from: number;
  until: number;
}
type Way = 'up' | 'down';
/** One of each at a port in so many days, how likely, and how long it lasts. */
const course = { up: { every: 110, chance: 0.85, least: 50, more: 30 }, down: { every: 150, chance: 0.8, least: 40, more: 20 } } as const;
const strength: Record<SwingKind, [from: number, to: number]> = { project: [1.25, 1.4], shortage: [1.4, 1.7], flood: [0.75, 0.6] };
/** Near Earth a hundred ships a week even things out. */
const calm: Partial<Record<TownId, number>> = { highport: 0.6, shackleton: 0.6 };
/** Nobody tells a new captain about it: it begins with a company, or on this day. */
const FIRST = 200 * DAY;
/** The news has it this many days before. No crossing with cargo takes longer, so a captain who casts off knows what is waiting. */
export const NOTICE = 120;
/** And the bars know of it as long again before that. */
const EARLY = 120;

export const opensAt = (game: Pick<Game, 'company'>) => Math.min(FIRST, game.company?.since ?? Infinity);

const kept = new Map<string, Swing | null>();
/** The n-th of a kind at a port, if there is one. */
function swing(seed: number, town: TownId, way: Way, n: number): Swing | null {
  const id = town + '/' + way + '/' + n, key = seed + '/' + id;
  let one = kept.get(key);
  if (one !== undefined) return one;
  const c = course[way], dice = (what: string) => roll(seed, 'market', id, what);
  if (n < 0 || dice('is') >= c.chance) one = null;
  else {
    const list = happenings[town][way];
    // Five and three are primes: whatever the step, each of them comes round before one comes again.
    const step = 1 + Math.floor(roll(seed, 'market', town, way, 'step') * (list.length - 1));
    const [name, kind, goods, word] = list[(Math.floor(roll(seed, 'market', town, way) * list.length) + n * step) % list.length];
    const days = c.least + Math.floor(dice('days') * c.more), from = n * c.every + Math.floor(dice('from') * (c.every - days));
    const [low, high] = strength[kind], by = 1 + (low + (high - low) * dice('by') - 1) * (calm[town] ?? 1);
    one = { id, town, kind, name, word, goods, by: Math.round(by * 20) / 20, from: from * DAY, until: (from + days) * DAY };
  }
  if (kept.size > 20_000) kept.clear();
  kept.set(key, one);
  return one;
}
const ways: Way[] = ['up', 'down'];
/** What goes on at a port at a moment. */
export function swingsAt(game: Pick<Game, 'seed' | 'company'>, town: TownId, at: number): Swing[] {
  const opens = opensAt(game);
  return at < opens ? [] : ways.flatMap((way) => {
    const one = swing(game.seed, town, way, Math.floor(at / (course[way].every * DAY)));
    return one && one.from >= opens && one.from <= at && at < one.until ? [one] : [];
  });
}
/** What a price at a port is multiplied by on the day. */
export function swingOn(game: Pick<Game, 'seed' | 'company' | 'at'>, town: TownId, goods: GoodsId) {
  let by = 1;
  for (const one of swingsAt(game, town, game.at)) if (one.goods.includes(goods)) by *= one.by;
  return by;
}
/** The one behind a price, for the line under it. */
export const swingBehind = (game: Pick<Game, 'seed' | 'company' | 'at'>, town: TownId, goods: GoodsId) => swingsAt(game, town, game.at).find((one) => one.goods.includes(goods));

/** Everything that runs or begins in a stretch of days, the first to end or to begin in front. */
function between(game: Game, from: number, to: number): Swing[] {
  const opens = opensAt(game);
  if (game.at < opens) return [];
  return talkedOf(game).flatMap((town) => ways.flatMap((way) => {
    const every = course[way].every * DAY, out: Swing[] = [];
    for (let n = Math.floor(from / every); n * every <= to; n++) {
      const one = swing(game.seed, town, way, n);
      if (one && one.from >= opens && one.until > from && one.from <= to) out.push(one);
    }
    return out;
  }));
}
const key = (one: Swing) => 'swing/' + one.id;
/** What we know of: what runs, what the news has, and what somebody told us at a bar. */
export function market(game: Game): Swing[] {
  const told = new Set(game.rumours.filter((r) => r.kind === 'price').map((r) => r.id.split(':')[2]?.split('@')[0]));
  return between(game, game.at, game.at + (NOTICE + EARLY) * DAY)
    .filter((one) => one.from <= game.at + NOTICE * DAY || told.has(key(one)))
    .sort((a, b) => Math.max(a.from, game.at) - Math.max(b.from, game.at) || a.until - b.until);
}
/** What a bar knows before the news does: two at most, others at another bar. */
export function whispers(game: Game, town: TownId): { key: string; swing: Swing }[] {
  const list = between(game, game.at + NOTICE * DAY, game.at + (NOTICE + EARLY) * DAY).filter((one) => one.from > game.at + NOTICE * DAY && one.kind !== 'flood');
  const mine = list.filter((one) => roll(game.seed, 'whisper', town, one.id) < 0.3);
  return (mine.length ? mine : list.length ? [pick(list, game.seed, 'whisper', town)] : []).sort((a, b) => a.from - b.from).slice(0, 2).map((one) => ({ key: key(one), swing: one }));
}
/** Whether a whisper is true: it is there, and not over. */
export function whisperHolds(game: Game, name: string) {
  const [, town, way, n] = name.split('/') as [string, TownId, Way, string];
  const one = townIds.includes(town) ? swing(game.seed, town, way, Number(n)) : null;
  return !!one && one.from >= opensAt(game) && one.until > game.at;
}
/** By how much, as it stands beside a price: +35%. */
export const swingSign = (by: number) => (by < 1 ? '−' : '+') + Math.round(Math.abs(by - 1) * 100) + '%';
/** One sentence for the bar. `goods` are their names, in small letters. */
export function whisperWords(game: Game, one: Swing, goods: string[]) {
  const list = goods.length > 1 ? goods.slice(0, -1).join(', ') + ' and ' + goods.at(-1) : goods[0];
  return towns[one.town].name + ' is in for ' + one.name + '. From ' + dateAt(game, one.from) + ' to ' + dateAt(game, one.until) + ' ' + list + ' will fetch about ' + Math.round((one.by - 1) * 100) + '% more there. It is not in the news yet.';
}
