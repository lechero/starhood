import { recipes } from './bench';
import { DRIVE_SETTINGS } from '../flight/controls';
import { sites } from './claims';
import { hires, officers, stationNames, type Person } from './crew';
import { systems, works as aftWorks } from './engine-room';
import { marks } from './engine-marks';
import { markChanges } from './engine-words';
import { engineAt, engineList, type Needs } from './engines';
import { ranks } from './company';
import { fares } from './fares';
import { goodsNames, prices, sellsHere, wantsHere } from './goods';
import { beltReaches } from '../flight/belt-reaches';
import { comets, type Comet } from '../flight/comets';
import { farReaches } from '../flight/far-reaches';
import { lostBy, type EngineWay } from './comet-path';
import { stopAt, wayStations } from './anchorages';
import { looks } from './belt-scout';
import { buyersOf, recipes as plants, resources } from './belt-works';
import { hullClasses, hullIds, useIds, uses } from './old-hulls';
import { craftKinds, lark, magpie, wren, POD_KG } from './ship';
import { towns } from './towns';
import { OUTPOST_PRICE, works } from './outposts';
import { classes, homeIds, nearName, regions, regionsOf } from './rocks';
import { kitPrice, kitWords } from './bases';
import { goodsIn, RIG, RIG_HOURS, rooms } from './rooms';
import { cr, fareIds, firstTownIds, goodsIds, lineIds, lookKinds, outpostWorks, roomIds, systemIds, townIds, workIds, type GoodsId, type TownId } from './types';
import { figure, hoursOnSlip, lines } from './upgrades';

// The tables of the player's guide, written from the same records the rules
// read. `docs/UNCHARTED.md` holds these rows, and a test fails when the guide
// and the game stop agreeing. Not used by the page.

const n = (value: number) => value.toLocaleString('en-US');
const row = (...cells: (string | number)[]) => '| ' + cells.join(' | ') + ' |';
const tonnes = (kg: number) => kg / 1000 + ' t';

/** What you pay for a pod at a port that sells it, and what you are paid where it is wanted, on a quiet day with nobody at Operations. */
export const cost = (list: number) => Math.round(list * 1.05);
export const bid = (list: number) => Math.round(list * 0.95);

export const shipRows = () => [
  row('Class', magpie.class),
  row('Registry', magpie.registry),
  row('Length', magpie.metres + ' m'),
  row('Dry mass', tonnes(magpie.dryKg)),
  row('Tank', tonnes(magpie.tankKg)),
  row('Hold', magpie.pods + ' pods of ' + POD_KG + ' kg'),
  row('Cabins', magpie.cabins),
  row('Bunks for crew', magpie.bunks),
  row('Drive', magpie.drive[0] + ' G standard, ' + magpie.drive.at(-1) + ' G rated, up to ' + DRIVE_SETTINGS.at(-1) + ' G with transfer boost'),
  row('Provisions', magpie.provisionsDays + ' days'),
  row('Cradles', magpie.cradles + ', for craft up to ' + magpie.cradleMetres + ' m'),
  row('Fabricator', magpie.fabricator.lines + ' line, tooling ' + magpie.fabricator.tooling + ', a ' + magpie.fabricator.bunkerKg + ' kg bunker'),
  row('Hull', magpie.hullPoints + ' points'),
  row('Small craft', 'A ' + wren.class + ' for cargo: ' + wren.metres + ' m, ' + wren.pods + ' pods. A ' + lark.class + ' for people: ' + lark.metres + ' m, ' + lark.seats + ' seats'),
];

export const portRows = () =>
  townIds.map((id) => {
    const t = towns[id];
    return row(
      t.name, t.worldName, t.owner, t.yard >= 2 ? 'yard, tier ' + t.yard : t.yard === 1 ? 'outfitter' : t.places.includes('yard') ? 'repair dock' : 'none', n(t.fuelPerTonne) + ' cr', t.berthFee + ' cr', t.provisionsPerHeadDay + ' cr',
      t.sells.map((g) => goodsNames[g].toLowerCase()).join(', '),
      !t.cabinet ? 'no' : t.cabinet.unchecked ? 'a table, no paper checked' : t.cabinet.rings ? 'the deep belt' : 'yes',
    );
  });

/** The places at the balance points: what they are, and what they sell. */
export const wayRows = () =>
  wayStations.map((stop) =>
    row(
      stop.name, stop.point.designation, stop.role.toLowerCase(), n(stop.fuelPerTonne) + ' cr', stop.provisionsPerHeadDay + ' cr',
      stop.repair ? stop.repair + ' cr' : 'no', stop.yard ? 'tier ' + stop.yard : 'no',
    ),
  );

