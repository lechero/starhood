import * as v from 'valibot';
import { departures, sameSailing } from './convoys';
import { mateAt } from './crew';
import { newGame } from './game';
import { ownerIds } from './owners';
import { powersSchema } from './powers-save';
import { cradleSchema, fabSchema } from './fab-save';
import { tradeCap } from './reputation';
import { ranks } from './company';
import { drillSchema } from './drill-save';
import { convoySchema, fuelSchema } from './fuel-save';
import { airs, bayIds, farmFees, loadKinds, mirrorSites, probeKinds, sums, wants, waters } from './company-types';
import { galleryFor } from './bays';
import { STOPS_MOST } from './lines';
import { stages } from './ring-orders';
import { nearStar } from './star-data';
import { hullIds, useIds } from './old-hulls';
import { slotIds } from './refits';
import { TRIALS_MOST } from './labs';
import { wayStations } from './anchorages';
import { craftKinds, isShuttle } from './ship';
import { MAX_PLAN } from './shuttle-roster';
import { cometIds, skyParts } from '../flight/comets';
import { mooringPlaces } from './rocks';
import { retold } from './story';
import { visitorBerths } from './visitors';
import { engineIds, engineWays, equipmentIds, fareIds, goodsIds, hailKinds, ledgerKinds, lineIds, lookKinds, mishapIds, routeWays, errands, outpostWorks, placeIds, roomIds, stations, berths, humParts, systemIds, townIds, workIds, type Game } from './types';

// What the game keeps rides in the flight's save as one slice. It is read
// back through this schema: a slice that does not fit is not played, so a
// damaged save can never pay or charge anything.

const n = v.pipe(v.number(), v.finite());
const count = v.pipe(n, v.minValue(0));
const text = v.pipe(v.string(), v.maxLength(400));
const id = v.pipe(v.string(), v.maxLength(80));
const plates = v.pipe(count, v.integer(), v.maxValue(99));
/** Signs on a rock, by their place in its list. */
const signs = v.pipe(v.array(v.pipe(count, v.integer(), v.maxValue(20))), v.maxLength(20));
const town = v.picklist(townIds);
const goods = v.picklist(goodsIds);
const partial = <K extends string, S extends v.GenericSchema>(keys: readonly K[], schema: S) =>
  v.object(Object.fromEntries(keys.map((k) => [k, v.optional(schema)])) as Record<K, v.OptionalSchema<S, undefined>>);

const offer = {
  id,
  title: text,
  client: text,
  from: town,
  to: town,
  recipient: v.optional(id),
  issuer: v.optional(id),
  priority: v.optional(v.boolean()),
  pay: count,
  days: count,
  goods: v.optional(goods),
  pods: count,
  party: v.optional(v.picklist(fareIds)),
  heads: count,
  advance: v.optional(count),
  first: v.optional(v.boolean()),
  passedOn: v.optional(id),
  bond: v.optional(count),
  joint: v.optional(v.object({
    station: id, pods: count, price: count,
    partners: v.pipe(v.array(v.object({ id, name: id, ship: id, pods: count, guns: count, share: count })), v.minLength(1), v.maxLength(visitorBerths.length)),
  })),
};
const flights = v.pipe(count, v.integer(), v.minValue(1), v.maxValue(9));
const manifest = v.object({
  captain: id, inbound: v.boolean(),
  heads: v.pipe(count, v.integer(), v.maxValue(4)),
  pods: v.pipe(count, v.integer(), v.maxValue(2)),
  from: v.optional(id), to: v.optional(id), part: v.optional(flights), parts: v.optional(flights),
});
const shuttleTrip = v.object({
  pilot: v.optional(id),
  cradle: v.pipe(count, v.integer(), v.maxValue(3)), since: count, until: count, kind: v.picklist(['Fare', 'Freight']),
  route: id, load: id, gross: v.pipe(count, v.integer(), v.maxValue(500)), fuel: v.pipe(count, v.integer(), v.maxValue(50)),
  manifest: v.optional(manifest), linked: v.optional(v.boolean()), onward: v.optional(v.boolean()),
});
/** A run that is booked and has not left yet. */
const plannedRun = v.pipe(v.object({
  slot: id, posted: v.pipe(count, v.integer()), town, kind: v.picklist(['Fare', 'Freight']), route: id, load: id,
  gross: v.pipe(count, v.integer(), v.maxValue(500)), fuel: v.pipe(count, v.integer(), v.maxValue(50)),
  hours: v.pipe(count, v.minValue(0.5), v.maxValue(12)), manifest, order: v.optional(id), by: count,
}), v.check((run) => run.gross > run.fuel));

