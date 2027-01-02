import { beltReach } from '../flight/belt-reaches';
import { beltLog, clusterState, onChart } from './belt-scout';
import type { ClusterId } from './clusters';
import { cometOf } from '../flight/comets';
import { ownedBy } from './comet-watch';
import { owners } from './owners';
import { craftHold, deedsNear, farDeed, knownRange, MAX_DEEDS, officeOf, siteOf } from './claims';
import { credit } from './crew';
import { goodsNames } from './goods';
import { note, pay } from './money';
import { nearName, regions, regionsOf, rockOf, rocksIn, sizeWords, spinWords, surelySolid, type Region, type RegionId, type Rock } from './rocks';
import { pilotSkill, roster } from './shuttle-roster';
import { groundMap, mapWord, onVein, read } from './soundings';
import { towns } from './towns';
import { canMine } from './ship';
import { cr, dayOf, did, no, HOUR, type Craft, type Did, type Errand, type Find, type Game, type Prospects } from './types';
import { spoken } from './readings';

// Looking for a rock of her own. A Wren goes out from the berth to a region
// and comes back with a few rocks on the plot, each with the signs its scouts
// saw on it. Her drones land on those and hear what lies under them
// (`soundings.ts`). Then a craft goes out with a drill and brings a core of one.
// What the core says decides whether the rock is worth a filing fee. All of it
// costs hours and nothing else.

/** Rocks one survey looks at. The survey sensor suite sees one more. */
export const LOOK = 3;
export const CORE_HOURS = 4;
/** The same with a map of the veins: the drill goes straight to one. */
export const VEIN_HOURS = 2;
/** What a filing costs, as a share of what the registrar would ask for the paper. */
export const FILE_SHARE = 0.2;
export const FILE_LEAST = 200;

const nothing: Prospects = { seen: {}, finds: [] };
export const prospectsOf = (game: Pick<Game, 'prospects'>) => game.prospects ?? nothing;
/** The regions a craft can be sent to from here. A cluster is one once it is on her chart. */
export const regionsHere = (game: Game) => (game.inPort ? regionsOf(game.world).filter((region) => onChart(game, region)) : []);
/** A company that bought the chart took everything that was not on her plot by then. */
export const taken = (game: Pick<Game, 'belt'>, region: RegionId) => (beltLog(game).sold[region]?.to ?? 'register') !== 'register';
export const unseen = (game: Game, region: RegionId) => taken(game, region) ? 0 : regions[region].rocks - Math.min(regions[region].rocks, prospectsOf(game).seen[region] ?? 0);
const errandId = (region: RegionId) => 'region/' + region;
/** The region a craft is surveying, or the rock it is coring. */
export const errandName = (away: { site: string }) =>
  away.site.startsWith('region/') ? (regions[away.site.slice(7) as RegionId]?.name ?? 'the drift') : (rockOf(away.site)?.name ?? siteOf(away.site)?.name ?? 'a claim');

export interface FindRow extends Find {
  rock: Rock;
  region: Region;
  /** She holds the deed. */
  filed: boolean;
}
/** What has been found round a world, the newest first. */
export function findsAt(game: Game, world?: string): FindRow[] {
  return prospectsOf(game).finds.flatMap((find) => {
    const rock = rockOf(find.id);
    if (!rock || (world && regions[rock.region].near !== world)) return [];
    return [{ ...find, rock, region: regions[rock.region], filed: game.deeds.some((d) => d.site === find.id) }];
  }).reverse();
}

const pilotOf = (game: Game) => roster(game).pilot?.id;
/** Hours a craft is gone. A pilot who knows the drift is quicker about it. */
const gone = (game: Game, hours: number) => Math.round((hours / (1 + 0.1 * pilotSkill(game, pilotOf(game)))) * 10) / 10;
export const surveyHours = (game: Game, region: Region) => gone(game, region.hours);
export const coreHours = (game: Game, rock: Rock) => gone(game, onVein(game, rock) ? VEIN_HOURS : CORE_HOURS);
/** The craft that would go, or the reason none can. A Lark has the surveys, which leaves the Wren and her drill free. */
export function craftFor(game: Game, near: Region['near'], drill: boolean): { index: number; hold?: string } {
  const able = (kind: Craft['kind']) => (drill ? canMine(kind) : kind !== 'fighter');
  const order = game.craft.map((craft, index) => ({ craft, index }))
    .sort((a, b) => Number(able(b.craft.kind)) - Number(able(a.craft.kind)) || (drill ? 0 : Number(b.craft.kind === 'lark') - Number(a.craft.kind === 'lark')));
  const holds = order.map(({ index }) => craftHold(game, index, near, drill, drill ? 'core a rock there' : 'survey there'));
  const free = holds.findIndex((hold) => !hold);
  if (free >= 0) return { index: order[free].index };
  // What keeps one that is home says more than that another is out, and one that cannot do the work is no answer.
  const home = order.findIndex(({ craft }) => able(craft.kind) && !craft.away);
  return { index: -1, hold: holds[Math.max(0, home)] ?? 'She carries no craft.' };
}

