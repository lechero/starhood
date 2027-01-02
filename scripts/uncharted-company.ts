// The money of a company in Uncharted, played without a screen.
//   node --import tsx scripts/uncharted-company.ts [--days=n] [--seeds=n] [--only=lines,far,classes,bases,chains,fuel,ships,refits,plants,makers,powers,comets,moons,drills,orders]
//
// `lines`: what one ship brings in a day on the usual loops, beside what she
// earns when she is hired out. `classes`: the same for every class, on her best
// line near by, farther off and past the belt, and the days until she is paid for;
// `--each=1` names the line. `bases`: what a base adds once it has plants,
// and when it has paid for itself. `chains`: bases that feed one another, with
// what each plant runs at and what is left standing; `--grow=1` and `--grow=2`
// enlarge every bay of theirs once and twice. `fuel`: a refinery with two tankers
// beside a plain line with two freighters for the same rock, alone, in a convoy and
// with the ports' contracts. `far`: the same ship on loops to the
// ports beyond the belt, over 3,000 days. `ships`, `plants` and `makers`: a
// captain who puts every credit back into the company, the day each rank comes
// and the day each stage of the Ring is closed. `refits`: the captain with the
// ships, who has them refitted once there are no papers for more. `powers`: the
// captain with the ships again, beside one who has the favour of a power from
// the first day, one who has that of all of them, and one who signs for every
// supply there is and gives it a ship; `--first=n` begins at another save. `comets`: a
// concern that stops a comet, puts a base on it and sends one ship there, against
// the same one that does not. `moons`: what a claim on each moon brings with its tug,
// with a Mule that calls there, and with a mass driver beside that Mule; `--site=name`
// for one of them, and `--grow=2` here too for a base with every bay enlarged twice.
// `drills`: what the drill on one claim brings in a day
// by the order it works to, its rig and its place, with what its heads and the rig
// cost taken off, beside one Mule on a plain line.
// `orders`: a base with plants that takes what the
// powers order by the piece, against the same base that goes on with its own
// goods, and a chip works of our own. Every step goes through the rule functions the
// pages call.
import { bays, galleryFor, growBay, growHold, hasBay, orderBay, deedAt, put, restBay } from '../src/lib/uncharted/bays';
import { siteOf } from '../src/lib/uncharted/claims';
import { alerts, buyVi, changeStops, lineHold, rankOf, ranks, register, startLine, transfer, VI, worth } from '../src/lib/uncharted/company';
import { settleCompany } from '../src/lib/uncharted/company-clock';
import { cometLog, gangHold, routesFor, sendGang, settleComets, stopComet } from '../src/lib/uncharted/comet-watch';
import { cometOf } from '../src/lib/uncharted/comet-path';
import { forecast, suggestLines } from '../src/lib/uncharted/company-plans';
import { BEST, type BayId, type Stop } from '../src/lib/uncharted/company-types';
import { newGame } from '../src/lib/uncharted/game';
import { canFly } from '../src/lib/uncharted/lines';
import { lineOf } from '../src/lib/uncharted/company-books';
import { guardConvoy, joinTheConvoy } from '../src/lib/uncharted/convoy-orders';
import { signSupply, supplyOffers } from '../src/lib/uncharted/fuel-supply';
import { hullClasses, hullIds, uses, type HullId, type UseId } from '../src/lib/uncharted/old-hulls';
import { convoysOf } from '../src/lib/uncharted/tanker-convoy';
import { ownerIds, type OwnerId } from '../src/lib/uncharted/owners';
import { contractPays, sign, signHold } from '../src/lib/uncharted/powers-contracts';
import { powersOf, withPowers } from '../src/lib/uncharted/powers-standing';
import { rivalsOf } from '../src/lib/uncharted/rivals';
import { orderRefit, refitOffer } from '../src/lib/uncharted/refit-orders';
import { slotIds, withStep } from '../src/lib/uncharted/refits';
import { storePrice } from '../src/lib/uncharted/goods';
import { lackOf, orderFor } from '../src/lib/uncharted/fab-orders';
import { pieces } from '../src/lib/uncharted/fab-pieces';
import type { PieceId } from '../src/lib/uncharted/fab-types';
import { offersFor, sendFor } from '../src/lib/uncharted/fab-crates';
import { ringLeft } from '../src/lib/uncharted/ring-orders';
import { regionIds, rockOf, rocksIn } from '../src/lib/uncharted/rocks';
import { goodsIn } from '../src/lib/uncharted/rooms';
import { moonSites } from '../src/lib/uncharted/moon-sites';
import { moons } from '../src/lib/uncharted/moons';
import { aimDriver } from '../src/lib/uncharted/mass-driver';
import { settleOutposts, tugPrice } from '../src/lib/uncharted/outposts';
import { towns } from '../src/lib/uncharted/towns';
import { RACK, HEAD_CASE, RIG_PRICE, drillDesk, drillOf } from '../src/lib/uncharted/drill';
import { BORE_EATS, boreOre, boreRate } from '../src/lib/uncharted/drill-bay';
import { HEADS_A_CASE, heads } from '../src/lib/uncharted/drill-run';
import { headIds, type DrillOrder, type HeadId, type RigId } from '../src/lib/uncharted/drill-types';
import { DAY, townIds, type Deed, type Did, type Game, type GoodsId, type TownId } from '../src/lib/uncharted/types';

const flag = (name: string) => process.argv.find((a) => a.startsWith('--' + name + '='))?.split('=')[1];
const DAYS = Number(flag('days') ?? 1_000), SEEDS = Number(flag('seeds') ?? 7);
const only = flag('only')?.split(',');
const START = 250 * DAY;
const ok = (d: Did) => { if ('no' in d) throw new Error(d.no); return d.game; };
const mid = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

/** A captain with one rock of this ore near Ceres, a shaft in it, and a company. */
function begin(seed: number, ore: GoodsId, purse = 30_000, paidIn = 10_000) {
  for (let s = seed * 1_000; s < seed * 1_000 + 500; s++) {
    const fresh = newGame(s, 2_461_400.5 + seed * 97);
    for (const region of regionIds.slice(0, 3)) for (const id of rocksIn(fresh, region)) {
      const rock = rockOf(id);
      if (!rock?.solid || rock.site?.ore !== ore || rock.metres < 350) continue;
      const deed: Deed = { site: id, day: 240, price: 2_500, taken: 0, state: 'held', outpost: { ready: START, pods: 0, at: START, works: ['drill'], seen: 99 }, base: { rooms: [{ id: 'shaft', since: 0, ready: 1 }], cut: 1 } };
      const game: Game = { ...fresh, at: START, purse, inPort: true, world: 'ceres', deeds: [deed], call: { town: 'occator', since: START, berthPaid: true, rounds: 0 }, tally: { ...fresh.tally, visited: ['highport', 'shackleton', 'phobos-yard', 'occator'] } };
      return { site: id, game: ok(transfer(ok(buyVi(ok(register(game, 'Test')))), paidIn)) };
    }
  }
  throw new Error('No solid rock of ' + ore + ' over 350 m in 500 saves.');
}
const run = (game: Game, days: number) => { const at = game.at + days * DAY; return settleCompany({ ...game, at }); };
const total = (game: Game) => game.purse + game.company!.account;