/** A way station, by the id of its balance point. */
const point = v.picklist(wayStations.map((stop) => stop.id));
const charges = v.pipe(count, v.integer(), v.maxValue(2));
const percent = v.pipe(count, v.maxValue(100));
const meeting = v.object({
  id, raider: text, at: n, toll: count, hull: count, dropped: v.optional(count), site: v.optional(id),
  early: v.optional(v.boolean()), jets: v.optional(charges), known: v.optional(v.boolean()),
  skirmish: v.optional(v.object({
    drift: v.optional(v.object({ offset: n, speed: n, charges })),
    patrolHit: v.optional(count),
    distress: v.optional(v.object({
      patrol: v.optional(v.object({ wing: id, distance: count })),
      channel: v.picklist(['guard', 'navy']), force: text, ship: text, port: text,
      sent: count, reply: count, arrival: count, chance: v.pipe(count, v.maxValue(100)),
    })),
    escape: v.optional(v.picklist(['slipped', 'warned', 'rescued'])),
    turn: v.pipe(count, v.integer()), elapsed: count, distance: count, hull: count, startedHull: count,
    droneAt: v.optional(count), pulseUntil: v.optional(count), shot: v.boolean(),
    volley: v.picklist(['ready', 'incoming', 'spent']), log: v.array(text),
  })),
});
/** The shape of the slice. */
/** As many old ships as the highest rank has papers for, and as many bays as the largest rock holds. */
const PAPERS_MOST = ranks.at(-1)!.papers, BAYS_MOST = galleryFor(Infinity);
const companySchema = v.object({
  name: text, since: n, account: n, day: v.pipe(count, v.integer()), made: count,
  lines: v.pipe(v.array(v.object({
    ship: id,
    stops: v.pipe(v.array(v.object({ at: id, loads: v.pipe(v.array(v.picklist([...loadKinds, ...goodsIds])), v.maxLength(4)), ring: v.optional(v.boolean()) })), v.minLength(2), v.maxLength(STOPS_MOST)),
    next: v.pipe(n, v.integer(), v.minValue(-1), v.maxValue(STOPS_MOST - 1)), to: id, due: n, from: id, left: n,
    cargo: v.pipe(v.array(v.object({ goods, pods: v.pipe(count, v.integer()), cost: count, for: v.optional(id), from: v.optional(id), net: v.optional(v.boolean()) })), v.maxLength(60)),
    guests: v.optional(v.object({ n: v.pipe(count, v.integer()), fare: count })),
    bill: v.optional(v.object({ wages: count, fuel: count, ice: v.optional(count), spared: v.optional(count), t: v.optional(count) })),
    since: n, loops: v.pipe(count, v.integer()), sum: n, began: n, last: v.optional(v.object({ cr: n, days: count })),
    escort: v.optional(v.boolean()), rest: v.optional(v.boolean()), laid: v.optional(v.boolean()),
    muster: v.optional(v.object({ since: n, ready: n })),
  })), v.maxLength(PAPERS_MOST)),
  convoys: v.optional(v.fallback(v.optional(v.pipe(v.array(convoySchema), v.maxLength(PAPERS_MOST))), undefined)),
  fuel: v.optional(v.fallback(v.optional(fuelSchema), undefined)),
  halls: v.optional(partial(townIds, n)),
  weeks: v.pipe(v.array(v.object({ n, ...partial(sums, n).entries })), v.maxLength(12)),
  news: v.pipe(v.array(v.object({ at: n, text, about: v.optional(id) })), v.maxLength(40)),
});
const starId = v.pipe(v.string(), v.check((star) => !!nearStar(star)));
const starName = v.pipe(v.string(), v.minLength(2), v.maxLength(24));
/** What the company does about the stars. */
const starsSchema = v.object({
  mirrors: v.pipe(v.array(v.object({ at: v.picklist(mirrorSites), ready: n })), v.maxLength(4)),
  job: v.optional(v.variant('kind', [
    v.object({ kind: v.literal('mirror'), at: v.picklist(mirrorSites), given: partial(goodsIds, count) }),
    v.object({ kind: v.literal('probe'), probe: v.picklist(probeKinds), star: starId, given: partial(goodsIds, count) }),
    v.object({ kind: v.literal('keel'), name: starName, given: partial(goodsIds, count) }),
  ])),
  look: v.optional(v.object({ star: starId, planet: v.optional(v.pipe(count, v.integer(), v.maxValue(20))), since: n, until: n })),
  known: v.record(starId, v.object({ planet: v.optional(v.pipe(count, v.integer(), v.maxValue(20))), air: v.optional(v.picklist(airs)), water: v.optional(v.picklist(waters)), told: v.optional(v.picklist(['all', 'own'])), name: v.optional(text) })),
  probe: v.optional(v.object({ kind: v.picklist(probeKinds), star: starId, since: n })),
  keel: v.optional(v.object({ name: starName, since: n })),
});
export const gameSchema = v.object({
  v: v.literal(1),
  seed: n,
  name: v.pipe(v.string(), v.minLength(2), v.maxLength(24)),
  renamed: count,
  at: n,
  epoch: v.optional(n),
  purse: count,
  owed: count,
  ledger: v.array(v.object({ at: n, kind: v.picklist(ledgerKinds), text, amount: n })),
  provisions: count,
  short: v.boolean(),
  dose: v.optional(v.literal(true)),
  hull: count,
  hold: v.array(v.object({ goods, pods: count, job: v.optional(id), cost: v.optional(count) })),
  cabins: v.array(v.object({ job: id, kind: v.picklist(fareIds), heads: count })),
  jobs: v.array(v.object({ ...offer, taken: n, loaded: v.boolean(), fought: v.optional(v.boolean()), called: v.optional(v.boolean()) })),
  taken: v.array(id),
  ownerTrust: v.optional(v.record(v.picklist(ownerIds), v.pipe(count, v.integer()))),
  procurement: v.optional(v.object({
    period: v.pipe(count, v.integer()),
    filled: v.record(id, v.pipe(count, v.integer(), v.maxValue(9))),
  })),
  hail: v.optional(v.object({ from: id, kind: v.picklist(hailKinds), at: count, accepted: v.optional(v.boolean()) })),
  contacts: v.optional(v.record(id, v.object({
    hailed: v.optional(v.object({ at: count, kind: v.picklist(hailKinds), trust: v.pipe(count, v.integer()) })),
    rescues: v.optional(v.pipe(count, v.integer())),
    trust: v.pipe(count, v.integer()), pods: v.pipe(count, v.integer()), deliveries: v.pipe(count, v.integer()),
    tradeUntil: count, tradePoints: v.pipe(count, v.integer(), v.maxValue(tradeCap)), last: text, at: count,
  }))),
  visitors: v.optional(v.record(id, v.object({
    trust: v.pipe(count, v.integer()), at: count, runs: v.pipe(count, v.integer()), contracts: v.pipe(count, v.integer()),
    drink: v.optional(v.pipe(n, v.integer())), news: v.optional(v.pipe(n, v.integer())), relay: v.optional(v.pipe(n, v.integer())),
  }))),
  moored: v.optional(v.object({
    station: id, since: n, until: n,
    ships: v.pipe(v.array(v.object({ id, to: id, docks: n })), v.minLength(1), v.maxLength(visitorBerths.length)),
  })),
  shipOrders: v.optional(v.object({ period: v.pipe(count, v.integer()), filled: v.record(id, v.pipe(count, v.integer())) })),
  counters: v.optional(v.object({ period: v.pipe(count, v.integer()), moved: v.record(id, v.pipe(count, v.integer())) })),
  trials: v.optional(v.pipe(v.array(v.object({
    id, name: text, from: point, to: v.optional(point), pods: v.pipe(count, v.integer(), v.maxValue(9)), pay: count, taken: n, due: n,
  })), v.maxLength(TRIALS_MOST))),
  science: v.optional(v.object({ done: v.pipe(count, v.integer()), prize: v.optional(v.boolean()) })),
  oldShips: v.optional(v.pipe(v.array(v.object({
    id, hull: v.picklist(hullIds), name: text, sound: percent, cost: count, works: point, due: n,
    use: v.optional(v.picklist(useIds)), ready: v.optional(n), paid: v.optional(n), berth: v.optional(id), light: v.optional(v.boolean()),
    fit: v.optional(partial(slotIds, v.picklist([1, 2, 3]))),
    refit: v.optional(v.object({ slot: v.picklist(slotIds), level: v.picklist([1, 2, 3]), cr: count, at: v.optional(id), until: v.optional(n) })),
  })), v.maxLength(PAPERS_MOST))),
  company: v.optional(companySchema),
  powers: v.optional(powersSchema),
  fab: v.optional(fabSchema),
  ring: v.optional(v.object({ stage: v.pipe(count, v.integer(), v.maxValue(stages.length)), given: partial(goodsIds, count), pods: count })),
  // A star that is no longer on our list costs the work on the stars, and never the whole game.
  stars: v.optional(v.fallback(v.optional(starsSchema), undefined)),
  shuttle: v.optional(v.object({
    day: v.pipe(count, v.integer()),
    served: v.pipe(v.array(id), v.maxLength(townIds.length * 3)),
    runs: v.optional(v.pipe(v.array(shuttleTrip), v.maxLength(4))),
    receipts: v.optional(v.pipe(v.array(text), v.maxLength(3))),
    // Before parallel flights the book could hold just one run or receipt.
    active: v.optional(shuttleTrip),
    receipt: v.optional(text),
  })),
  plan: v.optional(v.pipe(v.array(plannedRun), v.maxLength(MAX_PLAN))),
  lifts: v.optional(v.pipe(v.array(id), v.maxLength(200))),
  leaves: v.optional(count),
  convoy: v.optional(v.object({ from: town, to: town, depart: count, arrival: v.optional(count) })),
  call: v.optional(v.object({ town, since: n, berthPaid: v.boolean(), rounds: count, portLaunch: v.optional(v.boolean()) })),
  busy: v.optional(v.object({ until: n, what: text })),
  seen: partial(townIds, v.object({ day: n, prices: partial(goodsIds, n) })),
  glut: partial(townIds, partial(goodsIds, v.object({ pods: n, at: n }))),
  crew: v.array(v.object({ id, name: text, station: v.picklist([...stations, ...berths]), skill: count, wage: count, work: count })),
  ashore: partial(townIds, v.array(id)),
  equipment: v.optional(partial(equipmentIds, v.boolean())),
  radar: v.optional(v.boolean()),
  lastSweep: v.optional(count),
  salvos: v.optional(v.pipe(count, v.integer())),
  probe: v.optional(v.object({
    world: id, since: count, period: v.pipe(n, v.gtValue(0)),
    u: v.tuple([n, n, n]), v: v.tuple([n, n, n]),
  })),
  upgrades: partial(lineIds, v.picklist([0, 1, 2, 3, 4])),
  engines: v.optional(v.pipe(v.object({
    fitted: v.picklist(engineIds), owned: v.pipe(v.array(v.picklist(engineIds)), v.maxLength(engineIds.length)),
    burnt: v.optional(count), plain: v.optional(v.boolean()), marks: v.optional(partial(engineIds, v.pipe(count, v.integer()))),
  }), v.check((shed) => shed.owned.includes(shed.fitted)))),
  craft: v.array(
    v.object({
      kind: v.picklist(Object.keys(craftKinds) as (keyof typeof craftKinds)[]),
      name: text,
      pack: v.optional(v.literal('drill')),
      away: v.optional(v.object({ site: id, since: n, until: n, pods: count, goods, pilot: v.optional(id), task: v.optional(v.picklist(errands)) })),
    }),
  ),
  bench: v.object({
    queue: v.array(v.object({ item: id, count, until: n })),
    stock: partial(goodsIds, count),
    patches: count,
    decoys: count,
    belts: count,
  }),
  deeds: v.array(
    v.object({
      site: id,
      day: n,
      at: v.optional(n),
      price: count,
      taken: count,
      state: v.picklist(['held', 'empty']),
      loose: v.optional(v.boolean()),
      // An outpost rides beside its deed. A save from before there were any has none.
      outpost: v.optional(v.object({ ready: n, pods: count, at: n, works: v.array(v.picklist(outpostWorks)), guardUntil: v.optional(n), seen: n,
        tug: v.optional(v.object({ since: n, next: n, pods: count, cr: count, paid: v.optional(n), rest: v.optional(v.boolean()) })),
        drill: v.optional(drillSchema), side: v.optional(partial(goodsIds, count)) })),
      base: v.optional(v.object({
        rooms: v.pipe(v.array(v.object({ id: v.picklist(roomIds), since: n, ready: n })), v.maxLength(roomIds.length)),
        cut: v.pipe(count, v.integer(), v.maxValue(roomIds.length)),
      })),
      gallery: v.optional(v.object({
        bays: v.pipe(v.array(v.object({ id: v.picklist(bayIds), since: n, ready: v.optional(n), ran: v.optional(count), rest: v.optional(v.boolean()), level: v.optional(v.picklist([1, 2])), more: v.optional(v.object({ ready: v.optional(n) })), aim: v.optional(v.literal('ships')), threw: v.optional(v.object({ pods: count, cr: count })), press: v.optional(v.boolean()), fee: v.optional(v.picklist(farmFees)) })), v.maxLength(BAYS_MOST)),
        store: partial(goodsIds, count),
        short: v.optional(v.array(v.picklist(wants))),
        hull: v.optional(v.object({ name: text, ready: n, hull: v.optional(v.picklist(hullIds)), light: v.optional(v.boolean()) })),
        keel: v.optional(v.picklist(hullIds)),
        name: v.optional(text),
        cradle: v.optional(cradleSchema),
        light: v.optional(v.boolean()),
      })),
    }),
  ),
  jumps: v.optional(
    v.array(
      v.object({
        id,
        site: id,
        crew: text,
        warned: n,
        due: n,
        met: v.optional(v.boolean()),
        left: v.optional(v.boolean()),
        end: v.optional(v.picklist(['guarded', 'driven', 'paid', 'lost', 'nothing'])),
        lost: v.optional(count),
      }),
    ),
  ),
  prospects: v.optional(v.object({
    seen: v.record(id, v.pipe(count, v.integer(), v.maxValue(99))),
    finds: v.pipe(v.array(v.object({ id, day: n, cored: v.optional(v.boolean()), sounded: v.optional(signs) })), v.maxLength(200)),
    drones: v.optional(v.object({ rock: id, spots: signs, since: n, until: n })),
  })),
  belt: v.optional(v.object({
    looks: v.record(id, v.object({ heat: v.optional(plates), radar: v.optional(plates), climb: v.optional(plates), pass: v.optional(plates) })),
    look: v.optional(v.object({ kind: v.picklist(lookKinds), reach: id, since: n, until: n })),
    found: v.pipe(v.array(id), v.maxLength(80)),
    tips: v.pipe(v.array(id), v.maxLength(80)),
    sold: v.record(id, v.object({ to: v.picklist([...ownerIds, 'register']), day: n, cr: count })),
    tenders: v.record(id, v.object({ owner: v.picklist(ownerIds), from: n, ours: v.optional(v.boolean()), crates: v.optional(count) })),
    from: v.optional(id),
  })),
  comets: v.optional(v.object({
    posts: v.pipe(v.array(v.object({ part: v.picklist(skyParts), from: n })), v.maxLength(8)),
    chase: v.optional(v.object({
      comet: v.picklist(cometIds), step: v.picklist(['out', 'met', 'haul']), since: n, due: n, owner: v.optional(v.picklist(ownerIds)),
      engine: v.optional(v.picklist(engineWays)), route: v.optional(v.picklist(routeWays)), place: v.optional(v.picklist(mooringPlaces)), lost: v.optional(v.pipe(n, v.minValue(0), v.maxValue(1))),
      ahead: v.optional(v.pipe(v.array(v.object({ id: v.picklist(mishapIds), at: n })), v.maxLength(5))),
      ask: v.optional(v.object({ id: v.picklist(mishapIds), until: n })), spent: count,
    })),
    stopped: count,
  })),
  engineering: v.optional(v.object({
    wear: partial(systemIds, v.pipe(count, v.maxValue(100))),
    lashed: v.optional(v.array(v.picklist(systemIds))),
    job: v.optional(v.object({
      kind: v.picklist(['service', 'work', 'look']), of: v.picklist([...systemIds, ...workIds]), since: n, until: n,
      took: v.optional(partial(goodsIds, count)),
    })),
    built: v.array(v.picklist(workIds)),
    hum: v.optional(v.object({ part: v.picklist(humParts), at: n, way: v.optional(v.picklist(['open', 'sold'])), read: v.optional(v.boolean()) })),
    left: v.optional(n),
    pods: v.optional(count),
    seen: v.optional(v.boolean()),
  })),
  assays: v.record(id, v.object({ day: n, low: count, high: count, graceUntil: v.optional(n) })),
  meeting: v.optional(meeting),
  hunt: v.optional(v.object({
    meeting, since: n, at: n, km: count, trail: percent, fix: percent, burning: v.boolean(), turn: count, began: n, until: n,
    dark: v.boolean(), bank: percent, locked: v.optional(v.boolean()), jets: charges,
    decoy: v.optional(n), scout: v.optional(n), crew: v.optional(v.boolean()), hand: v.optional(n), fast: v.optional(v.boolean()),
    marks: v.pipe(v.array(v.object({ at: n, burning: v.boolean(), dark: v.boolean(), trail: percent })), v.maxLength(200)),
    log: v.array(v.object({ at: n, text })),
  })),
  shaken: v.optional(v.object({ id, at: n, raider: v.optional(text), hours: count, paid: count, how: v.picklist(['lost', 'passed', 'tired', 'port']) })),
  quiet: v.optional(v.boolean()),
  towed: v.optional(v.boolean()),
  mend: v.optional(count),
  raids: v.object({ day: n, met: n, au: v.optional(n) }),
  story: v.nullable(
    v.object({ chapter: count, done: v.array(id), began: n, read: count, purse: count, ended: v.optional(v.boolean()), whole: v.optional(v.boolean()), script: v.optional(count) }),
  ),
  rumours: v.array(
    v.object({ id: v.pipe(v.string(), v.maxLength(160)), kind: v.picklist(['price', 'job', 'claim', 'raider', 'crew']), lead: v.optional(v.picklist(['ship', 'port'])), source: v.optional(id), target: v.optional(id), premium: v.optional(goods), text, town, heard: n, until: n }),
  ),
  log: v.array(v.object({ at: n, who: v.optional(text), text })),
  signal: v.optional(v.object({ id, at: n })),
  favours: v.optional(v.array(id), []),
  tally: v.object({
    crossings: count,
    deals: count,
    meetings: count,
    shaken: v.optional(count),
    mended: count,
    made: count,
    dug: count,
    oreSold: count,
    shuttleRuns: count,
    refits: count,
    visited: v.array(town),
    ashore: count,
    places: v.array(v.picklist(placeIds)),
    casts: v.optional(count, 0),
    far: v.optional(v.array(id), []),
  }),
  world: v.optional(id),
  inPort: v.optional(v.boolean()),
  fuel: v.optional(count),
});