function send(game: Game, index: number, site: string, task: Errand, hours: number): Game {
  const away = { site, since: game.at, until: game.at + hours * HOUR, pods: 0, goods: siteOf(site)?.ore ?? ('basalt' as const), pilot: pilotOf(game), task };
  return { ...game, craft: game.craft.map((c, i) => (i === index ? { ...c, away } : c)) };
}

export function surveyHold(game: Game, id: RegionId) {
  const region = regions[id];
  if (region.sign && clusterState(game, id as ClusterId) !== 'chart') return 'Nobody knows yet where that is.';
  if (taken(game, id)) return 'The rest of ' + region.name + ' went with the chart.';
  if (!unseen(game, id)) return 'Every rock in ' + region.name + ' is on the plot already.';
  if (game.craft.some((c) => c.away?.site === errandId(id))) return 'A craft is out there now.';
  return craftFor(game, region.near, false).hold;
}
/** Send a craft to look at the next few rocks of a region. */
export function survey(game: Game, id: RegionId): Did {
  const hold = surveyHold(game, id);
  if (hold) return no(hold);
  const region = regions[id];
  const { index } = craftFor(game, region.near, false);
  const hours = surveyHours(game, region);
  return did(send(game, index, errandId(id), 'survey', hours), game.craft[index].name + ' is away to ' + region.name + '. Back in ' + spoken(hours * HOUR) + ' with ' + Math.min(looks(game), unseen(game, id)) + ' rocks on the plot.');
}
export const looks = (game: Pick<Game, 'equipment'>) => LOOK + (game.equipment?.suite ? 1 : 0);

export function coreHold(game: Game, id: string) {
  const find = prospectsOf(game).finds.find((f) => f.id === id);
  const rock = rockOf(id);
  if (!find || !rock) return 'That rock is not on the plot.';
  if (find.cored) return rock.name + ' has been cored.';
  if (game.craft.some((c) => c.away?.site === id)) return 'A craft is drilling it now.';
  return craftFor(game, regions[rock.region].near, true).hold;
}
/** Send a craft with a drill for a core. */
export function core(game: Game, id: string): Did {
  const hold = coreHold(game, id);
  if (hold) return no(hold);
  const rock = rockOf(id)!;
  const region = regions[rock.region];
  const { index } = craftFor(game, region.near, true);
  const hours = coreHours(game, rock);
  return did(send(game, index, id, 'core', hours), game.craft[index].name + ' is away to ' + rock.name + ' with the drill. The core is back in ' + spoken(hours * HOUR) + '.');
}

const list = (names: string[]) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]);
/** Bring home the craft whose errand is done, and write down what it saw. */
export function settleErrands(game: Game): Game {
  let next = game;
  game.craft.forEach((craft, i) => {
    const away = craft.away;
    if (!away?.task || away.until > next.at) return;
    next = { ...next, craft: next.craft.map((c, j) => (j === i ? { ...c, away: undefined } : c)), tally: { ...next.tally, shuttleRuns: next.tally.shuttleRuns + 1 } };
    if (away.pilot) next = credit(next, 'pilot', 1, away.pilot);
    next = away.task === 'survey' ? plotted(next, craft.name, away.site.slice(7) as RegionId) : cored(next, craft.name, away.site);
  });
  return next;
}
function plotted(game: Game, craft: string, id: RegionId): Game {
  const region = regions[id];
  if (!region) return game;
  const before = prospectsOf(game);
  const from = before.seen[id] ?? 0;
  const fresh = rocksIn(game, id).slice(from, from + looks(game));
  const names = fresh.map((rock) => rockOf(rock)!.name);
  const day = dayOf(game.at);
  return note(
    { ...game, prospects: { seen: { ...before.seen, [id]: from + fresh.length }, finds: [...before.finds, ...fresh.map((rock) => ({ id: rock, day }))] } },
    craft + ' is back from ' + region.name + ' with ' + (names.length === 1 ? 'one more rock' : names.length + ' rocks') + ' on the plot: ' + list(names) + '.',
  );
}
function cored(game: Game, craft: string, id: string): Game {
  const rock = rockOf(id);
  if (!rock) return game;
  const before = prospectsOf(game);
  let next: Game = { ...game, prospects: { ...before, finds: before.finds.map((f) => (f.id === id ? { ...f, cored: true } : f)) } };
  next = credit(next, 'prospector', 5);
  if (!rock.site) return note(next, craft + ' is back with a core of ' + rock.name + '. Nothing in it but rock.');
  next = read(next, rock);
  const { low, high } = next.assays[id];
  return note(
    next,
    craft + ' is back with a core of ' + rock.name + ': ' + oreWords[rock.site.ore] + ', ' + low + ' to ' + high + ' pods. ' +
      (rock.solid ? 'The core is one piece all through. A base could stand in it.' : 'The core came up in crumbs. It will take a rig, but no rooms.'),
  );
}
const oreWords: Partial<Record<string, string>> = {
  hydrate: 'hydrated ore', ice: 'water ice', 'iron-nickel': 'iron-nickel', basalt: 'basalt', pgm: 'platinum group metal',
  ammonia: 'ammonia salts', tar: 'carbon tar', cobalt: 'cobalt', pallasite: 'pallasite', deuterium: 'heavy ice',
  nitrogen: 'nitrogen ice', tholin: 'tholins', 'comet-ice': 'first ice',
};