if (!only || only.includes('lines')) {
  console.log('\nOne Mule, credits a day over ' + DAYS + ' days, the middle of ' + SEEDS + ' saves. Hired out she earns 80.');
  const loops: [string, (site: string) => Stop[]][] = [
    ['rock – Occator', (s) => [{ at: 'occator', loads: ['needs', 'trade'] }, { at: s, loads: ['makes'] }]],
    ['rock – Mars', (s) => [{ at: 'phobos-yard', loads: ['needs', 'trade'] }, { at: s, loads: ['makes'] }]],
    ['rock – Highport', (s) => [{ at: 'highport', loads: ['needs', 'trade'] }, { at: s, loads: ['makes'] }]],
    ['rock – best port', (s) => [{ at: BEST, loads: ['needs', 'trade'] }, { at: s, loads: ['makes'] }]],
    ['rock – Vesta – Occator', (s) => [{ at: 'occator', loads: ['needs', 'trade'] }, { at: s, loads: ['makes'] }, { at: 'rheasilvia', loads: ['needs', 'trade'] }]],
    ['Highport – Moon', () => [{ at: 'highport', loads: ['trade'] }, { at: 'shackleton', loads: ['trade'] }]],
    ['Highport – Mars', () => [{ at: 'highport', loads: ['trade'] }, { at: 'phobos-yard', loads: ['trade'] }]],
    ['Highport – Occator', () => [{ at: 'highport', loads: ['trade'] }, { at: 'occator', loads: ['trade'] }]],
  ];
  for (const ore of ['iron-nickel', 'ice', 'basalt'] as GoodsId[]) for (const [name, stops] of loops) {
    if (ore !== 'iron-nickel' && !name.startsWith('rock')) continue;
    const rows = Array.from({ length: SEEDS }, (_, i) => {
      const { game, site } = begin(i + 1, ore);
      const end = run(ok(startLine(game, VI.id, stops(site))), DAYS);
      return { day: (total(end) - total(game)) / DAYS, loops: end.company!.lines[0].loops };
    });
    console.log('  ' + (ore + ', ').padEnd(13) + name.padEnd(24) + Math.round(mid(rows.map((r) => r.day))).toString().padStart(6) + '   (' + Math.round(Math.min(...rows.map((r) => r.day))) + ' to ' + Math.round(Math.max(...rows.map((r) => r.day))) + '), ' + mid(rows.map((r) => r.loops)) + ' loops');
  }
}
if (!only || only.includes('classes')) {
  const trade = (at: string): Stop => ({ at, loads: ['needs', 'trade'] }), own = (at: string): Stop => ({ at, loads: ['makes'] });
  const ways: [string, ((site: string) => Stop[])[]][] = [
    ['near', [(s) => [trade('occator'), own(s)], () => [trade('highport'), trade('shackleton')]]],
    ['middle', [(s) => [trade('highport'), own(s)], () => [trade('highport'), trade('occator')], () => [trade('highport'), trade('phobos-yard')], () => [trade('occator'), trade('rheasilvia')]]],
    ['far', [(s) => [trade('callisto'), own(s)], ...(['callisto', 'titan', 'titania', 'triton'] as const).map((port) => () => [trade('highport'), trade(port)]), () => [trade('occator'), trade('callisto')], (s) => [trade('highport'), own(s), trade('callisto')]]],
  ];
  const games = (['iron-nickel', 'ice'] as GoodsId[]).map((ore) => [ore, Array.from({ length: Math.min(SEEDS, 5) }, (_, i) => begin(i + 1, ore, 90_000, 60_000))] as const);
  const stops = (list: Stop[], site: string) => list.map((s) => (s.at === site ? 'rock' : s.at)).join('–');
  console.log('\nEvery class on her best line, credits a day over ' + DAYS + ' days, the middle of ' + Math.min(SEEDS, 5) + ' saves, and the days until she has paid for herself, freighter works and all.');
  console.log('  ' + 'class'.padEnd(13) + 'price'.padStart(7) + ways.map(([name]) => name.padStart(8) + 'days'.padStart(6)).join('') + '   hired');
  for (const id of hullIds) for (const use of (['freighter', 'tanker', 'liner'] as const).filter((u) => hullClasses[id].trim && hullClasses[id].uses.includes(u))) {
    const kind = hullClasses[id], price = kind.price + uses[use].price * kind.size;
    // A far loop is most of a year, so it gets three times the days: else half of what she earns is still under way at the end.
    const best = ways.map(([name, lines]) => lines.flatMap((stopsOf) => games.flatMap(([ore, saves]) => {
      // A line without the rock is the same line with the other rock.
      if (ore === 'ice' && !stopsOf('rock').some((s) => s.at === 'rock')) return [];
      const rows = saves.map(({ game, site }) => {
        const known: Game = { ...game, tally: { ...game.tally, visited: [...townIds] }, oldShips: game.oldShips!.map((s) => (s.id === VI.id ? { ...s, hull: id, use } : s)) };
        const begun = startLine(known, VI.id, stopsOf(site));
        return 'no' in begun ? -Infinity : (total(run(begun.game, name === 'far' ? 3 * DAYS : DAYS)) - total(known)) / (name === 'far' ? 3 * DAYS : DAYS);
      });
      return [{ day: mid(rows), line: ore + ' ' + stops(stopsOf('rock'), 'rock') }];
    })).sort((a, b) => b.day - a.day)[0]);
    console.log('  ' + (kind.name + (kind.uses.length > 1 && use !== 'freighter' ? ', ' + use : '')).padEnd(20) + String(price).padStart(0) + best.map((b) => String(Math.round(b.day)).padStart(8) + (b.day > 0 ? String(Math.round(price / b.day)) : '-').padStart(6)).join('') + String(Math.round(uses[use].earns * kind.size)).padStart(8) + (flag('each') ? '   ' + best.map((b) => b.line).join(' | ') : ''));
  }
}
if (!only || only.includes('far')) {
  const days = 3_000, seeds = Math.min(3, SEEDS);
  console.log('\nOne Mule to the ports beyond the belt, credits a day over ' + days + ' days, the middle of ' + seeds + ' saves.');
  const loops: TownId[][] = [['highport', 'callisto'], ['occator', 'callisto'], ['highport', 'titan'], ['occator', 'titan'], ['callisto', 'titan'], ['highport', 'callisto', 'titan'], ['highport', 'titania'], ['highport', 'triton'], ['occator', 'pluto'], ['titania', 'triton', 'pluto']];
  for (const stops of loops) {
    const rows = Array.from({ length: seeds }, (_, i) => {
      const { game } = begin(i + 1, 'iron-nickel'), known: Game = { ...game, tally: { ...game.tally, visited: [...townIds] } };
      const end = run(ok(startLine(known, VI.id, stops.map((at): Stop => ({ at, loads: ['trade'] })))), days);
      return { day: (total(end) - total(known)) / days, loops: end.company!.lines[0].loops };
    });
    console.log('  ' + stops.map((id) => towns[id].name.split(' ')[0]).join(' – ').padEnd(37) + Math.round(mid(rows.map((r) => r.day))).toString().padStart(6) + '   (' + Math.round(Math.min(...rows.map((r) => r.day))) + ' to ' + Math.round(Math.max(...rows.map((r) => r.day))) + '), ' + mid(rows.map((r) => r.loops)) + ' loops');
  }
}
/** One more Mule, paid for. */
const mule = (game: Game, n: number): Game => ({ ...game, oldShips: [...game.oldShips!, { id: 'ship/new' + n, hull: 'mule', name: 'New ' + n, sound: 90, cost: MULE, works: game.oldShips![0].works, due: game.at, use: 'freighter', ready: game.at, paid: game.at }] });
const MULE = hullClasses.mule.price + 3_200;
if (!only || only.includes('bases')) {
  console.log('\nA base with plants, a Mule to Occator and one to Highport, against the same two Mules and no plants.');
  const plans: [GoodsId, BayId[]][] = [
    ['ice', ['sun', 'habitat', 'greenhouse']],
    ['ice', ['sun', 'habitat', 'greenhouse', 'sun', 'greenhouse', 'greenhouse', 'sun', 'still']],
    ['basalt', ['sun', 'habitat', 'kiln']],
    ['iron-nickel', ['sun', 'sun', 'habitat', 'smelter', 'workshop']],
    ['iron-nickel', ['sun', 'sun', 'habitat', 'drill']],
    ['iron-nickel', ['sun', 'sun', 'habitat', 'deepbore']],
    ['ice', ['sun', 'sun', 'habitat', 'deepbore']],
    ['iron-nickel', ['reactor', 'habitat', 'smelter', 'furnace', 'toolshop', 'sun', 'sun']],
    ['iron-nickel', ['reactor', 'habitat', 'smelter', 'furnace', 'toolshop', 'sun', 'sun', 'deepbore']],
    ['iron-nickel', ['reactor', 'habitat', 'smelter', 'furnace', 'toolshop', 'sun', 'sun', 'drill']],
    ['iron-nickel', ['reactor', 'habitat', 'smelter', 'workshop', 'sun', 'drill', 'habitat', 'slip']],
  ];
  for (const [ore, plan] of plans) {
    const rows = Array.from({ length: SEEDS }, (_, i) => {
      const { game, site } = begin(i + 1, ore, 60_000, 40_000);
      const near: Stop[] = [{ at: 'occator', loads: ['needs', 'trade'] }, { at: site, loads: ['makes'] }], far: Stop[] = [{ at: 'highport', loads: ['needs', 'trade'] }, { at: site, loads: ['makes'] }];
      const fleet = ok(startLine(mule(ok(startLine(game, VI.id, near)), 0), 'ship/new0', far));
      let now = fleet, plain = fleet, paid = Infinity, late = 0;
      for (const id of plan) if (deedAt(now, site)!.gallery!.bays.length < galleryFor(rockOf(site)!.metres)) now = ok(orderBay(now, site, id));
      for (let d = 20; d <= DAYS; d += 20) {
        now = run(now, 20); plain = run(plain, 20);
        if (total(now) < total(plain)) paid = Infinity; else if (paid === Infinity) paid = d;
        if (d === DAYS - 400) late = total(now) - total(plain);
      }
      return { paid, more: (total(now) - total(plain) - late) / 400, all: (total(now) - total(fleet)) / DAYS, open: deedAt(now, site)!.gallery!.bays.filter((b) => b.ready).length };
    });
    console.log('  ' + (ore + ': ').padEnd(13) + plan.map((id) => bays[id].name).join(', ') + '\n      ' + mid(rows.map((r) => r.open)) + ' of ' + plan.length + ' open, paid for after ' + mid(rows.map((r) => r.paid)) + ' days, in the end ' + Math.round(mid(rows.map((r) => r.more))) + ' a day more than without; ' + Math.round(mid(rows.map((r) => r.all))) + ' a day in all');
  }
}
/** A solid rock with this ore in the same save, with a drill and a shaft. */
function rockOn(game: Game, ore: GoodsId, far = false): Deed | undefined {
  for (const region of far ? regionIds : regionIds.slice(0, 4)) for (const id of rocksIn(game, region)) {
    const rock = rockOf(id);
    if (rock?.solid && rock.site?.ore === ore && rock.metres >= 180 && !game.deeds.some((d) => d.site === id))
      return { site: id, day: Math.floor(game.at / DAY), price: 2_500, taken: 0, state: 'held', outpost: { ready: game.at, pods: 0, at: game.at, works: ['drill'], seen: 99 }, base: { rooms: [{ id: 'shaft', since: 0, ready: 1 }], cut: 1 } };
  }
}
/** Every bay a size larger, for as many sizes as --grow says. The parts are paid for and put in store, as if a ship had brought them. */
function enlarged(game: Game, size: number): Game {
  if (size > Number(flag('grow') ?? 0)) return game;
  for (const { site } of game.deeds) for (const [n, b] of (deedAt(game, site)?.gallery?.bays ?? []).entries()) {
    if (!b.ready || growHold(game, site, n)) continue;
    const kit = bays[b.id].grow![size - 1], deed = deedAt(game, site)!, store = { ...deed.gallery!.store };
    for (const goods of goodsIn(kit)) store[goods] = (store[goods] ?? 0) + kit[goods]!;
    const cost = goodsIn(kit).reduce((sum, goods) => sum + kit[goods]! * 1.2 * (goods === 'electronics' ? 600 : storePrice(goods)), 0);
    game = ok(growBay({ ...game, purse: game.purse - cost, deeds: game.deeds.map((d) => (d === deed ? { ...deed, gallery: { ...deed.gallery!, store } } : d)) }, site, n));
  }
  return game;
}
if (!only || only.includes('chains')) {
  console.log('\nBases that feed one another, against the same rocks and ships without a plant. The last 400 of ' + DAYS + ' days, the middle of ' + SEEDS + ' saves.');
  interface Chain { name: string; rocks: [GoodsId, BayId[]][]; lines: string[][] }
  const chains: Chain[] = [
    { name: 'Smelter and workshop', rocks: [['iron-nickel', ['reactor', 'habitat', 'smelter', 'workshop', 'sun']]], lines: [['occator', '0'], ['highport', '0']] },
    { name: 'Glass alone', rocks: [['basalt', ['reactor', 'habitat', 'glassworks', 'drill']]], lines: [['occator', '0'], ['highport', '0']] },
    { name: 'Solar sheet', rocks: [['basalt', ['reactor', 'habitat', 'glassworks', 'sheetmill', 'drill']]], lines: [['occator', '0'], ['highport', '0']] },
    { name: 'Medicine', rocks: [['basalt', ['reactor', 'habitat', 'glassworks', 'drill']], ['ice', ['sun', 'sun', 'habitat', 'greenhouse', 'vats']]], lines: [['occator', '0', '1'], ['highport', '0']] },
    { name: 'Cobalt, and no plant', rocks: [['cobalt', []], ['iron-nickel', ['reactor', 'habitat', 'smelter', 'workshop', 'sun']]], lines: [['occator', '0', '1'], ['occator', '1'], ['highport', '1']] },
    { name: 'Drill heads', rocks: [['cobalt', []], ['iron-nickel', ['reactor', 'habitat', 'smelter', 'furnace', 'toolshop', 'habitat', 'reactor', 'drill']]], lines: [['occator', '0', '1'], ['occator', '1'], ['highport', '1']] },
    { name: 'Hull sections', rocks: [['tar', ['sun', 'habitat', 'cracker']], ['iron-nickel', ['reactor', 'habitat', 'smelter', 'frameshop', 'drill', 'reactor', 'habitat']]], lines: [['occator', '0', '1'], ['occator', '1'], ['highport', '1'], ['phobos-yard', '1']] },
    { name: 'Work drones', rocks: [['iron-nickel', ['reactor', 'habitat', 'smelter', 'workshop', 'reactor', 'habitat', 'droneshop', 'drill']]], lines: [['occator', '0'], ['highport', '0']] },
    { name: 'All of them', rocks: [['basalt', ['reactor', 'habitat', 'glassworks', 'sheetmill', 'drill']], ['ice', ['sun', 'sun', 'habitat', 'greenhouse', 'vats']], ['iron-nickel', ['reactor', 'habitat', 'smelter', 'furnace', 'toolshop', 'habitat', 'reactor', 'drill']], ['cobalt', []]], lines: [['occator', '0', '1'], ['occator', '3', '2'], ['occator', '2'], ['highport', '2'], ['phobos-yard', '1', '0']] },
  ];
  for (const { name, rocks, lines } of chains) {
    if (flag('chain') && !name.toLowerCase().includes(flag('chain')!)) continue;
    const rows = Array.from({ length: SEEDS }, (_, i) => {
      const { game, site } = begin(i + 1, rocks.find(([ore]) => ore !== 'cobalt' && ore !== 'tar')![0], 60_000, 50_000);
      let now = game;
      const sites: string[] = [];
      for (const [ore] of rocks) {
        const own = now.deeds.find((d) => d.site === site && siteOf(d.site)!.ore === ore && !sites.includes(d.site)), rock = own ?? rockOn(now, ore, ore === 'cobalt' || ore === 'tar');
        if (!rock) return;
        sites.push(rock.site);
        if (!own) now = { ...now, deeds: [...now.deeds, rock] };
      }
      // Ships enough, and a rank that lets them fly.
      for (let n = 1; n < lines.length; n++) now = mule(now, n);
      now = { ...now, purse: now.purse + 200_000 };
      for (const [n, line] of lines.entries()) {
        const next = startLine(now, n ? 'ship/new' + n : VI.id, line.map((at) => (sites[Number(at)] ? { at: sites[Number(at)], loads: ['makes'] } : { at, loads: ['needs', 'trade'] })));
        now = ok(next);
      }
      let plain = now;
      for (const [n, [, plan]] of rocks.entries()) for (const id of plan) if (deedAt(now, sites[n])!.gallery!.bays.length < galleryFor(rockOf(sites[n])!.metres)) {
        now = ok(orderBay(now, sites[n], id));
        const e = bays[id].kit.electronics, at = deedAt(now, sites[n])!;
        if (e) now = { ...now, purse: now.purse - 600 * e, deeds: now.deeds.map((x) => (x === at ? { ...at, gallery: { ...at.gallery!, store: { ...at.gallery!.store, electronics: (at.gallery!.store.electronics ?? 0) + e } } } : x)) };
      }
      const start = now, ran = new Map<string, number[]>();
      let late = 0, before = 0, least = Infinity;
      for (let d = 10; d <= DAYS; d += 10) {
        now = run(now, 10); plain = run(plain, 10);
        if (d === 200 || d === 400) now = enlarged(now, d / 200);
        least = Math.min(least, now.company!.account);
        if (d === DAYS - 400) { late = total(now); before = total(plain); }
        if (d > DAYS - 400) for (const deed of now.deeds) for (const b of deed.gallery?.bays ?? []) if (bays[b.id].to) ran.set(b.id, [...(ran.get(b.id) ?? []), b.ran ?? 0]);
      }
      if (process.argv.includes('--trace')) for (const deed of now.deeds) console.log('      ', siteOf(deed.site)!.ore, JSON.stringify(deed.gallery?.store), deed.gallery?.bays.map((b) => b.id + (b.ready ? '' : '?') + (b.ran ?? '')).join(' '), (deed.gallery?.short ?? []).join(','));
      if (process.argv.includes('--trace')) for (const l of now.company!.lines) console.log('       ', l.ship, l.stops.map((p) => p.at.split('/').slice(0, 2).join('/')).join('–'), l.laid ? 'laid' : '', JSON.stringify(l.last), l.loops, JSON.stringify(l.cargo));
      return { more: (total(now) - late) / 400, plain: (total(plain) - before) / 400, least, all: (total(now) - total(start)) / DAYS, ran: [...ran].map(([id, list]) => [id, list.reduce((n, x) => n + x, 0) / list.length] as const), alerts: alerts(now).map((a) => a.text), open: now.deeds.reduce((n, d) => n + (d.gallery?.bays.filter((b) => b.ready).length ?? 0), 0) };
    }).flatMap((row) => row ?? []);
    const pace = new Map<string, number[]>();
    for (const row of rows) for (const [id, share] of row.ran) pace.set(id, [...(pace.get(id) ?? []), share]);
    console.log('  ' + name.padEnd(22) + (Math.round(mid(rows.map((r) => r.more))) + ' a day, ' + Math.round(mid(rows.map((r) => r.plain))) + ' without plants').padEnd(38) + mid(rows.map((r) => r.open)) + ' of ' + rocks.reduce((n, [, plan]) => n + plan.length, 0) + ' bays; the account never under ' + Math.round(Math.min(...rows.map((r) => r.least))) + '\n      ' + [...pace].map(([id, list]) => bays[id as BayId].name + ' ' + Math.round(100 * mid(list)) + '%').join(', '));
    const said = new Map<string, number>();
    for (const row of rows) for (const text of row.alerts) { const kind = text.replace(/^The store at [^.]*? is/, 'A store is').replace(/^[A-Z][a-z]+ [A-Z][a-z]+ (waits|is|runs|brings)/, 'One $1'); said.set(kind, (said.get(kind) ?? 0) + 1); }
    if (said.size) console.log('      said: ' + [...said].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([text, n]) => n + '× ' + text).join(' '));
  }
}
if (!only || only.includes('fuel')) {
  // Auntie Vi flies between the rock and Occator in every one of them and brings what the base needs. What differs is the other two ships, and the bays.
  type Two = { name: string; hull: HullId; use: UseId; plan: BayId[]; ore?: GoodsId; convoy?: 'nobody' | 'cutter'; signs?: true };
  const fuelBays: BayId[] = ['reactor', 'habitat', 'refinery', 'drill', 'tankfarm'];
  const plans: Two[] = [
    { name: 'Two Mules, iron as it is', hull: 'mule', use: 'freighter', plan: [], ore: 'iron-nickel' },
    { name: 'Two Mules, ice as it is', hull: 'mule', use: 'freighter', plan: [] },
    { name: 'Two tankers, ice as it is', hull: 'pelican', use: 'tanker', plan: [] },
    { name: 'Two tankers and a still', hull: 'pelican', use: 'tanker', plan: ['sun', 'habitat', 'still'] },
    { name: 'Refinery, two Mules', hull: 'mule', use: 'freighter', plan: fuelBays },
    { name: 'Refinery, two tankers', hull: 'pelican', use: 'tanker', plan: fuelBays },
    { name: '… in a convoy', hull: 'pelican', use: 'tanker', plan: fuelBays, convoy: 'nobody' },
    { name: '… with a hired cutter', hull: 'pelican', use: 'tanker', plan: fuelBays, convoy: 'cutter' },
    { name: '… and with contracts', hull: 'pelican', use: 'tanker', plan: fuelBays, convoy: 'cutter', signs: true },
  ];
  const ports: TownId[] = ['occator', 'highport', 'phobos-yard', 'rheasilvia'];
  console.log('\nA refinery and two tankers beside two freighters, on one rock of ice. Credits a day over the last 400 of ' + DAYS + ' days, the middle of ' + SEEDS + ' saves. A third ship brings the stores in all of them.');
  for (const two of plans) {
    const rows = Array.from({ length: SEEDS }, (_, i) => {
      const { game, site } = begin(i + 1, two.ore ?? 'ice', 200_000, 90_000);
      const known: Game = { ...game, tally: { ...game.tally, visited: [...new Set([...game.tally.visited, ...ports])] } };
      let now = ok(startLine(known, VI.id, [{ at: 'occator', loads: ['needs', 'trade'] }, { at: site, loads: ['makes'] }]));
      const kind = hullClasses[two.hull], price = kind.price + uses[two.use].price * kind.size, before = total(now);
      for (const n of [0, 1]) now = { ...now, oldShips: [...now.oldShips!, { ...now.oldShips![0], id: 'ship/new' + n, hull: two.hull, use: two.use, name: 'New ' + n, sound: 90, cost: price }], purse: now.purse - price };
      for (const id of two.plan) {
        now = ok(orderBay(now, site, id));
        const e = bays[id].kit.electronics, at = deedAt(now, site)!;
        if (e) now = { ...now, purse: now.purse - 600 * e, deeds: now.deeds.map((x) => (x === at ? { ...at, gallery: { ...at.gallery!, store: { ...at.gallery!.store, electronics: (at.gallery!.store.electronics ?? 0) + e } } } : x)) };
      }
      // Each captain gives the two the best line there is on the day the plant opens.
      const laneTo = (port: TownId): Stop[] => [{ at: port, loads: two.use === 'tanker' ? ['needs'] : ['needs', 'trade'] }, { at: site, loads: ['makes'] }];
      const best = (g: Game, ship: string) => ports.map((port) => ({ port, day: forecast(g, ship, laneTo(port)).perDay })).sort((a, b) => b.day - a.day)[0].port;
      const send = (g: Game) => {
        for (const n of [0, 1]) { const id = 'ship/new' + n, port = two.convoy && n ? undefined : best(g, id); if (port) g = ok(lineOf(g, id) ? changeStops(g, id, laneTo(port)) : startLine(g, id, laneTo(port))); }
        return g;
      };
      now = send(now);
      let late = 0, kept = 0, signed = 0, back = Infinity;
      const seen = (g: Game) => (g.company!.fuel?.supply ?? []).reduce((n, s) => n + s.kept, 0);
      const ran: number[] = [];
      for (let d = 10; d <= DAYS; d += 10) {
        now = run(now, 10);
        if (two.plan.length && d === 200) {
          now = send(now);
          if (two.convoy) { now = ok(joinTheConvoy(now, 'ship/new0', 'ship/new1')); if (two.convoy === 'cutter') now = ok(guardConvoy(now, convoysOf(now)[0].id, 'cutter')); }
        }
        // One contract at a time, with the port they call at anyway.
        if (two.signs && d >= 200 && !now.company!.fuel?.supply?.length) {
          const offer = supplyOffers(now).find((o) => lineOf(now, 'ship/new0')!.stops.some((stop) => stop.at === o.town) && two.plan.includes('refinery') && o.goods !== 'reactor-fuel');
          if (offer) { now = ok(signSupply(now, offer.id)); signed++; }
        }
        kept = Math.max(kept, seen(now));
        if (total(now) < before) back = Infinity; else if (back === Infinity) back = d;
        if (d === DAYS - 400) late = total(now);
        if (d > DAYS - 400) ran.push(deedAt(now, site)!.gallery?.bays.find((b) => b.id === 'refinery' || b.id === 'still')?.ran ?? 0);
      }
      return { day: (total(now) - late) / 400, paid: total(now) - before, ran: ran.reduce((n, x) => n + x, 0) / ran.length, kept, signed, back };
    });
    console.log('  ' + two.name.padEnd(30) + Math.round(mid(rows.map((r) => r.day))).toString().padStart(6) + '   (' + Math.round(Math.min(...rows.map((r) => r.day))) + ' to ' + Math.round(Math.max(...rows.map((r) => r.day))) + '), after ' + DAYS + ' days ' + Math.round(mid(rows.map((r) => r.paid))) + ' cr' + (two.plan.length ? ', ships and bays paid back on day ' + mid(rows.map((r) => r.back)) + ', the plant ran at ' + Math.round(100 * mid(rows.map((r) => r.ran))) + '%' : '') + (two.signs ? ', ' + mid(rows.map((r) => r.kept)) + ' months kept in a row at best, ' + mid(rows.map((r) => r.signed)) + ' signed' : ''));
  }
}
/** What a rock costs from nothing: the paper, a rig, a second drill and a shaft, at an outfitter's prices. */
const GROUND = 9_000;
/** The step that is paid back soonest on her line, if that takes less than a year. */
function refit(game: Game, id: string): Game {
  const ship = game.oldShips!.find((s) => s.id === id)!, line = game.company!.lines.find((l) => l.ship === id);
  if (!line || ship.refit) return game;
  const bare = forecast(game, id, line.stops).perDay;
  const best = slotIds.flatMap((slot) => {
    const offer = refitOffer(game, ship, slot);
    if (!offer || offer.hold) return [];
    const gain = forecast({ ...game, oldShips: game.oldShips!.map((s) => (s === ship ? withStep(ship, slot) : s)) }, id, line.stops).perDay - bare;
    return gain > 0 ? [{ slot, days: offer.price / gain }] : [];
  }).sort((a, b) => a.days - b.days)[0];
  return best && best.days < 365 ? ok(orderRefit(game, id, best.slot)) : game;
}
if (!only || only.includes('comets')) {
  console.log('\nA concern with 400,000 cr that stops a comet, lays a base in it and gives it one Mule, against the same one that does not. The middle of ' + Math.min(SEEDS, 5) + ' saves.');
  const live = (game: Game, days: number) => { const at = game.at + days * DAY; return settleComets(settleCompany({ ...game, at }), game.at); };
  for (const id of ['comet-1', 'comet-3', 'comet-4', 'comet-5'] as const) for (const engine of ['steam', 'torch'] as const) {
    const rows = Array.from({ length: Math.min(SEEDS, 5) }, (_, i) => {
      const { game } = begin(i + 1, 'iron-nickel', 20_000, 10_000);
      let now = mule({ ...game, epoch: 2_461_400.5, company: { ...game.company!, account: 400_000 } }, 0);
      while (gangHold(now, id)) { if (now.at > 3_000 * DAY) return; now = { ...now, at: now.at + 10 * DAY }; }
      let plain = now;
      const sent = now.at, before = total(now);
      now = ok(sendGang(now, id));
      let still = 0, paid = Infinity, spent = 0;
      const part: number[] = [];
      for (let d = 10; d <= 3_000; d += 10) {
        now = live(now, 10); plain = live(plain, 10);
        const { chase, stopped } = cometLog(now);
        if (chase?.step === 'met') { if (chase.owner) return; const [route] = routesFor(now).slice(-1); now = ok(stopComet(now, { engine, route, place: 'ceres' })); }
        if (!still && stopped) {
          const deed = now.deeds.at(-1)!;
          still = d; spent = before - total(now) + GROUND;
          now = { ...now, company: { ...now.company!, account: now.company!.account - GROUND }, deeds: now.deeds.map((x) => (x === deed ? { ...x, outpost: { ready: now.at, pods: 0, at: now.at, works: ['drill'], seen: 99 }, base: { rooms: [{ id: 'shaft', since: 0, ready: 1 }], cut: 1 } } : x)) };
          for (const bay of ['reactor', 'habitat', 'drill'] as BayId[]) now = ok(orderBay(now, deed.site, bay));
          now = ok(startLine(now, 'ship/new0', [{ at: 'occator', loads: ['needs'] }, { at: deed.site, loads: ['makes'] }, { at: 'highport', loads: ['needs'] }]));
        }
        if (still && d % 365 < 10) part.push(total(now) - total(plain));
        if (total(now) < total(plain)) paid = Infinity; else if (paid === Infinity) paid = d;
      }
      return { still, paid, spent, year: part, left: now.deeds.at(-1)!.taken, sent };
    }).filter((r) => r !== undefined);
    if (!rows.length) { console.log('  ' + cometOf(id)!.name + ', ' + engine + ': nobody got it'); continue; }
    console.log('  ' + (cometOf(id)!.name + ', ' + engine).padEnd(26) + 'still after ' + mid(rows.map((r) => r.still)) + ' days for ' + mid(rows.map((r) => r.spent)).toLocaleString('en') + ' cr, paid back on day ' + mid(rows.map((r) => r.paid)) + ', after 3,000 days ' + mid(rows.map((r) => r.year.at(-1)!)).toLocaleString('en') + ' cr ahead (' + Math.min(...rows.map((r) => r.year.at(-1)!)).toLocaleString('en') + ' to ' + Math.max(...rows.map((r) => r.year.at(-1)!)).toLocaleString('en') + '), ' + mid(rows.map((r) => r.left)) + ' pods dug');
  }
}
for (const bot of ['ships', 'refits', 'plants', 'makers'] as const) {
  // The other two put nothing into the ground.
  const builds = bot === 'plants' || bot === 'makers';
  if (!only || only.includes(bot)) {
    console.log('\nA captain who puts everything back into ' + ({ ships: 'ships', refits: 'ships, and refits them when there are no papers for more', plants: 'ships, rocks and plants, and builds the Ring', makers: 'ships, and bases that feed one another' })[bot] + ': the day each rank comes.');
    const plans: Partial<Record<GoodsId, BayId[]>> = bot === 'makers' ? {
      'iron-nickel': ['reactor', 'habitat', 'smelter', 'workshop', 'reactor', 'habitat', 'droneshop', 'drill'],
      basalt: ['reactor', 'habitat', 'glassworks', 'sheetmill', 'drill'],
      ice: ['sun', 'sun', 'habitat', 'greenhouse', 'vats'],
    } : {
      'iron-nickel': ['sun', 'sun', 'habitat', 'smelter', 'workshop', 'sun', 'drill', 'slip'],
      basalt: ['sun', 'habitat', 'kiln', 'drill', 'sun'],
      ice: ['sun', 'habitat', 'greenhouse', 'still', 'sun', 'drill', 'greenhouse', 'sun'],
    };
    for (let i = 1; i <= Math.min(SEEDS, 5); i++) {
      const { game } = begin(i, 'iron-nickel', 9_500, 5_000);
      let now = game, rank = rankOf(now).n, stage = 0;
      const got: string[] = [];
      const spend = (cr: number) => { now = { ...now, company: { ...now.company!, account: now.company!.account - cr } }; };
      for (let d = 0; d <= 2_500; d += 10) {
        now = run(now, 10);
        const funds = () => now.company!.account, r = rankOf(now);
        if (builds) {
          // Electronics come with the captain: nobody near Ceres sells them.
          for (const deed of now.deeds) {
            const bay = plans[siteOf(deed.site)!.ore]?.[deed.gallery?.bays.length ?? 0];
            if (!deed.gallery || !bay || funds() < 4_000 || deed.gallery.bays.some((b) => b.ready === undefined)) continue;
            const next = orderBay(now, deed.site, bay);
            if ('no' in next) continue;
            now = next.game;
            const e = bays[bay].kit.electronics;
            if (e) { spend(e * 600); const at = deedAt(now, deed.site)!; now = { ...now, deeds: now.deeds.map((x) => (x === at ? { ...at, gallery: { ...at.gallery!, store: { ...at.gallery!.store, electronics: (at.gallery!.store.electronics ?? 0) + e } } } : x)) }; }
          }
          for (const ore of ['ice', 'basalt'] as GoodsId[]) {
            const rock = !now.deeds.some((x) => siteOf(x.site)!.ore === ore) && funds() > GROUND * 1.3 && rockOn(now, ore);
            if (rock) { spend(GROUND); now = { ...now, deeds: [...now.deeds, rock] }; }
          }
        }
        if (funds() > MULE * 1.5 && now.oldShips!.length < r.papers) { now = mule(now, d); spend(MULE); }
        for (const s of now.oldShips!) if (canFly(s) && !lineHold(now, s.id)) {
          // Every base gets a ship before the best line gets a second one.
          const bare = builds && now.deeds.find((x) => !now.company!.lines.some((l) => l.stops.some((p) => p.at === x.site)));
          const stops: Stop[] | undefined = bare ? [{ at: 'highport', loads: ['needs', 'trade'] }, { at: 'occator', loads: ['needs', 'trade'] }, { at: bare.site, loads: ['ring', 'makes'] }] : suggestLines(now, s.id, 1, bot === 'makers' ? 40 : 24)[0]?.stops;
          if (stops) now = ok(startLine(now, s.id, stops));
        }
        if (bot === 'refits' && now.oldShips!.length >= r.papers) now = refit(now, now.oldShips![(d / 10) % now.oldShips!.length].id);
        if (r.n > rank) { rank = r.n; got.push(ranks[rank].name + ' day ' + d); }
        // The workshop stands still while the Ring waits for metals.
        if (bot === 'plants') for (const deed of now.deeds) for (const [n, b] of (deed.gallery?.bays ?? []).entries()) if (b.id === 'workshop' && b.ready && b.ready <= now.at && !!b.rest !== (ringLeft(now, 'metals') > 0 && ringLeft(now, 'machinery') === 0)) now = ok(restBay(now, deed.site, n, !b.rest));
        if (process.argv.includes('--trace') && bot === 'plants' && d % 200 === 0) console.log(d, JSON.stringify(now.ring), now.deeds.map((x) => siteOf(x.site)!.ore + ' ' + JSON.stringify(x.gallery?.store) + ' ' + x.gallery?.bays.map((b) => b.id + (b.ready ? '' : '?') + (b.ran ?? '')).join(',')).join(' | '));
        const open = now.ring?.stage ?? 0;
        if (open > stage) { stage = open; got.push('Ring ' + stage + ' day ' + d); }
      }
      const at = new Map<string, number>();
      for (const l of now.company!.lines) { const k = l.stops.map((p) => p.at.split('/')[0]).join('–'); at.set(k, (at.get(k) ?? 0) + 1); }
      console.log('  ' + got.join(', ') + '\n      at the end ' + worth(now).toLocaleString('en') + ' cr, ' + now.oldShips!.length + ' ships: ' + [...at].map(([k, n]) => n + ' ' + k).join(', ') + (builds ? '; bays ' + now.deeds.map((x) => x.gallery?.bays.filter((b) => b.ready).length ?? 0).join('+') : ''));
    }
  }
}
if (!only || only.includes('powers')) {
  const first = Number(flag('first') ?? 1);
  console.log('\nThe captain with the ships, and what the powers make of it: worth after 1,000 and after 2,500 days, and the day of the last rank.');
  const PORTS = ['highport', 'shackleton', 'phobos-yard', 'occator'] as const;
  type How = 'alone' | 'all' | 'signs' | OwnerId;
  /** What each of them has come to. */
  const played = (seed: number, how: How) => {
    let now = begin(seed, 'iron-nickel', 9_500, 5_000).game, early = 0, mogul = 0;
    const lent = new Map<string, string>(), ends = new Map<string, number>(), pays = new Map<string, number>();
    const liked = how === 'all' ? ownerIds : how === 'alone' || how === 'signs' ? [] : [how];
    for (let d = 0; d <= 2_500; d += 10) {
      now = run(now, 10);
      if (liked.length) now = withPowers(now, { regard: { ...powersOf(now).regard, ...Object.fromEntries(liked.map((id) => [id, 70])) } });
      if (now.company!.account > MULE * 1.5 && now.oldShips!.length < rankOf(now).papers) { now = mule(now, d); now = { ...now, company: { ...now.company!, account: now.company!.account - MULE } }; }
      if (how === 'signs') {
        // A ship whose contract is over goes back to the best line there is.
        for (const [id, ship] of lent) if (!powersOf(now).signed.some((c) => c.id === id)) { lent.delete(id); const plan = suggestLines(now, ship, 1, 24)[0]; if (plan) now = ok(changeStops(now, ship, plan.stops)); }
        for (const offer of powersOf(now).offers) {
          // Of two that are against each other the second is gone with the first.
          if (offer.kind !== 'supply' || !powersOf(now).offers.includes(offer) || signHold(now, offer)) continue;
          const signed = ok(sign(now, offer.id)), free = signed.company!.lines.filter((l) => ![...lent.values()].includes(l.ship));
          const plans = free.slice(0, 4).flatMap((l) => PORTS.filter((port) => port !== offer.town).map((port) => {
            const stops: Stop[] = [{ at: port, loads: [offer.goods!, 'trade'] }, { at: offer.town!, loads: ['trade'] }];
            return { ship: l.ship, stops, day: forecast(signed, l.ship, stops).perDay - forecast(signed, l.ship, l.stops).perDay };
          })).sort((a, b) => b.day - a.day);
          if (!plans[0]) continue;
          const next = changeStops(signed, plans[0].ship, plans[0].stops);
          if ('no' in next) continue;
          now = next.game;
          lent.set(offer.id, plans[0].ship);
          pays.set(offer.id, contractPays(offer));
        }
        for (const e of powersOf(now).ended) if (!e.by) ends.set(e.id, e.how === 'done' ? pays.get(e.id) ?? 0 : 0);
      }
      for (const s of now.oldShips!) if (canFly(s) && !lineHold(now, s.id)) { const plan = suggestLines(now, s.id, 1, 24)[0]; if (plan) now = ok(startLine(now, s.id, plan.stops)); }
      if (d === 1_000) early = worth(now);
      if (!mogul && rankOf(now).n === ranks.length - 1) mogul = d;
    }
    return { early, late: worth(now), mogul, kept: [...ends.values()].filter((cr) => cr > 0).length, lost: [...ends.values()].filter((cr) => cr <= 0).length, paid: [...ends.values()].reduce((n, cr) => n + cr, 0), others: rivalsOf(now).map((r) => r.id + ' ' + (r.gone ? r.gone.how : r.ships.length)).join(', ') };
  };
  const k = (cr: number) => (Math.round(cr / 1_000).toLocaleString('en') + 'k').padStart(7);
  for (let i = first; i < first + Math.min(SEEDS, 3); i++) for (const how of (flag('how')?.split(',') ?? ['alone', 'occator', 'earth-accord', 'jovian', 'all', 'signs']) as How[]) {
    const r = played(i, how);
    console.log('  save ' + i + ', ' + (({ alone: 'nobody in particular', all: 'a partner of them all', signs: 'signs for supplies' } as Record<string, string>)[how] ?? 'a partner of ' + how).padEnd(26) + k(r.early) + k(r.late) + '   ' + (r.mogul ? 'day ' + r.mogul : 'not yet') + (how === 'signs' ? '; ' + r.kept + ' contracts kept, ' + r.lost + ' not, ' + Math.round(r.paid).toLocaleString('en') + ' cr' : '') + '; others: ' + r.others);
  }
}