/** The counters out there that trade in goods: what they have, what they want, and how many pods every ten days. */
export const shelfRows = () =>
  wayStations
    .filter((stop) => stop.sells || stop.buys)
    .map((stop) => {
      const list = (shelf: typeof stop.sells) =>
        Object.entries(shelf ?? {}).map(([goods, [price, pods]]) => goodsNames[goods as GoodsId].toLowerCase() + ' ' + n(price) + ' (' + pods + ')').join(', ') || '·';
      return row(stop.name, list(stop.sells), list(stop.buys));
    });
/** The old ships, and what the works make of them. */
export const hullRows = () =>
  hullIds.map((id) => {
    const hull = hullClasses[id];
    return row(hull.name, hull.was, hull.metres + ' m', n(hull.price) + ' cr', hull.uses.map((use) => uses[use].name.toLowerCase()).join(', '));
  });
export const useRows = () =>
  useIds.map((id) => {
    const use = uses[id];
    return row(use.name, n(use.price) + ' cr', use.days + ' days', use.earns + ' cr', use.perk?.toLowerCase() ?? '·');
  });

/** One row for each kind of goods: at each port what a pod costs, what it fetches, and why. */
export const priceRows = (ids: readonly TownId[] = firstTownIds) =>
  goodsIds.filter((goods) => townIds.some((id) => prices[id][goods])).map((goods) =>
    row(
      goodsNames[goods],
      ...ids.map((id) => {
        const entry = prices[id][goods];
        if (!entry) return '·';
        const parts = [sellsHere(id, goods) ? 'costs ' + n(cost(entry[0])) : '', wantsHere(id, goods) ? 'pays ' + n(bid(entry[0])) : ''].filter(Boolean);
        return parts.join(', ') + ' (' + entry[1] + ')';
      }),
    ),
  );

export const lineRows = () =>
  lineIds.map((id) => {
    const line = lines[id];
    return row(
      line.name, line.dept, figure(line, line.steps[0]),
      ...[0, 1, 2].map((t) => figure(line, line.steps[t + 1]) + ' · ' + n(line.price[t]) + ' cr · +' + line.mass[t] + ' kg · ' + hoursOnSlip[t] + ' h'),
      'a yard',
    );
  });

/** The fourth tiers, which a yard fits for more than money. */
export const lateRows = () =>
  lineIds.flatMap((id) => {
    const { name, late } = lines[id];
    return late ? [row(late.name, name, figure(lines[id], late.step), n(late.price) + ' cr · +' + n(late.mass) + ' kg · ' + late.hours + ' h', needWords(late.needs))] : [];
  });

/** What a yard asks beside money. */
const needWords = (needs?: Needs) => [
  needs?.rank ? 'the rank “' + ranks[needs.rank].name + '”' : '',
  needs?.slip ? 'a slip of our own' : '',
  ...goodsIn(needs?.goods ?? {}).map((goods) => needs!.goods![goods] + (needs!.goods![goods] === 1 ? ' pod of ' : ' pods of ') + goodsNames[goods].toLowerCase()),
].filter(Boolean).join(', ') || 'nothing more';
/** The engines beside the pair she was built with, in parts of a hundred. */
export const engineRows = () => {
  const beside = (value: number) => Math.round(value * 100) + '%';
  return engineList.map((e) => row(
    e.name, e.kind, beside(e.gives), beside(e.pace), (e.g < 0 ? '−' + -e.g : '+' + e.g) + ' g', beside(e.heat), beside(e.wear),
    '+' + n(e.mass) + ' kg', e.price ? n(e.price) + ' cr · ' + e.hours + ' h' : 'hers already', 'tier ' + e.yard, needWords(e.needs)));
};

/** Every step an engine can be worked up: what it does to her figures, what of ours goes into it and what the yard asks. */
export const markRows = () => engineList.flatMap((engine) => (marks[engine.id] ?? []).map((mark, i) => row(
  engine.name + ' ' + (i + 1), mark.name, markChanges(engineAt(engine.id, i), engineAt(engine.id, i + 1)).map((c) => c.label.toLowerCase() + ' ' + c.to).join(', '),
  goodsIn(mark.goods).map((goods) => mark.goods[goods] + ' ' + goodsNames[goods].toLowerCase()).join(', '), n(mark.price) + ' cr · ' + mark.hours + ' h', 'tier ' + mark.yard)));

export const benchRows = () =>
  Object.values(recipes).map((r) =>
    row(
      r.name,
      [r.metal + ' kg metal', r.basalt ? r.basalt + ' kg basalt' : '', r.pgm ? r.pgm + ' kg platinum group' : ''].filter(Boolean).join(', '),
      r.hours + ' h',
      r.lines ? 'a second line' : r.tooling ? 'tooling ' + r.tooling : r.mounts ? 'tier 2 gun mounts and missile cells' : 'nothing more',
      r.does,
    ),
  );