/** What the office asks more to take a filing down over the radio. */
export const RADIO_MORE = 0.5;
/** Out on the long belt a rock is filed from where she lies: the office at Occator writes it down. */
export const byRadio = (game: Pick<Game, 'inPort' | 'world'>, rock: Rock) => !!game.inPort && !!beltReach(game.world) && regions[rock.region].near === game.world;
/** What the office asks to put a rock on paper. */
export const fileFee = (rock: Rock, radio = false) =>
  rock.site ? Math.round((Math.max(FILE_LEAST, Math.round((rock.site.price * FILE_SHARE) / 50) * 50) * (radio ? 1 + RADIO_MORE : 1)) / 10) * 10 : 0;
export function fileHold(game: Game, id: string) {
  const rock = rockOf(id);
  const find = prospectsOf(game).finds.find((f) => f.id === id);
  if (!rock || !find) return 'That rock is not on the plot.';
  if (game.deeds.some((d) => d.site === id)) return rock.name + ' is yours already.';
  if (!find.cored) return 'The office wants to see a core first.';
  if (!rock.site) return 'There is nothing in ' + rock.name + ' to file.';
  const comet = cometOf(regions[rock.region].near), owner = comet && ownedBy(game, comet);
  if (owner) return owners[owner].name + ' has put its name on ' + rock.name + ' already.';
  const far = farDeed({ site: id });
  if ((far ? game.deeds.length - deedsNear(game) : deedsNear(game)) >= MAX_DEEDS) return (far ? 'Eight deeds outside the belt' : 'Eight deeds') + ' is the limit. Hand one back first.';
  if (byRadio(game, rock)) return;
  const { cabinet } = towns[officeOf(game)];
  if (!game.call || !towns[game.call.town].cabinet)
    return beltReach(regions[rock.region].near)
      ? 'File it by radio from ' + nearName(regions[rock.region].near) + ', or at a claims office.'
      : 'A rock is filed at a claims office. Occator Exchange has one.';
  if (cabinet?.unchecked) return 'This table keeps no record. File it at Occator Exchange or Rheasilvia Works.';
  if (cabinet?.rings && !cabinet.rings.includes(rock.site.ring)) return 'This registrar keeps the deep belt. Rocks round Ceres are filed at Occator Exchange.';
}
/** Put a rock on paper: from then on it is a claim like any other. */
export function file(game: Game, id: string): Did {
  const hold = fileHold(game, id);
  if (hold) return no(hold);
  const rock = rockOf(id)!;
  const radio = byRadio(game, rock), fee = fileFee(rock, radio);
  const paid = pay(game, 'Claim', 'Filed ' + rock.name, fee);
  if ('no' in paid) return paid;
  return did(
    { ...paid.game, deeds: [...game.deeds, { site: id, day: dayOf(game.at), at: game.at, price: fee, taken: 0, state: 'held' }] },
    rock.name + ' is on paper in your name for ' + cr(fee) + '. ' + (radio ? 'Occator heard us, and wrote it down.' : 'Nobody has ever owned it before.'),
  );
}

/** What can be read off a rock before anyone has touched it. */
export const seenWords = (rock: Rock) => sizeWords(rock.metres) + ', one turn in ' + spinWords(rock.spin);
/** What is known of a rock on the plot, in a line: what its spin says of it, or what the core found. */
export function findWord(game: Game, find: Pick<FindRow, 'rock' | 'cored'>) {
  const { rock } = find;
  const map = find.cored ? undefined : groundMap(game, rock.id);
  if (map?.heard) return mapWord(map) + ' · ' + (map.body === 'solid' ? 'solid' : 'rubble, no rooms');
  if (!find.cored) return surelySolid(rock) ? 'One solid piece, or it would fly apart' : 'Slow enough to be a pile of rubble';
  if (!rock.site) return 'Nothing in it but rock';
  return goodsNames[rock.site.ore] + ', ' + knownRange(game, rock.site).join(' to ') + ' pods · ' + (rock.solid ? 'solid' : 'rubble, no rooms');
}