/** Read a saved slice. Nothing back means it is not a game this page can play. */
export function readGame(saved: unknown): Game | undefined {
  const read = v.safeParse(gameSchema, saved);
  if (!read.success) return;
  const { shuttle, ...rest } = read.output;
  const game = { ...rest, story: rest.story && retold(rest.story) };
  const reservation = game.convoy;
  if (reservation) {
    const { from, to, depart, arrival } = reservation;
    if (arrival !== undefined && arrival < depart) return;
    if (!departures(from, depart, to).some(s => sameSailing(reservation, s))) return;
  }
  const pilots = new Set<string | undefined>();
  const available = (id: string) => game.crew.some((m) => m.station === 'pilot' && m.id === id);
  for (const { away } of game.craft) {
    if (!away?.pilot) continue;
    if (pilots.has(away.pilot) || !available(away.pilot)) return;
    pilots.add(away.pilot);
  }
  if (!shuttle) return game as Game;
  if (shuttle.active && shuttle.runs) return;
  const legacy = shuttle.active && { ...shuttle.active, pilot: mateAt(game, 'pilot')?.id };
  const runs = shuttle.runs ?? (legacy ? [legacy] : []);
  const receipts = shuttle.receipts ?? (shuttle.receipt ? [shuttle.receipt] : []);
  const cradles = new Set<number>();
  for (const run of runs) {
    const craft = game.craft[run.cradle];
    if (!craft || !isShuttle(craft.kind) || craft.away || (craft.kind === 'lark' && run.manifest?.pods) || run.until <= run.since || run.gross <= run.fuel) return;
    if (cradles.has(run.cradle) || pilots.has(run.pilot)) return;
    if (run.pilot !== undefined && !available(run.pilot)) return;
    cradles.add(run.cradle);
    pilots.add(run.pilot);
  }
  runs.sort((a, b) => a.until - b.until || a.cradle - b.cradle);
  return { ...game, shuttle: { day: shuttle.day, served: shuttle.served, runs, receipts } } as Game;
}
/** Open the game from what the save kept, or afresh from nothing. */
export const openGame = (saved: unknown, epoch?: number): Game => readGame(saved) ?? newGame(undefined, epoch);