if (!only || only.includes('moons')) {
  const seeds = Math.min(SEEDS, 3);
  // What stands on each: power, people, then what earns there. The driver and its power come on top.
  const plans: Record<string, BayId[]> = {
    moon: ['reactor', 'habitat', 'habitat', 'reactor', 'drill', 'drill', 'drill', 'drill'], phobos: ['reactor', 'habitat', 'habitat', 'drill', 'drill'], deimos: ['reactor', 'habitat', 'habitat', 'drill', 'drill', 'still'],
    callisto: ['reactor', 'habitat', 'greenhouse', 'greenhouse', 'habitat', 'drill', 'greenhouse'], 'galileo-regio': ['reactor', 'habitat', 'habitat', 'drill', 'drill', 'smelter'], uruk: ['reactor', 'habitat', 'greenhouse', 'greenhouse', 'habitat', 'drill', 'greenhouse'],
    io: ['habitat', 'drill', 'drill'], titan: ['reactor', 'habitat', 'drill'], enceladus: ['reactor', 'habitat', 'drill', 'drill'], damascus: ['habitat', 'drill', 'drill'],
  };
  console.log('\nGround on the moons, credits a day, the middle of ' + seeds + ' saves over ' + DAYS + ' days, and three times as many past the belt. A tug alone; a Mule on her best line; then what a base adds to that in the second half of those days, as it is, with a second Mule on the same line, and with a mass driver.');
  console.log('  ' + ['ground', 'ore'].map((h) => h.padEnd(20)).join('') + ['paper', 'tug', 'Mule'].map((h) => h.padStart(7)).join('') + '  ' + 'her line'.padEnd(28) + '  base  paid after   and a Mule  paid after   and a driver  paid after   bays');
  for (const s of moonSites) {
    if (flag('site') && !flag('site')!.split(',').some((name) => s.id.includes(name))) continue;
    const moon = moons[s.moon], port = Object.values(towns).find((t) => t.world === s.near)!.id, days = ['callisto', 'titan'].includes(port) ? 3 * DAYS : DAYS, spell = Math.round(days / 40) * 20;
    const trade = (at: string): Stop => ({ at, loads: ['needs', 'trade'] }), own: Stop = { at: s.id, loads: ['makes'] };
    const lines: Stop[][] = [[trade(port), own], [trade(BEST), own], [trade(port), own, trade(BEST)], ...(port === 'shackleton' ? [[trade('highport'), own], [trade('shackleton'), own, trade('highport')]] : [[trade(port), own, trade('highport')]])];
    const rows = Array.from({ length: seeds }, (_, i) => {
      const { game: first } = begin(i + 1, 'iron-nickel', 200_000, 60_000);
      const ground = (tug: boolean): Game => ({ ...first, tally: { ...first.tally, visited: [...townIds] }, deeds: [{ site: s.id, day: 240, price: s.price, taken: 0, state: 'held', outpost: { ready: START, pods: 0, at: START, works: tug ? ['drill', 'tug'] : ['drill'], seen: 99, ...(tug ? { tug: { since: START, next: START + DAY, pods: 0, cr: 0 } } : {}) }, base: { rooms: (['shaft', 'dock'] as const).map((id) => ({ id, since: 0, ready: 1 })), cut: 1 } }] });
      const tug = tugPrice(s) ? (settleOutposts({ ...ground(true), at: START + days * DAY }).deeds[0].outpost!.tug?.cr ?? 0) / days : 0;
      const flown = lines.map((stops) => { const begun = ok(startLine(ground(false), VI.id, stops)); return { begun, stops, day: (total(run(begun, days)) - total(begun)) / days }; }).sort((a, b) => b.day - a.day)[0];
      const name = flown.stops.map((p) => (p.at === s.id ? 'ground' : p.at === BEST ? 'best' : towns[p.at as TownId].name.split(' ')[0])).join('–');
      const can = 'power' in moon.driver, far = mule(flown.begun, 1);
      // A second Mule brings filters from Mars in every case, or, past the belt, goes up and down to the port.
      const base = ok(startLine(far, 'ship/new1', days > DAYS ? [trade(port), own] : [trade('phobos-yard'), own, trade(port === 'phobos-yard' ? 'highport' : port)]));
      const live = plans[s.id.slice(5)] ?? plans[s.moon], fed: BayId[] = [...live, 'reactor', 'massdriver'];
      const built = (game: Game, plan: BayId[]) => plan.reduce((g, id) => {
        const next = ok(orderBay(g, s.id, id)), at = deedAt(next, s.id)!, kit = bays[id].kit;
        const cost = goodsIn(kit).reduce((sum, goods) => sum + kit[goods]! * 1.1 * (goods === 'electronics' ? 600 : storePrice(goods)), 0);
        return { ...next, purse: next.purse - cost, deeds: [{ ...at, gallery: { ...at.gallery!, store: goodsIn(kit).reduce((store, goods) => put(store, goods, kit[goods]!), at.gallery!.store) } }] };
      }, game);
      const way = (start: Game) => {
        let now = start, plain = base, paid = Infinity, late = 0;
        for (let d = 20; d <= days; d += 20) {
          now = run(now, 20); plain = run(plain, 20);
          if (d === 200 || d === 400) now = enlarged(now, d / 200);
          if (flag('ships') && hasBay(deedAt(now, s.id), 'massdriver', now.at)) now = ok(aimDriver(now, s.id, 'ships'));
          if (total(now) < total(plain)) paid = Infinity; else if (paid === Infinity) paid = d;
          if (d === days - spell) late = total(now) - total(plain);
        }
        if (flag('trace') && !i) { const deed = deedAt(now, s.id)!; console.log('    ' + deed.gallery!.bays.map((b) => b.id + ' ' + (b.ready ? b.ran : 'waits')).join(', ') + '\n    threw', deed.gallery!.bays.find((b) => b.id === 'massdriver')?.threw, 'store', JSON.stringify(deed.gallery!.store), 'short', deed.gallery!.short, 'bunker', deed.outpost!.pods, now.company!.lines.map((l) => JSON.stringify(l.last) + ' loops ' + l.loops)); }
        return { paid, more: (total(now) - total(plain) - late) / spell, open: deedAt(now, s.id)!.gallery!.bays.filter((b) => b.ready).length };
      };
      const second = mule(built(base, live), 2), alone = way(built(base, live));
      const ships = way(ok(startLine({ ...second, purse: second.purse - MULE }, 'ship/new2', flown.stops))), thrown = can ? way(built(base, fed)) : undefined;
      return { tug, day: flown.day, name, base: alone.more, from: alone.paid, more: ships.more, paid: ships.paid, threw: thrown?.more ?? 0, over: thrown?.paid ?? 0, open: (thrown ?? ships).open, all: (can ? fed : live).length };
    });
    const of = (key: 'base' | 'from' | 'tug' | 'day' | 'paid' | 'more' | 'threw' | 'over' | 'open' | 'all') => Math.round(mid(rows.map((r) => r[key]))), cells = (list: (number | string)[], wide: number) => list.map((n) => String(n).padStart(wide)).join('');
    console.log('  ' + s.name.padEnd(20) + s.ore.padEnd(20) + cells([s.price, of('tug'), of('day')], 7) + '  ' + rows[0].name.padEnd(28) + cells([of('base'), of('from'), of('more'), of('paid')], 9) + ('power' in moon.driver ? cells([of('threw'), of('over')], 9) : '        -        -') + '   ' + of('open') + ' of ' + of('all'));
  }
}