/** Engineering: what wears, and what can be built into her. */
export const systemRows = () => systemIds.map((id) => systems[id]).map((s) => row(s.name, s.where, s.wears, s.part));
export const aftRows = () =>
  workIds.map((id) => aftWorks[id]).map((w) =>
    row(
      w.name, [w.metal + ' kg metal', w.basalt ? w.basalt + ' kg basalt' : '', w.pgm ? w.pgm + ' kg platinum group' : ''].filter(Boolean).join(', '),
      w.days + ' days', w.skill ? 'skill ' + w.skill : 'nobody', w.does,
    ),
  );

const person = (p: Person) => row(p.name, stationNames[p.station], p.skill, p.wage + ' cr', towns[p.town].name, p.trait ?? p.was);
export const crewRows = () => [...officers, ...hires].map(person);

export const fareRows = () =>
  fareIds.map((id) => {
    const f = fares[id];
    return row(
      f.name, f.heads[0] === f.heads[1] ? f.heads[0] : f.heads[0] + ' to ' + f.heads[1], f.boarding + ' cr', f.perDay + ' cr',
      f.asks, f.tip ? Math.round(f.tip * 100) + '%' : 'none', f.found.length ? f.found.map((t) => towns[t].name).join(', ') : 'a first assignment only',
    );
  });

export const siteRows = () =>
  sites.map((s) =>
    row(s.name, s.ring, s.near[0].toUpperCase() + s.near.slice(1), goodsNames[s.ore], s.grade, s.reserve[0] + ' to ' + n(s.reserve[1]) + ' pods', n(s.price) + ' cr', s.risk),
  );

export const craftRows = () =>
  Object.values(craftKinds).map((c) => row(c.name, c.metres + ' m', n(c.price) + ' cr', 'tier ' + c.yard, c.word));

/** What an outpost costs, by the grade of the ground, and the three works. */
export const outpostRows = () => (['D', 'C', 'B', 'A'] as const).map((grade) => row(grade, n(OUTPOST_PRICE[grade]) + ' cr'));
export const workRows = () => outpostWorks.map((work) => row(works[work].name, n(works[work].price) + ' cr', works[work].does));

/** Where a craft can look for rocks nobody has filed, what the surface of a rock says, and what a rig and the rooms are made of. */
export const regionRows = () =>
  homeIds.map((id) => regions[id]).map((r) => row(r.name, nearName(r.near), n(r.far * 1_000) + ' km', r.risk, r.rocks, r.hours + ' h'));
/** The long belt: its reaches, the ways of looking, the plants and the ores. */
export const reachRows = () =>
  beltReaches.map((r) => {
    const stop = stopAt({ belt: undefined, at: 0 }, r.id);
    return row(
      r.name, r.arm === 'opposite' ? 'opposite Ceres' : Math.abs(r.turn) + '° ' + (r.arm === 'ahead' ? 'ahead' : 'behind'), stop ? n(stop.fuelPerTonne) + ' cr' : 'none',
      regionsOf(r.id).filter((c) => c.sign!.known === 'charted').map((c) => c.name).join(', ') || 'nothing',
    );
  });
/** Past Neptune: how far out a place lies and what its clusters are known for, and the comets with what is left of each once it is stopped. */
export const farRows = () =>
  farReaches.map((r) => row(r.name, Math.round(r.au) + ' AU', regionsOf(r.id).map((c) => goodsNames[c.keeper[1]].toLowerCase()).filter((g, i, all) => all.indexOf(g) === i).join(', ')));
const keeps = (comet: Comet, engine: EngineWay) => Math.round(100 * (1 - Math.min(...(['straight', 'sun'] as const).map((way) => lostBy(comet, way, engine))))) + '%';
export const cometTable = () =>
  comets.filter((c) => c.fresh && !c.real).map((c) => row(c.name, n(Math.round(c.nearest - 2_461_400.5)), c.q.toFixed(1) + ' AU', c.way.replace('Falls ', ''), keeps(c, 'steam'), keeps(c, 'torch')));
export const lookRows = () => lookKinds.map((kind) => row(looks[kind].name, looks[kind].hours + ' h', looks[kind].does));
export const plantRows = () =>
  plants.map((r) => row(r.plant, towns[r.town].name, r.take + ' ' + goodsNames[r.from].toLowerCase(), r.give + ' ' + goodsNames[r.to].toLowerCase(), cr(r.fee)));
export const oreRows = () =>
  resources.map((r) => {
    const best = buyersOf(r.goods)[0];
    return row(goodsNames[r.goods], r.is, r.where, best.name + ', ' + cr(best.price));
  });
export const classRows = () => Object.values(classes).map((c) => row(c.name, c.does));
export const kitRows = () => [
  row('Mining rig', kitWords(RIG), n(kitPrice(RIG)) + ' cr', RIG_HOURS + ' h', 'Digs by itself once it stands.'),
  ...roomIds.map((id) => rooms[id]).map((r) => row(r.name, kitWords(r.kit), n(kitPrice(r.kit)) + ' cr', r.hours + ' h', r.does)),
];