if (!only || only.includes('drills')) {
  // Somebody comes by every `every` days, empties the store, buys heads when the rack is low and answers as the crew would.
  const list: [string, GoodsId, 'kit' | RigId, DrillOrder, HeadId | 'best', boolean][] = [
    ['left alone', 'iron-nickel', 'kit', 'steady', 'plain', false],
    ['gentle', 'iron-nickel', 'kit', 'gentle', 'plain', false],
    ['hard', 'iron-nickel', 'kit', 'hard', 'plain', false],
    ['hard, the right head', 'iron-nickel', 'kit', 'hard', 'best', false],
    ['hammer rig, hard, right head', 'iron-nickel', 'hammer', 'hard', 'best', false],
    ['coil rig, steady, under', 'iron-nickel', 'coil', 'steady', 'best', true],
    ['coil rig, hard, under', 'iron-nickel', 'coil', 'hard', 'best', true],
    ['left alone', 'ice', 'kit', 'steady', 'plain', false],
    ['hard', 'ice', 'kit', 'hard', 'plain', false],
    ['hard, the right head', 'ice', 'kit', 'hard', 'best', false],
    ['hammer rig, hard, right head', 'ice', 'hammer', 'hard', 'best', false],
    ['coil rig, steady, under', 'ice', 'coil', 'steady', 'best', true],
  ];
  console.log('\nOne drill on a rock near Ceres with a shaft, over ' + DAYS + ' days, a visit every 7 days or every 40. Credits a day at Occator prices, heads and the rig paid for. The middle of ' + SEEDS + ' saves. One Mule on a plain line: see `lines`; hired out she earns 80.');
  console.log('  ' + 'ore'.padEnd(13) + 'how'.padEnd(28) + '7 days'.padStart(9) + 'heads'.padStart(8) + 'stuck'.padStart(8) + '40 days'.padStart(10));
  for (const [name, ore, rig, order, head, under] of list) {
    const go = (every: number) => Array.from({ length: SEEDS }, (_, i) => {
      const { game: from, site } = begin(i + 1, ore, 400_000);
      let now: Game = { ...from, deeds: from.deeds.map((d) => (d.site === site ? { ...d, outpost: { ...d.outpost!, ...(name === 'left alone' ? {} : { drill: { ...drillOf(d), order, head: head === 'best' ? 'plain' : head, rack: 12, ...(rig === 'kit' ? {} : { rig }), ...(under ? { place: 'under' as const, cased: true } : {}) } }) } } : d)) };
      let made = name === 'left alone' || rig === 'kit' ? 0 : -RIG_PRICE[rig], spent = 0, stuck = 0;
      for (let d = every; d <= DAYS; d += every) {
        now = settleOutposts({ ...now, at: now.at + every * DAY });
        now = { ...now, deeds: now.deeds.map((deed) => {
          if (deed.site !== site) return deed;
          const o = deed.outpost!, drill = o.drill;
          made += Math.floor(o.pods) * storePrice(siteOf(site)!.ore);
          for (const [goods, pods] of Object.entries(o.side ?? {})) made += pods * storePrice(goods as GoodsId);
          if (!drill) return { ...deed, outpost: { ...o, pods: o.pods % 1 } };
          stuck = drill.troubles;
          // The head that cuts this ground best, changed for when the ground has changed.
          const kind = drillDesk(now, site)!.kind, on = head === 'best' ? headIds.reduce((a, b) => (heads[b].pace[kind] > heads[a].pace[kind] ? b : a)) : head, takes = on !== 'plain' && on !== drill.head ? 1 : 0;
          const cases = Math.max(0, Math.floor((RACK - drill.rack) / HEADS_A_CASE));
          spent += cases * HEAD_CASE;
          return { ...deed, outpost: { ...o, pods: o.pods % 1, side: undefined, drill: { ...drill, head: on, worn: takes ? 0 : drill.worn, rack: drill.rack + cases * HEADS_A_CASE - takes } } };
        }) };
      }
      return { net: (made - spent) / DAYS, heads: spent / DAYS, stuck };
    });
    const often = go(7), seldom = go(40);
    console.log('  ' + ore.padEnd(13) + name.padEnd(28) + String(Math.round(mid(often.map((r) => r.net)))).padStart(9) + String(Math.round(mid(often.map((r) => r.heads)))).padStart(8) + String(mid(often.map((r) => r.stuck))).padStart(8) + String(Math.round(mid(seldom.map((r) => r.net)))).padStart(10));
  }
  for (const ore of ['ice', 'iron-nickel', 'basalt'] as GoodsId[]) for (const size of [1, 2.4]) {
    const rows = Array.from({ length: SEEDS }, (_, i) => { const { site } = begin(i + 1, ore); return boreRate(site, size) * storePrice(boreOre(site)!) - BORE_EATS * storePrice('bits'); });
    console.log('  Deep bore under ' + ore + (size > 1 ? ', largest' : '') + ': ' + Math.round(mid(rows)) + ' a day at Occator prices, before its power and its people.');
  }
}
if (!only || only.includes('orders')) {
  console.log('\nOrders by the piece: one base that takes them one after another for 600 days, against the same base that makes its own goods. What its store lacks comes by courier. The middle of ' + Math.min(SEEDS, 5) + ' saves.');
  const shops: { name: string; rocks: [GoodsId, BayId[]][]; lines: string[][]; takes: [PieceId, OwnerId, TownId][] }[] = [
    { name: 'A workshop', rocks: [['iron-nickel', ['reactor', 'habitat', 'smelter', 'workshop', 'sun']]], lines: [['occator', '0'], ['highport', '0']], takes: [['pump', 'occator', 'occator'], ['pump', 'jovian', 'callisto']] },
    { name: 'A kiln', rocks: [['basalt', ['sun', 'habitat', 'kiln', 'drill', 'sun']]], lines: [['occator', '0'], ['highport', '0']], takes: [['shield', 'mars-commonwealth', 'phobos-yard']] },
    { name: 'A sheet mill', rocks: [['basalt', ['reactor', 'habitat', 'glassworks', 'sheetmill', 'drill']]], lines: [['occator', '0'], ['highport', '0']], takes: [['array', 'occator', 'occator']] },
    { name: 'A frame shop', rocks: [['tar', ['sun', 'habitat', 'cracker']], ['iron-nickel', ['reactor', 'habitat', 'smelter', 'frameshop', 'drill', 'reactor', 'habitat']]], lines: [['occator', '0', '1'], ['occator', '1'], ['highport', '1'], ['phobos-yard', '1']], takes: [['frames', 'selene', 'shackleton']] },
    { name: 'A drone shop', rocks: [['iron-nickel', ['reactor', 'habitat', 'smelter', 'workshop', 'reactor', 'habitat', 'droneshop', 'drill']]], lines: [['occator', '0'], ['highport', '0']], takes: [['swarm', 'earth-accord', 'highport']] },
    { name: 'A chip works', rocks: [['tar', ['sun', 'habitat', 'cracker']], ['basalt', ['reactor', 'habitat', 'drill', 'crystals', 'chipworks', 'drill', 'sun']]], lines: [['occator', '0', '1'], ['occator', '1'], ['highport', '1']], takes: [['boards', 'mars-commonwealth', 'phobos-yard']] },
  ];
  for (const { name, rocks, lines, takes } of shops) {
    const made = Array.from({ length: Math.min(SEEDS, 5) }, (_, i) => {
      const { game, site } = begin(i + 1, rocks.find(([ore]) => ore !== 'tar')![0], 60_000, 50_000);
      let now: Game = { ...game, fab: { prints: ['chips'] } };
      const sites: string[] = [];
      for (const [ore] of rocks) {
        const own = now.deeds.find((d) => d.site === site && siteOf(d.site)!.ore === ore), rock = own ?? rockOn(now, ore, ore === 'tar');
        if (!rock) return;
        sites.push(rock.site);
        if (!own) now = { ...now, deeds: [...now.deeds, rock] };
      }
      for (let n = 1; n < lines.length; n++) now = mule(now, n);
      now = { ...now, purse: now.purse + 200_000 };
      for (const [n, line] of lines.entries()) now = ok(startLine(now, n ? 'ship/new' + n : VI.id, line.map((at) => (sites[Number(at)] ? { at: sites[Number(at)], loads: ['makes'] } : { at, loads: ['needs', 'trade'] }))));
      let bare = now;
      for (const [n, [, plan]] of rocks.entries()) for (const id of plan) if (deedAt(now, sites[n])!.gallery!.bays.length < galleryFor(rockOf(sites[n])!.metres)) {
        now = ok(orderBay(now, sites[n], id));
        // Electronics and glass come with the captain: nobody near Ceres sells them.
        for (const [goods, each] of [['electronics', 600], ['glass', 150]] as const) {
          const e = bays[id].kit[goods], at = deedAt(now, sites[n])!;
          if (e) now = { ...now, purse: now.purse - each * e, deeds: now.deeds.map((x) => (x === at ? { ...at, gallery: { ...at.gallery!, store: { ...at.gallery!.store, [goods]: (at.gallery!.store[goods] ?? 0) + e } } } : x)) };
        }
      }
      const last = rocks.at(-1)![1].at(-2)!, plant = pieces[takes[0][0]].plant;
      for (let d = 0; d < 600; d += 10) { now = run(now, 10); bare = run(bare, 10); }
      return deedAt(now, sites.at(-1)!)!.gallery!.bays.some((b) => b.id === plant && b.ready) ? { now, bare, site: sites.at(-1)!, last } : undefined;
    }).filter((r) => r !== undefined);
    if (!made.length) { console.log('  ' + name + ': no rock for it'); continue; }
    const own = made.map(({ now, bare }) => { const a = run(now, 600), b = run(bare, 600); return { game: a, day: (total(a) - total(now)) / 600, bare: (total(b) - total(bare)) / 600 }; });
    console.log('  ' + (name + ', its own goods').padEnd(34) + Math.round(mid(own.map((r) => r.day))) + ' a day, and ' + Math.round(mid(own.map((r) => r.bare))) + ' for the same ships on bare rocks');
    for (const [piece, of, town] of takes) for (const courier of [true, false]) {
      const rows = made.map(({ now: from, site }) => {
        let now: Game = { ...from, tally: { ...from.tally, visited: [...new Set([...from.tally.visited, town])] } }, n = 0, kept = 0, lost = 0, pays = 0, days = 0;
        const seen = new Set<string>();
        for (let d = 0; d < 600; d += 5) {
          if (!powersOf(now).signed.length) {
            const offer = orderFor(now, { id: 'contract/test/' + n++, of, piece, town }, () => 0.5);
            pays = contractPays(offer); days = offer.days;
            now = ok(sign(withPowers(now, { offers: [offer] }), offer.id));
          }
          const deed = deedAt(now, site)!;
          if (courier) for (const goods of goodsIn(lackOf(now, deed))) {
            const lack = lackOf(now, deed)[goods]! - (now.fab?.coming ?? []).filter((c) => c.to === site && c.goods === goods).reduce((sum, c) => sum + c.pods, 0), offer = lack > 0 && offersFor(now, site, goods, lack).sort((a, b) => b.pods - a.pods)[0];
            const sent = offer && sendFor(now, site, goods, lack, offer.from);
            if (sent && !('no' in sent)) now = sent.game;
          }
          if (process.argv.includes('--trace') && d % 40 === 0) { const g = deedAt(now, site)!.gallery!; console.log('      ', d, powersOf(now).signed[0]?.done, powersOf(now).signed[0]?.want, JSON.stringify(g.cradle), JSON.stringify(g.store), g.bays.map((b) => b.id + (b.ready ? '' : '?') + (b.ran ?? '')).join(' '), g.short?.join(',')); }
          now = run(now, 5);
          for (const e of powersOf(now).ended) if (!e.by && e.id.startsWith('contract/test') && !seen.has(e.id)) { seen.add(e.id); if (e.how === 'done') kept++; else lost++; }
        }
        return { day: (total(now) - total(from)) / 600, kept, lost, pays, days };
      });
      console.log('    ' + (pieces[piece].many + ' for ' + towns[town].name + (courier ? '' : ', no courier')).padEnd(44) + Math.round(mid(rows.map((r) => r.day))) + ' a day; ' + mid(rows.map((r) => r.kept)) + ' orders kept, ' + mid(rows.map((r) => r.lost)) + ' late, each ' + mid(rows.map((r) => r.pays)).toLocaleString('en') + ' cr in ' + mid(rows.map((r) => r.days)) + ' days');
    }
  }
}
